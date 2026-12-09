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
  customerId: string;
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
  private shuttingDown = false;
  private activeCycle: Promise<number> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    // External Meta delivery is opt-in and remains disabled in local/test environments.
    if (this.config.get<string>('META_LEAD_EVENTS_WORKER_ENABLED') !== 'true') {
      return;
    }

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

  async onModuleDestroy(): Promise<void> {
    this.shuttingDown = true;
    if (this.interval) clearInterval(this.interval);
    this.interval = undefined;
    await this.activeCycle;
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
            lockedAt: null,
            leaseToken: null,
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
    if (this.shuttingDown || this.activeCycle) return 0;
    const cycle = this.processPendingInternal(limit);
    this.activeCycle = cycle;
    try {
      return await cycle;
    } finally {
      if (this.activeCycle === cycle) this.activeCycle = null;
    }
  }

  private async processPendingInternal(limit = 20): Promise<number> {
    if (this.processing || this.shuttingDown) return 0;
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
        data: {
          status: 'RETRY',
          lockedAt: null,
          leaseToken: null,
          nextAttemptAt: new Date(),
        },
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
            where: {
              id: event.id,
              status: { in: ['PENDING', 'RETRY'] },
              leaseToken: null,
            },
            data: {
              status: 'CANCELLED',
              lockedAt: null,
              leaseToken: null,
              lastError:
                'Evento expirado: ultrapassou a janela de atribuição de 7 dias.',
            },
          });
          continue;
        }
        const claimTimestamp = new Date();
        const leaseToken = randomUUID();
        const lock = await this.prisma.metaLeadEvent.updateMany({
          where: { id: event.id, status: { in: ['PENDING', 'RETRY'] } },
          data: {
            status: 'PROCESSING',
            lockedAt: claimTimestamp,
            leaseToken,
            attempts: { increment: 1 },
          },
        });
        if (lock.count !== 1) continue;
        if (
          !event.customer.metaMarketingConsentAt ||
          event.customer.metaMarketingOptOutAt
        ) {
          await this.prisma.metaLeadEvent.updateMany({
            where: {
              id: event.id,
              status: 'PROCESSING',
              lockedAt: claimTimestamp,
              leaseToken,
            },
            data: {
              status: 'CANCELLED',
              lockedAt: null,
              leaseToken: null,
            },
          });
          continue;
        }
        try {
          // Re-check consent after acquiring the event lock to avoid sending
          // stale events selected before a concurrent opt-out was committed.
          const currentConsent = await this.prisma.customer.findUnique({
            where: { id: event.customerId },
            select: {
              metaMarketingConsentAt: true,
              metaMarketingOptOutAt: true,
            },
          });
          if (
            !currentConsent?.metaMarketingConsentAt ||
            currentConsent.metaMarketingOptOutAt
          ) {
            await this.prisma.metaLeadEvent.updateMany({
              where: {
                id: event.id,
                status: 'PROCESSING',
                lockedAt: claimTimestamp,
                leaseToken,
              },
              data: {
                status: 'CANCELLED',
                lockedAt: null,
                leaseToken: null,
                lastError: 'Consentimento Meta ausente ou revogado.',
              },
            });
            continue;
          }
          await this.sendEvent(
            event,
            datasetId,
            accessToken,
            whatsappBusinessAccountId,
          );
          const completed = await this.prisma.metaLeadEvent.updateMany({
            where: {
              id: event.id,
              status: 'PROCESSING',
              lockedAt: claimTimestamp,
              leaseToken,
            },
            data: {
              status: 'SENT',
              sentAt: new Date(),
              lockedAt: null,
              leaseToken: null,
              lastError: null,
            },
          });
          if (completed.count === 1) sent += 1;
        } catch (error) {
          const message = this.safeError(error);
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
          const released = await this.prisma.metaLeadEvent.updateMany({
            where: {
              id: event.id,
              status: 'PROCESSING',
              lockedAt: claimTimestamp,
              leaseToken,
            },
            data: {
              status: terminal ? 'FAILED' : 'RETRY',
              nextAttemptAt: new Date(Date.now() + delayMs),
              lockedAt: null,
              leaseToken: null,
              lastError: message,
            },
          });
          if (released.count !== 1) {
            this.logger.warn(
              'Meta lead event ' +
                event.id +
                ' lost lease before failure transition.',
            );
            continue;
          }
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

  private safeError(error: unknown): string {
    const message =
      error instanceof Error ? error.message : 'Meta CAPI delivery failed';

    return message
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/(access_token|token)(?:=|:)\s*[^&\s]+/gi, '$1=[REDACTED]')
      .replace(/(?:sk|rk|whsec)_[A-Za-z0-9_]+/g, '[REDACTED]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\+?\d[\d ()-]{7,}\d/g, '[PHONE]')
      .replace(/[\r\n\t]/g, ' ')
      .slice(0, 450);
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
    if (!response.ok) {
      // Upstream response bodies are deliberately excluded from logs because
      // they may echo request metadata or identifiers.
      throw new Error('Meta Graph API HTTP ' + response.status + '.');
    }

    let result: unknown;
    try {
      result = (await response.json()) as unknown;
    } catch {
      throw new Error('Meta Graph API returned an invalid JSON response.');
    }
    if (
      !result ||
      typeof result !== 'object' ||
      !('events_received' in result) ||
      typeof result.events_received !== 'number' ||
      !Number.isInteger(result.events_received) ||
      result.events_received < 1
    ) {
      throw new Error(
        'Meta Graph API response did not confirm receipt of the lead event.',
      );
    }
  }
}
