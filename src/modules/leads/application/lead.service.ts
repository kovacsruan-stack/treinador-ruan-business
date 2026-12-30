import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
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
// Consent text versions are derived on the server, never trusted from client.
export const PRIVACY_TERMS_VERSION = 'privacy-terms-v1';
export const MARKETING_VERSION = 'marketing-v1';
export const DELIVERY_CHANNELS = ['notify_email', 'participant_email'] as const;
const PLUS_TAG_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'icloud.com',
  'me.com',
  'mac.com',
]);
export function canonicalEmail(email: string): string {
  const lower = email.trim().toLowerCase();
  const at = lower.lastIndexOf('@');
  if (at < 1) return lower;
  let local = lower.slice(0, at);
  let domain = lower.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (PLUS_TAG_DOMAINS.has(domain)) local = local.split('+')[0];
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return local + '@' + domain;
}
export function phoneVariants(phoneE164: string): string[] {
  const canonical = canonicalPhone(phoneE164);
  const variants = new Set([canonical, phoneE164]);
  const digits = canonical.replace(/\D/g, '');
  // Legacy BR rows may lack the mobile 9th digit.
  if (digits.length === 13 && digits.startsWith('55') && digits[4] === '9')
    variants.add('+' + digits.slice(0, 4) + digits.slice(5));
  return [...variants];
}
export function isValidPhoneE164(phone: string): boolean {
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return false;
  if (!phone.startsWith('+55')) return true;
  // BR: valid DDD (11-99, no x0) + mobile 9[6-9]xxxxxxx or landline [2-5]xxxxxxx.
  return /^\+55(?:1[1-9]|[2-9][1-9])(?:9[6-9]\d{7}|[2-5]\d{7})$/.test(phone);
}
export function canonicalPhone(raw: string): string {
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, '');
  // Autofill/typing may repeat the country code (+55 55 DDD number):
  // collapse a duplicated 55 prefix on an over-long BR number.
  if (
    (digits.length === 14 || digits.length === 15) &&
    digits.startsWith('5555')
  )
    digits = digits.slice(2);
  // Only a bare 10/11-digit number is assumed Brazilian; an explicit '+'
  // (international) number is never rewritten into a BR number.
  if (
    !trimmed.startsWith('+') &&
    (digits.length === 10 || digits.length === 11)
  )
    digits = '55' + digits;
  // BR mobile missing the 9th digit: 55 + DDD + 8 digits starting 6-9.
  if (
    digits.length === 12 &&
    digits.startsWith('55') &&
    /[6-9]/.test(digits[4])
  )
    return '+' + digits.slice(0, 4) + '9' + digits.slice(4);
  return '+' + digits;
}
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class LeadService {
  constructor(private readonly prisma: PrismaService) {}

  async capture(
    input: CaptureLeadInput,
  ): Promise<{ id?: string; status: 'RECEIVED' }> {
    const data = this.validate(input);
    const capturedAt = new Date();

    return await this.prisma.$transaction(
      async (tx) => {
        const phoneE164 = data.phoneE164
          ? canonicalPhone(data.phoneE164)
          : undefined;
        await this.lockIdentity(tx, data.email, phoneE164);
        const emailCanonical = data.email
          ? canonicalEmail(data.email)
          : undefined;
        const identityMatches = tx.lead.findMany
          ? await tx.lead.findMany({
              where: {
                OR: [
                  { submissionKey: data.submissionKey },
                  ...(emailCanonical ? [{ emailCanonical }] : []),
                  ...(phoneE164
                    ? [{ phoneE164: { in: phoneVariants(phoneE164) } }]
                    : []),
                ],
              },
              orderBy: { createdAt: 'asc' },
              take: 3,
            })
          : [];
        const bySubmission = identityMatches.find(
          (l: { submissionKey?: string }) =>
            l.submissionKey === data.submissionKey,
        );
        const identityLead = identityMatches.find(
          (l: { submissionKey?: string }) =>
            l.submissionKey !== data.submissionKey,
        );
        const matchesIdentity = (l: {
          email?: string | null;
          emailCanonical?: string | null;
          phoneE164?: string | null;
        }) =>
          (!emailCanonical ||
            canonicalEmail(l.emailCanonical || l.email || '') ===
              emailCanonical) &&
          (!phoneE164 ||
            !l.phoneE164 ||
            canonicalPhone(l.phoneE164) === phoneE164);
        if (bySubmission && !matchesIdentity(bySubmission))
          throw new ConflictException(
            'Identificador reutilizado com dados diferentes.',
          );
        if (
          identityMatches.length > 1 &&
          new Set(identityMatches.map((l: { id: string }) => l.id)).size > 1
        )
          throw new ConflictException(
            'E-mail e telefone pertencem a cadastros diferentes.',
          );
        // Knowing only an e-mail/phone must not let a caller revoke consent,
        // create follow-ups, or learn the internal lead id (IDOR). Mutations
        // on an existing lead require the original submission key or proof
        // of both identifiers matching that lead.
        const ownsExistingLead = Boolean(
          bySubmission ||
          (identityLead &&
            emailCanonical &&
            phoneE164 &&
            identityLead.email &&
            identityLead.phoneE164 &&
            matchesIdentity(identityLead)),
        );
        const lead =
          identityLead && !bySubmission
            ? identityLead
            : await tx.lead.upsert({
                where: { submissionKey: data.submissionKey },
                create: {
                  ...data,
                  phoneE164,
                  emailCanonical,
                  source: 'landing_page',
                  status: 'NEW',
                  marketingConsentAt:
                    input.marketingConsent === true ? capturedAt : null,
                  contactRequestedAt: data.contactChannel ? capturedAt : null,
                },
                update: {},
                select: {
                  id: true,
                  submissionKey: true,
                  email: true,
                  emailCanonical: true,
                  phoneE164: true,
                  contactChannel: true,
                  marketingConsentAt: true,
                },
              });

        const consentEventExists = async (key: string) =>
          (await tx.leadConsentEvent.findFirst({
            where: { idempotencyKey: key },
            select: { id: true },
          })) !== null;
        if (
          (ownsExistingLead || !identityLead) &&
          input.marketingConsent === true &&
          !(await consentEventExists(
            'lead:' + lead.id + ':marketing:grant:' + data.submissionKey,
          ))
        ) {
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
                policyVersion: MARKETING_VERSION,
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

        if (
          (ownsExistingLead || !identityLead) &&
          input.marketingConsent === false &&
          !(await consentEventExists(
            'lead:' + lead.id + ':marketing:declined:' + data.submissionKey,
          ))
        ) {
          await tx.lead.updateMany({
            where: { id: lead.id },
            data: { marketingConsentAt: null },
          });
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.DECLINED,
                source: 'landing_page',
                policyVersion: MARKETING_VERSION,
                consentText:
                  'Quero receber novidades e ofertas do Treinador Ruan.',
                idempotencyKey:
                  'lead:' +
                  lead.id +
                  ':marketing:declined:' +
                  data.submissionKey,
                occurredAt: capturedAt,
              },
            ],
            skipDuplicates: true,
          });
        }
        // This creates an internal task only. It never enqueues or sends a message.
        if ((ownsExistingLead || !identityLead) && lead.contactChannel) {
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

        return ownsExistingLead || !identityLead
          ? { id: lead.id, status: 'RECEIVED' as const }
          : { status: 'RECEIVED' as const };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async claimSiteSubmission(input: Record<string, unknown>) {
    // Serializable transactions can abort under true concurrency; retrying
    // the whole claim is safe because it is idempotent by submissionKey.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.claimSiteSubmissionOnce(input);
      } catch (error) {
        const code = (error as { code?: string })?.code;
        const message = error instanceof Error ? error.message : '';
        const retryable =
          code === 'P2034' || /serializ|deadlock/i.test(message);
        if (!retryable || attempt >= 4) throw error;
        await new Promise((r) => setTimeout(r, attempt * 50));
      }
    }
  }

  private async claimSiteSubmissionOnce(input: Record<string, unknown>) {
    const submissionKey = this.clean(input.client_submission_id, 36);
    const payloadHash = this.clean(input.payload_hash, 64).toLowerCase();
    const name = this.clean(input.nome, 160);
    const email = this.clean(input.email, 254).toLowerCase();
    const phoneE164 = this.normalizePhone(input.whatsapp);
    if (!UUID_V4.test(submissionKey) || !/^[0-9a-f]{64}$/.test(payloadHash))
      throw new BadRequestException('Identificador de envio inválido.');
    if (name.length < 2 || !EMAIL.test(email))
      throw new BadRequestException('Dados do contato inválidos.');
    if (phoneE164 && !isValidPhoneE164(phoneE164))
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
      consent.marketing_opt_in !== null &&
      consent.marketing_opt_in !== undefined &&
      typeof consent.marketing_opt_in !== 'boolean'
    )
      throw new BadRequestException('Decisão de marketing inválida.');
    // Server clock and server-derived versions: client timestamps/versions
    // are not proof of consent.
    const grantedAt = new Date();
    const evidenceRaw = (input.consent_evidence ?? {}) as Record<
      string,
      unknown
    >;
    const ipHash =
      typeof evidenceRaw.ip_hash === 'string' &&
      /^[0-9a-f]{64}$/i.test(evidenceRaw.ip_hash)
        ? evidenceRaw.ip_hash.toLowerCase()
        : undefined;
    const userAgent =
      typeof evidenceRaw.user_agent === 'string'
        ? evidenceRaw.user_agent.slice(0, 300)
        : undefined;
    const evidenceFor = (
      purpose: string,
      version: string,
      action = 'GRANTED',
    ) =>
      sha256(
        [
          payloadHash,
          purpose,
          version,
          ipHash ?? '',
          userAgent ?? '',
          submissionKey,
          action,
        ].join(':'),
      );
    const deliveryChannels = Array.isArray(input.delivery_channels)
      ? [
          ...new Set(
            input.delivery_channels.filter(
              (c): c is string =>
                typeof c === 'string' &&
                (DELIVERY_CHANNELS as readonly string[]).includes(c),
            ),
          ),
        ]
      : [];
    const attribution = this.sanitizeAttribution(input);
    const emailCanonical = canonicalEmail(email);
    if (emailCanonical.startsWith('@'))
      throw new BadRequestException('Dados do contato inválidos.');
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
              { emailCanonical },
              { email: { equals: email, mode: 'insensitive' } },
              ...(phoneE164
                ? [{ phoneE164: { in: phoneVariants(phoneE164) } }]
                : []),
            ],
          },
          orderBy: { createdAt: 'asc' },
          take: 3,
        });
        const distinctIds = [...new Set(identityMatches.map((l) => l.id))];
        if (distinctIds.length > 1)
          return this.recordIdentityConflict(
            tx,
            submissionKey,
            leaseToken,
            submission?.fencingToken ?? 1,
            emailCanonical,
            phoneE164,
            distinctIds,
          );
        let lead: (typeof identityMatches)[number] | null | undefined =
          identityMatches[0];
        if (!lead) {
          await tx.lead.createMany({
            data: [
              {
                submissionKey,
                name,
                email,
                emailCanonical,
                phoneE164,
                ...attribution,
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
                  consent.marketing_opt_in === true ? grantedAt : null,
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
          (leadEmail && canonicalEmail(leadEmail) !== emailCanonical) ||
          (phoneE164 &&
            lead.phoneE164 &&
            canonicalPhone(lead.phoneE164) !== phoneE164)
        )
          return this.recordIdentityConflict(
            tx,
            submissionKey,
            leaseToken,
            submission?.fencingToken ?? 1,
            emailCanonical,
            phoneE164,
            [lead.id],
          );
        const isExistingLead = lead.submissionKey !== submissionKey;
        const ownsExistingLead =
          !isExistingLead ||
          Boolean(
            phoneE164 &&
            lead.phoneE164 &&
            canonicalPhone(lead.phoneE164) === phoneE164 &&
            lead.email &&
            canonicalEmail(lead.email) === emailCanonical,
          );
        // Knowing only an e-mail (or only a phone) must not mutate an
        // existing lead: no contact fill, attribution or questionnaire
        // overwrite without proof of both identifiers (IDOR).
        if (ownsExistingLead)
          await tx.lead.updateMany({
            where: { id: lead.id },
            data: {
              ...(lead.email ? {} : { email }),
              ...(lead.emailCanonical ? {} : { emailCanonical }),
              ...(lead.utmSource ? {} : attribution),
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
        const decisionAt = submission?.createdAt ?? grantedAt;
        const latestMarketing = await tx.leadConsentEvent.findFirst({
          where: {
            leadId: lead.id,
            purpose: ConsentPurpose.MARKETING_COMMUNICATION,
          },
          orderBy: { occurredAt: 'desc' },
          select: { occurredAt: true },
        });
        const isLatestDecision =
          !latestMarketing || latestMarketing.occurredAt <= decisionAt;
        if (
          ownsExistingLead &&
          isLatestDecision &&
          consent.marketing_opt_in === true
        )
          await tx.lead.updateMany({
            where: { id: lead.id },
            data: { marketingConsentAt: decisionAt },
          });
        if (
          ownsExistingLead &&
          isLatestDecision &&
          consent.marketing_opt_in === false
        )
          await tx.lead.updateMany({
            where: { id: lead.id },
            data: { marketingConsentAt: null },
          });
        const linked = await tx.leadSubmission.updateMany({
          where: {
            submissionKey,
            leaseToken,
            fencingToken: submission?.fencingToken ?? 1,
            status: 'PROCESSING',
            leaseExpiresAt: { gt: new Date() },
          },
          data: {
            leadId: lead.id,
            deliveryPayload: {
              nome: name,
              email,
              whatsapp: phoneE164 ?? '',
              origem: this.clean(input.origem, 60) || 'site',
              pagina: this.clean(input.pagina, 500) || '/',
              material: this.clean(input.material, 200),
              questionario: questionnaire,
              lang: this.clean(input.lang, 10) || 'pt',
              country: this.clean(input.country, 2),
              marketing_opt_in:
                typeof consent.marketing_opt_in === 'boolean'
                  ? consent.marketing_opt_in
                  : null,
            } as Prisma.InputJsonValue,
          },
        });
        if (linked.count !== 1)
          throw new ConflictException('Lease de envio inválido ou expirado.');
        const currentSubmission = await tx.leadSubmission.findUnique({
          where: { submissionKey },
        });
        // Required privacy/terms consent is an auditable, idempotent event,
        // separate from optional marketing consent.
        if (ownsExistingLead)
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.PRIVACY_TERMS,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.GRANTED,
                source: this.clean(input.origem, 60) || 'site',
                policyVersion: PRIVACY_TERMS_VERSION,
                evidenceHash: evidenceFor(
                  'PRIVACY_TERMS',
                  PRIVACY_TERMS_VERSION,
                ),
                ipHash,
                userAgent,
                consentText:
                  'Li e aceito a Política de Privacidade e os Termos.',
                occurredAt: decisionAt,
                idempotencyKey: 'lead:' + lead.id + ':privacy:' + submissionKey,
              },
            ],
            skipDuplicates: true,
          });
        if (
          ownsExistingLead &&
          isLatestDecision &&
          consent.marketing_opt_in === true
        )
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.GRANTED,
                source: this.clean(input.origem, 60) || 'site',
                policyVersion: MARKETING_VERSION,
                evidenceHash: evidenceFor('MARKETING', MARKETING_VERSION),
                ipHash,
                userAgent,
                consentText:
                  'Quero receber novidades e ofertas do Treinador Ruan.',
                occurredAt: decisionAt,
                idempotencyKey:
                  'lead:' + lead.id + ':marketing:' + submissionKey,
              },
            ],
            skipDuplicates: true,
          });
        if (
          ownsExistingLead &&
          isLatestDecision &&
          consent.marketing_opt_in === false
        )
          await tx.leadConsentEvent.createMany({
            data: [
              {
                leadId: lead.id,
                purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                channel: ConsentChannel.UNSPECIFIED,
                action: ConsentAction.DECLINED,
                source: this.clean(input.origem, 60) || 'site',
                policyVersion: MARKETING_VERSION,
                consentText:
                  'Quero receber novidades e ofertas do Treinador Ruan.',
                occurredAt: decisionAt,
                evidenceHash: evidenceFor(
                  'MARKETING_DECLINED',
                  MARKETING_VERSION,
                  'DECLINED',
                ),
                ipHash,
                userAgent,
                idempotencyKey:
                  'lead:' + lead.id + ':marketing:declined:' + submissionKey,
              },
            ],
            skipDuplicates: true,
          });
        // Transactional outbox: delivery intent persists with the claim, so
        // a takeover only resends channels not yet confirmed SENT.
        if (deliveryChannels.length > 0)
          await tx.leadDeliveryOutbox.createMany({
            data: deliveryChannels.map((channel) => ({
              submissionKey,
              channel,
              idempotencyKey: submissionKey + ':' + channel,
            })),
            skipDuplicates: true,
          });
        const pendingDeliveries =
          deliveryChannels.length > 0
            ? (
                await tx.leadDeliveryOutbox.findMany({
                  where: {
                    submissionKey,
                    status: { notIn: ['SENT', 'DEAD_LETTER'] },
                  },
                  select: { channel: true },
                })
              ).map((d) => d.channel)
            : [];
        return {
          state: 'owner' as const,
          deliveries: pendingDeliveries,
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
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.leadSubmission.updateMany({
        where: {
          submissionKey,
          leaseToken,
          fencingToken,
          status: 'PROCESSING',
          leaseExpiresAt: { gt: new Date() },
          ...(completed
            ? { deliveries: { none: { status: { not: 'SENT' } } } }
            : {}),
        },
        data: completed
          ? {
              status: 'COMPLETED',
              completedAt: new Date(),
              leaseExpiresAt: null,
              deliveryPayload: Prisma.DbNull,
              delivery: (input.delivery ?? {}) as Prisma.InputJsonValue,
            }
          : { status: 'FAILED', leaseExpiresAt: null },
      });
      if (result.count === 1 && !completed)
        await tx.leadDeliveryOutbox.updateMany({
          where: { submissionKey, status: { not: 'SENT' } },
          data: { nextAttemptAt: new Date(Date.now() + 60_000) },
        });
      return result;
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

  async heartbeatSiteSubmission(input: Record<string, unknown>) {
    const { submissionKey, leaseToken, fencingToken } = this.leaseOf(input);
    const leaseExpiresAt = new Date(Date.now() + 60_000);
    const updated = await this.prisma.leadSubmission.updateMany({
      where: {
        submissionKey,
        leaseToken,
        fencingToken,
        status: 'PROCESSING',
        leaseExpiresAt: { gt: new Date() },
      },
      data: { leaseExpiresAt },
    });
    if (updated.count !== 1)
      throw new ConflictException('Lease de envio inválido ou expirado.');
    return { state: 'processing' as const, leaseExpiresAt };
  }

  async markDelivery(input: Record<string, unknown>, sent: boolean) {
    const { submissionKey, leaseToken, fencingToken } = this.leaseOf(input);
    const channel = this.clean(input.channel, 40);
    if (!(DELIVERY_CHANNELS as readonly string[]).includes(channel))
      throw new BadRequestException('Canal de entrega inválido.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.leadDeliveryOutbox.updateMany({
        where: {
          submissionKey,
          channel,
          status: { not: 'SENT' },
          submission: {
            is: {
              leaseToken,
              fencingToken,
              status: 'PROCESSING',
              leaseExpiresAt: { gt: new Date() },
            },
          },
        },
        data: sent
          ? {
              status: 'SENT',
              sentAt: new Date(),
              attempts: { increment: 1 },
              lastError: null,
              claimedFencingToken: fencingToken,
            }
          : {
              status: 'FAILED',
              attempts: { increment: 1 },
              nextAttemptAt: new Date(Date.now() + 60_000),
              claimedFencingToken: fencingToken,
              lastError: this.clean(input.error, 200) || 'delivery_failed',
            },
      });
      if (updated.count === 0) {
        const existing = await tx.leadDeliveryOutbox.findUnique({
          where: { submissionKey_channel: { submissionKey, channel } },
          select: {
            status: true,
            claimedFencingToken: true,
            submission: {
              select: { leaseToken: true, fencingToken: true },
            },
          },
        });
        if (
          sent &&
          existing?.status === 'SENT' &&
          existing.claimedFencingToken === fencingToken &&
          existing.submission.leaseToken === leaseToken &&
          existing.submission.fencingToken === fencingToken
        )
          return { channel, status: 'SENT', duplicate: true };
        throw new ConflictException('Entrega não encontrada no outbox.');
      }
      return { channel, status: sent ? 'SENT' : 'FAILED' };
    });
  }

  async recoverOutbox(limit = 10) {
    const take = Math.min(Math.max(Math.trunc(limit) || 10, 1), 25);
    const now = new Date();
    return this.prisma.$transaction(
      async (tx) => {
        const candidates = await tx.leadSubmission.findMany({
          where: {
            leadId: { not: null },
            deliveryPayload: { not: Prisma.DbNull },
            AND: [
              {
                OR: [
                  { status: 'FAILED' },
                  { status: 'PROCESSING', leaseExpiresAt: { lt: now } },
                ],
              },
              {
                OR: [
                  {
                    deliveries: {
                      some: {
                        status: { not: 'SENT' },
                        nextAttemptAt: { lte: now },
                      },
                    },
                  },
                  { deliveries: { none: { status: { not: 'SENT' } } } },
                ],
              },
            ],
          },
          orderBy: { updatedAt: 'asc' },
          take,
          include: { deliveries: true },
        });
        const claimed: Array<{
          client_submission_id: string;
          leaseToken: string;
          fencingToken: number;
          leaseExpiresAt: Date;
          deliveries: string[];
          payload: Prisma.JsonValue;
        }> = [];
        for (const candidate of candidates) {
          const pending = candidate.deliveries.filter(
            (d) => d.status !== 'SENT',
          );
          if (pending.length === 0) {
            // Nothing left to send: complete in place and clear the PII
            // payload instead of handing it to a consumer again.
            await tx.leadSubmission.updateMany({
              where: {
                submissionKey: candidate.submissionKey,
                status: candidate.status,
                fencingToken: candidate.fencingToken,
                leaseToken: candidate.leaseToken,
              },
              data: {
                status: 'COMPLETED',
                completedAt: now,
                leaseExpiresAt: null,
                deliveryPayload: Prisma.DbNull,
              },
            });
            continue;
          }
          if (candidate.attempts >= 20) {
            await tx.leadSubmission.updateMany({
              where: {
                submissionKey: candidate.submissionKey,
                fencingToken: candidate.fencingToken,
                leaseToken: candidate.leaseToken,
              },
              data: {
                status: 'DEAD_LETTER',
                leaseExpiresAt: null,
                deliveryPayload: Prisma.DbNull,
              },
            });
            await tx.leadDeliveryOutbox.updateMany({
              where: {
                submissionKey: candidate.submissionKey,
                status: { not: 'SENT' },
              },
              data: { status: 'DEAD_LETTER', lastError: 'max_attempts' },
            });
            continue;
          }
          if (pending.some((d) => d.nextAttemptAt > now)) continue;
          const leaseToken = randomUUID();
          const leaseExpiresAt = new Date(Date.now() + 60_000);
          const updated = await tx.leadSubmission.updateMany({
            where: {
              submissionKey: candidate.submissionKey,
              status: candidate.status,
              fencingToken: candidate.fencingToken,
              leaseToken: candidate.leaseToken,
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
          if (updated.count !== 1) continue;
          claimed.push({
            client_submission_id: candidate.submissionKey,
            leaseToken,
            fencingToken: candidate.fencingToken + 1,
            leaseExpiresAt,
            deliveries: candidate.deliveries
              .filter((d) => d.status !== 'SENT')
              .map((d) => d.channel),
            payload: candidate.deliveryPayload,
          });
        }
        return { items: claimed };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async registerWebhookNonce(nonce: string): Promise<boolean> {
    const inserted = await this.prisma.leadWebhookNonce.createMany({
      data: [{ nonce }],
      skipDuplicates: true,
    });
    if (inserted.count === 1) {
      await this.prisma.leadWebhookNonce
        .deleteMany({
          where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } },
        })
        .catch(() => undefined);
      return true;
    }
    return false;
  }

  private leaseOf(input: Record<string, unknown>) {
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
    return { submissionKey, leaseToken, fencingToken };
  }

  private async recordIdentityConflict(
    tx: Prisma.TransactionClient,
    submissionKey: string,
    leaseToken: string,
    fencingToken: number,
    emailCanonical: string,
    phoneE164: string | undefined,
    leadIds: string[],
  ) {
    await tx.leadIdentityConflict.createMany({
      data: [
        {
          submissionKey,
          emailHash: sha256(emailCanonical),
          phoneHash: phoneE164 ? sha256(phoneE164) : null,
          leadIds,
        },
      ],
      skipDuplicates: true,
    });
    const failed = await tx.leadSubmission.updateMany({
      where: {
        submissionKey,
        leaseToken,
        fencingToken,
        status: 'PROCESSING',
        leaseExpiresAt: { gt: new Date() },
      },
      data: {
        status: 'FAILED',
        leaseExpiresAt: null,
        deliveryPayload: Prisma.DbNull,
      },
    });
    if (failed.count !== 1)
      throw new ConflictException('Lease de envio inválido ou expirado.');
    return {
      state: 'identity_conflict' as const,
      duplicate: false,
      leadId: null,
    };
  }

  private sanitizeAttribution(input: Record<string, unknown>) {
    const clean = (v: unknown, max: number) => {
      if (typeof v !== 'string') return undefined;
      const t = v.trim().toLowerCase().slice(0, max);
      return /^[a-z0-9][a-z0-9._-]*$/.test(t) ? t : undefined;
    };
    const fbclid =
      typeof input.fbclid === 'string' &&
      /^[A-Za-z0-9._-]{1,512}$/.test(input.fbclid.trim())
        ? input.fbclid.trim()
        : undefined;
    return {
      utmSource: clean(input.utm_source, 255),
      campaign: clean(input.utm_campaign, 255),
      medium: clean(input.utm_medium, 255),
      content: clean(input.utm_content, 255),
      term: clean(input.utm_term, 255),
      fbclid,
    };
  }

  private async lockIdentity(
    tx: Prisma.TransactionClient,
    email: string | undefined,
    phoneE164: string | undefined,
  ): Promise<void> {
    // Serialize concurrent claims for the same person across instances,
    // so two submissions cannot both create a lead for one identity.
    const keys = [
      ...(email ? ['lead-email:' + canonicalEmail(email)] : []),
      ...(phoneE164 ? ['lead-phone:' + canonicalPhone(phoneE164)] : []),
    ].sort();
    for (const key of keys)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private normalizePhone(value: unknown): string | undefined {
    const raw = this.clean(value, 20);
    if (!raw) return undefined;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return raw;
    if (raw.startsWith('+')) return canonicalPhone('+' + digits);
    // Bare numbers are only accepted as Brazilian (10/11 local or 12/13
    // with country code); anything else is ambiguous and rejected upstream.
    if (
      digits.length === 10 ||
      digits.length === 11 ||
      ((digits.length === 12 || digits.length === 13) &&
        digits.startsWith('55'))
    )
      return canonicalPhone(digits);
    return raw;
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
    if (phoneE164 && !isValidPhoneE164(phoneE164)) {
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
