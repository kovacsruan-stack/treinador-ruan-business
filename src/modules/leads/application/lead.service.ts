import { BadRequestException, Injectable } from '@nestjs/common';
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

        if (
          input.marketingConsent === true &&
          lead.marketingConsentAt !== null
        ) {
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
