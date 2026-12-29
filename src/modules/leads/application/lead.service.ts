import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ConsentAction,
  ConsentChannel,
  ConsentPurpose,
  LeadContactChannel,
  LeadFollowUpStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

export interface CaptureLeadInput {
  submissionKey: string;
  name: string;
  email?: string;
  phoneE164?: string;
  utmSource?: string;
  campaign?: string;
  medium?: string;
  content?: string;
  term?: string;
  landingPath?: string;
  fbclid?: string;
  marketingConsent?: boolean;
  contactChannel?: LeadContactChannel;
}

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class LeadService {
  constructor(private readonly prisma: PrismaService) {}

  async capture(
    input: CaptureLeadInput,
  ): Promise<{ id: string; status: 'RECEIVED' }> {
    const data = this.validate(input);
    const capturedAt = new Date();

    return await this.prisma.$transaction(
      async (tx) => {
        await this.lockIdentity(tx, data.email, data.phoneE164);
        const lead = await tx.lead.upsert({
          where: { submissionKey: data.submissionKey },
          create: {
            ...data,
            source: 'landing_page',
            status: 'NEW',
            marketingConsentAt:
              input.marketingConsent === true ? capturedAt : null,
            contactRequestedAt: data.contactChannel ? capturedAt : null,
          },
          update: {},
          select: {
            id: true,
            contactChannel: true,
            marketingConsentAt: true,
          },
        });

        if (input.marketingConsent === true) {
          // Grant on a pre-existing lead must be recorded too: monotonic,
          // only fills marketingConsentAt when it was never granted.
          await tx.lead.updateMany({
            where: { id: lead.id, marketingConsentAt: null },
            data: { marketingConsentAt: capturedAt },
          });
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.GRANTED,
                source: 'landing_page',
                policyVersion: 'marketing-v1',
                consentText:
                  'Quero receber novidades e ofertas do Treinador Ruan.',
                idempotencyKey:
                  'lead:' + lead.id + ':marketing:grant:' + data.submissionKey,
                occurredAt: capturedAt,
              },
            ],
            skipDuplicates: true,
          });
        }

        // This creates an internal task only. It never enqueues or sends a message.
        if (lead.contactChannel) {
          await tx.leadFollowUp.createMany({
            data: [
              {
                leadId: lead.id,
                sequence: 1,
                channel: lead.contactChannel,
                status: LeadFollowUpStatus.PENDING,
                scheduledAt: new Date(capturedAt.getTime() + 15 * 60 * 1000),
                idempotencyKey: 'lead:' + lead.id + ':follow-up:1',
              },
            ],
            skipDuplicates: true,
          });
        }

        return { id: lead.id, status: 'RECEIVED' as const };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async claimSiteSubmission(input: Record<string, unknown>) {
    const submissionKey = this.clean(input.client_submission_id, 36);
    const payloadHash = this.clean(input.payload_hash, 64).toLowerCase();
    const name = this.clean(input.nome, 160);
    const email = this.clean(input.email, 254).toLowerCase();
    const phoneE164 = this.normalizePhone(input.whatsapp);
    if (!UUID_V4.test(submissionKey) || !/^[0-9a-f]{64}$/.test(payloadHash))
      throw new BadRequestException('Identificador de envio inválido.');
    if (name.length < 2 || !EMAIL.test(email))
      throw new BadRequestException('Dados do contato inválidos.');
    if (phoneE164 && !/^\+[1-9]\d{7,14}$/.test(phoneE164))
      throw new BadRequestException('Telefone deve estar no formato E.164.');
    const consent = input.consent as
      | {
          granted?: unknown;
          marketing_opt_in?: unknown;
          text_version?: unknown;
        }
      | undefined;
    if (!consent || consent.granted !== true)
      throw new BadRequestException('Consentimento obrigatório.');
    if (
      consent.marketing_opt_in !== undefined &&
      typeof consent.marketing_opt_in !== 'boolean'
    )
      throw new BadRequestException('Consentimento inválido.');
    const grantedAt = this.parseGrantedAt(
      (consent as { granted_at?: unknown }).granted_at,
    );
    const leaseToken = randomUUID();
    const leaseExpiresAt = new Date(Date.now() + 60_000);
    return this.prisma.$transaction(
      async (tx) => {
        const inserted = await tx.leadSubmission.createMany({
          data: [{ submissionKey, payloadHash, leaseToken, leaseExpiresAt }],
          skipDuplicates: true,
        });
        let submission = await tx.leadSubmission.findUnique({
          where: { submissionKey },
        });
        if (!submission) throw new ConflictException('Envio em processamento.');
        if (submission.payloadHash !== payloadHash)
          throw new ConflictException(
            'Identificador reutilizado com dados diferentes.',
          );
        if (submission.status === 'COMPLETED')
          return {
            state: 'completed' as const,
            duplicate: true,
            leadId: submission.leadId,
          };
        let owner = inserted.count === 1;
        if (!owner) {
          const takeover = await tx.leadSubmission.updateMany({
            where: {
              submissionKey,
              payloadHash,
              OR: [
                { status: 'FAILED' },
                { status: 'PROCESSING', leaseExpiresAt: { lt: new Date() } },
              ],
            },
            data: {
              status: 'PROCESSING',
              leaseToken,
              leaseExpiresAt,
              attempts: { increment: 1 },
              fencingToken: { increment: 1 },
            },
          });
          owner = takeover.count === 1;
          if (!owner)
            return {
              state: 'processing' as const,
              duplicate: true,
              leadId: submission.leadId,
            };
          submission = await tx.leadSubmission.findUnique({
            where: { submissionKey },
          });
        }
        const questionnaire =
          input.questionario && typeof input.questionario === 'object'
            ? (input.questionario as Record<string, unknown>)
            : {};
        // Identity is the person (normalized email/phone), not the submission:
        // a new submission from the same person reuses the lead, while an
        // email/phone pair pointing at two different leads is never merged.
        await this.lockIdentity(tx, email, phoneE164);
        const identityMatches = await tx.lead.findMany({
          where: {
            OR: [
              { submissionKey },
              { email: { equals: email, mode: 'insensitive' } },
              ...(phoneE164 ? [{ phoneE164 }] : []),
            ],
          },
          orderBy: { createdAt: 'asc' },
          take: 3,
        });
        const distinctIds = [...new Set(identityMatches.map((l) => l.id))];
        if (distinctIds.length > 1)
          throw new ConflictException(
            'E-mail e telefone pertencem a cadastros diferentes.',
          );
        let lead = identityMatches[0];
        if (!lead) {
          await tx.lead.createMany({
            data: [
              {
                submissionKey,
                name,
                email,
                phoneE164,
                source: this.clean(input.origem, 60) || 'site',
                landingPath: this.clean(input.pagina, 500) || undefined,
                status: 'NEW',
                qualificationData: {
                  questionnaire,
                  lang: this.clean(input.lang, 10),
                  country: this.clean(input.country, 2),
                  material: this.clean(input.material, 200),
                  consent: input.consent ?? null,
                } as Prisma.InputJsonValue,
                marketingConsentAt:
                  consent.marketing_opt_in === true ? new Date() : null,
              },
            ],
            skipDuplicates: true,
          });
          lead = await tx.lead.findUnique({ where: { submissionKey } });
        }
        if (!lead) throw new ConflictException('Envio em processamento.');
        // Never overwrite a different e-mail/phone on an existing lead
        // (shared phone or changed contact must not hijack the record);
        // only fill contact fields that are still empty.
        const leadEmail = lead.email?.toLowerCase();
        if (
          (leadEmail && leadEmail !== email) ||
          (phoneE164 && lead.phoneE164 && lead.phoneE164 !== phoneE164)
        )
          throw new ConflictException(
            'E-mail e telefone pertencem a cadastros diferentes.',
          );
        await tx.lead.updateMany({
          where: { id: lead.id },
          data: {
            ...(lead.email ? {} : { email }),
            ...(lead.phoneE164 || !phoneE164 ? {} : { phoneE164 }),
            qualificationData: {
              questionnaire,
              lang: this.clean(input.lang, 10),
              country: this.clean(input.country, 2),
              material: this.clean(input.material, 200),
              consent: input.consent ?? null,
            } as Prisma.InputJsonValue,
          },
        });
        if (consent.marketing_opt_in === true)
          await tx.lead.updateMany({
            where: { id: lead.id, marketingConsentAt: null },
            data: { marketingConsentAt: grantedAt },
          });
        const linked = await tx.leadSubmission.updateMany({
          where: { submissionKey, leaseToken, status: 'PROCESSING' },
          data: { leadId: lead.id },
        });
        if (linked.count !== 1)
          throw new ConflictException('Lease de envio inválido ou expirado.');
        const currentSubmission = await tx.leadSubmission.findUnique({
          where: { submissionKey },
        });
        // Required privacy/terms consent is an auditable, idempotent event,
        // separate from optional marketing consent.
        await tx.leadConsentEvent.createMany({
          data: [
            {
              leadId: lead.id,
              purpose: ConsentPurpose.PRIVACY_TERMS,
              channel: ConsentChannel.UNSPECIFIED,
              action: ConsentAction.GRANTED,
              source: this.clean(input.origem, 60) || 'site',
              policyVersion:
                this.clean(consent.text_version, 40) || 'privacy-terms-v1',
              consentText: 'Li e aceito a Política de Privacidade e os Termos.',
              occurredAt: grantedAt,
              idempotencyKey: 'lead:' + lead.id + ':privacy:' + submissionKey,
            },
          ],
          skipDuplicates: true,
        });
        if (consent.marketing_opt_in === true)
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.GRANTED,
                source: this.clean(input.origem, 60) || 'site',
                policyVersion: 'marketing-v1',
                consentText:
                  'Quero receber novidades e ofertas do Treinador Ruan.',
                occurredAt: grantedAt,
                idempotencyKey:
                  'lead:' + lead.id + ':marketing:' + submissionKey,
              },
            ],
            skipDuplicates: true,
          });
        return {
          state: 'owner' as const,
          duplicate: inserted.count === 0,
          leadId: lead.id,
          leaseToken,
          fencingToken: currentSubmission?.fencingToken ?? 1,
          leaseExpiresAt: currentSubmission?.leaseExpiresAt ?? leaseExpiresAt,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async finishSiteSubmission(
    input: Record<string, unknown>,
    completed: boolean,
  ) {
    const submissionKey = this.clean(input.client_submission_id, 36);
    const leaseToken = this.clean(input.lease_token, 36);
    const fencingToken = Number(input.fencing_token);
    if (
      !UUID_V4.test(submissionKey) ||
      !UUID_V4.test(leaseToken) ||
      !Number.isInteger(fencingToken) ||
      fencingToken < 1
    )
      throw new BadRequestException('Identificador de envio inválido.');
    const updated = await this.prisma.leadSubmission.updateMany({
      where: {
        submissionKey,
        leaseToken,
        fencingToken,
        status: 'PROCESSING',
        leaseExpiresAt: { gt: new Date() },
      },
      data: completed
        ? {
            status: 'COMPLETED',
            completedAt: new Date(),
            leaseExpiresAt: null,
            delivery: (input.delivery ?? {}) as Prisma.InputJsonValue,
          }
        : { status: 'FAILED', leaseExpiresAt: null },
    });
    if (updated.count === 1)
      return { state: completed ? 'completed' : 'failed' };
    const existing = await this.prisma.leadSubmission.findUnique({
      where: { submissionKey },
    });
    // Idempotent replay is only honoured for the exact lease/fencing
    // token that finished the submission. A stale owner (or a fail
    // arriving after completion) conflicts instead of succeeding.
    const sameOwner =
      existing?.leaseToken === leaseToken &&
      existing?.fencingToken === fencingToken;
    if (completed && existing?.status === 'COMPLETED' && sameOwner)
      return { state: 'completed', duplicate: true };
    if (!completed && existing?.status === 'FAILED' && sameOwner)
      return { state: 'failed', duplicate: true };
    throw new ConflictException('Lease de envio inválido ou expirado.');
  }

  private async lockIdentity(
    tx: {
      $executeRaw: (
        strings: TemplateStringsArray,
        ...values: unknown[]
      ) => Promise<unknown>;
    },
    email: string | undefined,
    phoneE164: string | undefined,
  ): Promise<void> {
    // Serialize concurrent claims for the same person across instances,
    // so two submissions cannot both create a lead for one identity.
    const keys = [
      ...(email ? ['lead-email:' + email.toLowerCase()] : []),
      ...(phoneE164 ? ['lead-phone:' + phoneE164] : []),
    ].sort();
    for (const key of keys)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private normalizePhone(value: unknown): string | undefined {
    const raw = this.clean(value, 20);
    if (!raw) return undefined;
    const digits = raw.replace(/\D/g, '');
    if (raw.startsWith('+')) return '+' + digits;
    if (
      (digits.length === 12 || digits.length === 13) &&
      digits.startsWith('55')
    )
      return '+' + digits;
    if (digits.length === 10 || digits.length === 11) return '+55' + digits;
    return raw;
  }

  private parseGrantedAt(value: unknown): Date {
    const now = new Date();
    if (typeof value !== 'string') return now;
    const parsed = new Date(value);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getTime() > now.getTime() + 5 * 60_000
    )
      return now;
    return parsed;
  }

  private validate(
    input: CaptureLeadInput,
  ): Omit<CaptureLeadInput, 'marketingConsent'> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('Dados do contato inválidos.');
    }
    const allowedFields = new Set<keyof CaptureLeadInput>([
      'submissionKey',
      'name',
      'email',
      'phoneE164',
      'utmSource',
      'campaign',
      'medium',
      'content',
      'term',
      'landingPath',
      'fbclid',
      'marketingConsent',
      'contactChannel',
    ]);
    if (
      Object.keys(input).some(
        (key) => !allowedFields.has(key as keyof CaptureLeadInput),
      )
    ) {
      throw new BadRequestException(
        'A solicitação contém campos não permitidos.',
      );
    }
    const submissionKey = this.clean(input.submissionKey, 36);
    const name = this.clean(input.name, 160);
    const email = this.clean(input.email, 254).toLowerCase() || undefined;
    const phoneE164 = this.clean(input.phoneE164, 20) || undefined;

    if (!UUID_V4.test(submissionKey))
      throw new BadRequestException('Identificador de envio inválido.');
    if (name.length < 2) throw new BadRequestException('Informe seu nome.');
    if (email && !EMAIL.test(email))
      throw new BadRequestException('Informe um e-mail válido.');
    if (phoneE164 && !/^\+[1-9]\d{7,14}$/.test(phoneE164)) {
      throw new BadRequestException('Telefone deve estar no formato E.164.');
    }
    if (!email && !phoneE164)
      throw new BadRequestException('Informe e-mail ou WhatsApp para contato.');
    if (
      input.marketingConsent !== undefined &&
      typeof input.marketingConsent !== 'boolean'
    ) {
      throw new BadRequestException('Consentimento inválido.');
    }
    if (
      input.contactChannel !== undefined &&
      !Object.values(LeadContactChannel).includes(input.contactChannel)
    ) {
      throw new BadRequestException('Canal preferido inválido.');
    }
    if (input.contactChannel === LeadContactChannel.EMAIL && !email) {
      throw new BadRequestException(
        'Informe um e-mail válido para receber o retorno por e-mail.',
      );
    }
    if (input.contactChannel === LeadContactChannel.WHATSAPP && !phoneE164) {
      throw new BadRequestException(
        'Informe um WhatsApp válido para receber o retorno por WhatsApp.',
      );
    }

    const landingPath = this.clean(input.landingPath, 500);
    if (
      landingPath &&
      (!landingPath.startsWith('/') || landingPath.startsWith('//'))
    ) {
      throw new BadRequestException('Origem da página inválida.');
    }

    return {
      submissionKey,
      name,
      email,
      phoneE164,
      utmSource: this.optional(input.utmSource, 255),
      campaign: this.optional(input.campaign, 255),
      medium: this.optional(input.medium, 255),
      content: this.optional(input.content, 255),
      term: this.optional(input.term, 255),
      landingPath: landingPath || undefined,
      fbclid: this.optional(input.fbclid, 512),
      contactChannel: input.contactChannel,
    };
  }

  private optional(value: unknown, maxLength: number): string | undefined {
    const normalized = this.clean(value, maxLength);
    return normalized || undefined;
  }

  private clean(value: unknown, maxLength: number): string {
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string')
      throw new BadRequestException('Formato de campo inválido.');
    const normalized = value
      .split('')
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 32 && code !== 127;
      })
      .join('')
      .trim();
    if (normalized.length > maxLength)
      throw new BadRequestException('Um dos campos excede o limite permitido.');
    return normalized;
  }
}
