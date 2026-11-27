import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

interface PendingMetaLeadEvent {
  id: string;
  eventName: string;
  eventId: string;
  eventTime: Date;
  ctwaClid: string | null;
  leadStage: string | null;
  value: { toNumber(): number } | null;
  currency: string | null;
  customer: {
    metaMarketingConsentAt: Date | null;
    metaMarketingOptOutAt: Date | null;
  };
}

@Injectable()
export class MetaLeadEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MetaLeadEventsService.name);
  private interval?: NodeJS.Timeout;
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.interval = setInterval(() => {
      void this.processPending().catch((error: unknown) => {
        this.logger.error(
          'Meta event worker cycle failed: ' +
            (error instanceof Error ? error.message : 'unknown error'),
        );
      });
    }, 15000);
    this.interval.unref?.();
    void this.processPending().catch((error: unknown) => {
      this.logger.error(
        'Meta event worker startup cycle failed: ' +
          (error instanceof Error ? error.message : 'unknown error'),
      );
    });
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  async setCustomerConsent(
    customerId: string,
    consent: boolean,
    source: 'WHATSAPP_CHAT' | 'WEBSITE' | 'CRM',
    policyVersion: string,
  ): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: customerId },
        data: consent
          ? { metaMarketingConsentAt: now, metaMarketingOptOutAt: null }
          : { metaMarketingOptOutAt: now },
      });
      if (!consent) {
        await tx.metaLeadEvent.updateMany({
          where: {
            customerId,
            status: { in: ['PENDING', 'RETRY', 'PROCESSING'] },
          },
          data: {
            status: 'CANCELLED',
            lastError: 'Consentimento Meta revogado.',
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorType: 'STAFF',
          actorId: 'meta-marketing-consent',
          action: consent
            ? 'META_MARKETING_CONSENT_GRANTED'
            : 'META_MARKETING_CONSENT_REVOKED',
          entityType: 'Customer',
          entityId: customerId,
          metadata: {
            consent,
            source: String(source),
            policyVersion: String(policyVersion),
            recordedAt: now.toISOString(),
          },
        },
      });
    });
  }

  async markQualifiedLead(customerId: string): Promise<void> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        metaMarketingConsentAt: true,
        metaMarketingOptOutAt: true,
        metaCtwaClid: true,
      },
    });
    if (!customer) throw new Error('Cliente não encontrado.');
    if (
      !customer.metaMarketingConsentAt ||
      customer.metaMarketingOptOutAt ||
      !customer.metaCtwaClid
    )
      return;
    await this.prisma.$transaction(async (tx) => {
      await tx.metaLeadEvent.upsert({
        where: {
          dedupeKey: 'customer:' + customerId + ':QualifiedLead',
        },
        create: {
          customerId,
          eventName: 'QualifiedLead',
          eventId: randomUUID(),
          dedupeKey: 'customer:' + customerId + ':QualifiedLead',
          eventTime: new Date(),
          ctwaClid: customer.metaCtwaClid,
          leadStage: 'QUALIFIED',
        },
        update: {},
      });
      await tx.auditLog.create({
        data: {
          actorType: 'STAFF',
          actorId: 'crm-qualified-lead',
          action: 'CRM_LEAD_QUALIFIED',
          entityType: 'Customer',
          entityId: customerId,
          metadata: { source: 'manual_crm_transition' },
        },
      });
    });
  }

  async processPending(limit = 20): Promise<number> {
    if (this.processing) return 0;
    const datasetId = this.config.get<string>('META_CAPI_DATASET_ID')?.trim();
    const accessToken = this.config
      .get<string>('META_CONVERSIONS_API_ACCESS_TOKEN')
      ?.trim();
    const whatsappBusinessAccountId = this.config
      .get<string>('META_WHATSAPP_BUSINESS_ACCOUNT_ID')
      ?.trim();
    if (!datasetId || !accessToken || !whatsappBusinessAccountId) return 0;
    this.processing = true;
    let sent = 0;
    try {
      const staleLock = new Date(Date.now() - 5 * 60 * 1000);
      await this.prisma.metaLeadEvent.updateMany({
        where: { status: 'PROCESSING', lockedAt: { lt: staleLock } },
        data: { status: 'RETRY', lockedAt: null, nextAttemptAt: new Date() },
      });
      const events = (await this.prisma.metaLeadEvent.findMany({
        where: {
          status: { in: ['PENDING', 'RETRY'] },
          nextAttemptAt: { lte: new Date() },
        },
        orderBy: { createdAt: 'asc' },
        take: Math.min(Math.max(limit, 1), 50),
        include: {
          customer: {
            select: {
              metaMarketingConsentAt: true,
              metaMarketingOptOutAt: true,
            },
          },
        },
      })) as PendingMetaLeadEvent[];

      for (const event of events) {
        const eventAgeMs = Date.now() - event.eventTime.getTime();
        if (eventAgeMs > 7 * 24 * 60 * 60 * 1000) {
          await this.prisma.metaLeadEvent.updateMany({
            where: { id: event.id, status: { in: ['PENDING', 'RETRY'] } },
            data: {
              status: 'CANCELLED',
              lastError:
                'Evento expirado: ultrapassou a janela de atribuição de 7 dias.',
            },
          });
          continue;
        }
        const lock = await this.prisma.metaLeadEvent.updateMany({
          where: { id: event.id, status: { in: ['PENDING', 'RETRY'] } },
          data: {
            status: 'PROCESSING',
            lockedAt: new Date(),
            attempts: { increment: 1 },
          },
        });
        if (lock.count !== 1) continue;
        if (
          !event.customer.metaMarketingConsentAt ||
          event.customer.metaMarketingOptOutAt
        ) {
          await this.prisma.metaLeadEvent.update({
            where: { id: event.id },
            data: { status: 'CANCELLED', lockedAt: null },
          });
          continue;
        }
        try {
          await this.sendEvent(
            event,
            datasetId,
            accessToken,
            whatsappBusinessAccountId,
          );
          await this.prisma.metaLeadEvent.update({
            where: { id: event.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
              lockedAt: null,
              lastError: null,
            },
          });
          sent += 1;
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message.slice(0, 450)
              : 'Meta CAPI delivery failed';
          const attempts = await this.prisma.metaLeadEvent.findUnique({
            where: { id: event.id },
            select: { attempts: true },
          });
          const count = attempts?.attempts ?? 1;
          const terminal = count >= 8;
          const delayMs = Math.min(
            60 * 60 * 1000,
            15000 * 2 ** Math.min(count, 7),
          );
          await this.prisma.metaLeadEvent.update({
            where: { id: event.id },
            data: {
              status: terminal ? 'FAILED' : 'RETRY',
              nextAttemptAt: new Date(Date.now() + delayMs),
              lockedAt: null,
              lastError: message,
            },
          });
          this.logger.error(
            'Meta lead event ' + event.id + ' failed: ' + message,
          );
        }
      }
    } finally {
      this.processing = false;
    }
    return sent;
  }

  private async sendEvent(
    event: PendingMetaLeadEvent,
    datasetId: string,
    accessToken: string,
    whatsappBusinessAccountId: string,
  ): Promise<void> {
    if (!event.ctwaClid) {
      throw new Error('CTWA click ID is required for WhatsApp ad attribution.');
    }
    const payload: Record<string, unknown> = {
      data: [
        {
          event_name: event.eventName,
          event_time: Math.floor(event.eventTime.getTime() / 1000),
          event_id: event.eventId,
          action_source: 'business_messaging',
          messaging_channel: 'whatsapp',
          user_data: {
            whatsapp_business_account_id: whatsappBusinessAccountId,
            ctwa_clid: event.ctwaClid,
          },
          ...(event.leadStage || event.value !== null
            ? {
                custom_data: {
                  ...(event.leadStage ? { lead_stage: event.leadStage } : {}),
                  ...(event.value !== null && event.currency
                    ? {
                        value: event.value.toNumber(),
                        currency: event.currency,
                      }
                    : {}),
                },
              }
            : {}),
        },
      ],
    };
    const testCode = this.config.get<string>('META_TEST_EVENT_CODE')?.trim();
    if (testCode) payload.test_event_code = testCode;
    const version =
      this.config.get<string>('META_CONVERSIONS_API_VERSION')?.trim() ||
      'v27.0';
    const endpoint = new URL(
      'https://graph.facebook.com/' +
        version +
        '/' +
        encodeURIComponent(datasetId) +
        '/events',
    );
    endpoint.searchParams.set('access_token', accessToken);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const responseBody = await response.text();
    if (!response.ok) {
      throw new Error(
        'Meta Graph API HTTP ' +
          response.status +
          ': ' +
          responseBody.slice(0, 250),
      );
    }

    let result: unknown;
    try {
      result = JSON.parse(responseBody) as unknown;
    } catch {
      throw new Error('Meta Graph API returned an invalid JSON response.');
    }
    if (
      result &&
      typeof result === 'object' &&
      'events_received' in result &&
      typeof result.events_received === 'number' &&
      result.events_received < 1
    ) {
      throw new Error(
        'Meta Graph API accepted the request but received zero events.',
      );
    }
  }
}
