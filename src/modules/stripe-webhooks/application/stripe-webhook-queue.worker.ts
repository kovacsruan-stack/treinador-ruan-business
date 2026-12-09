import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { StripeWebhookService } from './stripe-webhook.service';

interface ClaimedWebhook {
  id: string;
  payload: Prisma.JsonValue;
  attempts: number;
  lease_token: string;
}

@Injectable()
export class StripeWebhookQueueWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StripeWebhookQueueWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private activeBatch: Promise<void> | null = null;
  private shuttingDown = false;
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhookService: StripeWebhookService,
    config: ConfigService,
  ) {
    this.enabled =
      config.get<string>('STRIPE_WEBHOOK_WORKER_ENABLED') === 'true';
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.warn(
        'Stripe webhook worker disabled; signed events remain queued.',
      );
      return;
    }
    this.timer = setInterval(() => void this.processBatch(), 5_000);
    this.timer.unref?.();
    void this.processBatch();
  }

  async onModuleDestroy(): Promise<void> {
    this.shuttingDown = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.activeBatch;
  }

  async processBatch(): Promise<void> {
    if (!this.enabled || this.shuttingDown || this.activeBatch) return;

    const batch = this.processBatchInternal();
    this.activeBatch = batch;
    try {
      await batch;
    } finally {
      if (this.activeBatch === batch) this.activeBatch = null;
    }
  }

  private async processBatchInternal(): Promise<void> {
    try {
      for (let index = 0; index < 10 && !this.shuttingDown; index += 1) {
        const claimed = await this.claimNext();
        if (!claimed) break;
        await this.processClaim(claimed);
      }
    } catch (error) {
      this.logger.error('Stripe queue batch failed.', this.safeError(error));
    }
  }

  private async claimNext(): Promise<ClaimedWebhook | null> {
    const leaseToken = randomUUID();
    const rows = await this.prisma.$queryRaw<ClaimedWebhook[]>(Prisma.sql`
      WITH candidate AS (
        SELECT id
        FROM webhook_events
        WHERE provider = 'stripe'
          AND (
            (status IN ('PENDING', 'RETRY') AND next_attempt_at <= NOW())
            OR (status = 'PROCESSING' AND locked_at < NOW() - INTERVAL '2 minutes')
          )
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE webhook_events AS event
      SET status = 'PROCESSING',
          attempts = event.attempts + 1,
          locked_at = NOW(),
          lease_token = ${leaseToken},
          last_error = NULL
      FROM candidate
      WHERE event.id = candidate.id
      RETURNING event.id, event.payload, event.attempts, event.lease_token
    `);
    return rows[0] ?? null;
  }

  private async processClaim(claim: ClaimedWebhook): Promise<void> {
    try {
      const payload = claim.payload;
      if (
        !payload ||
        typeof payload !== 'object' ||
        Array.isArray(payload) ||
        !('event' in payload)
      ) {
        throw new Error('Persisted Stripe event payload has an invalid shape.');
      }
      const event = (payload as unknown as { event: Stripe.Event }).event;
      if (
        !event ||
        typeof event.id !== 'string' ||
        typeof event.type !== 'string' ||
        !event.data?.object
      ) {
        throw new Error('Persisted Stripe event is incomplete.');
      }
      let heartbeatInFlight: Promise<void> | undefined;
      const heartbeatTimer = setInterval(() => {
        if (heartbeatInFlight) return;
        heartbeatInFlight = this.prisma.webhookEvent
          .updateMany({
            where: {
              id: claim.id,
              leaseToken: claim.lease_token,
              status: 'PROCESSING',
            },
            data: { lockedAt: new Date() },
          })
          .then((result) => {
            if (result.count !== 1) {
              this.logger.warn(
                'Stripe webhook lease heartbeat lost; eventId=' + claim.id,
              );
            }
          })
          .catch((heartbeatError: unknown) => {
            this.logger.warn(
              'Stripe webhook lease heartbeat failed; eventId=' + claim.id,
              this.safeError(heartbeatError),
            );
          })
          .finally(() => {
            heartbeatInFlight = undefined;
          });
      }, 30_000);
      heartbeatTimer.unref?.();
      try {
        await this.webhookService.processQueuedEvent(event);
      } finally {
        clearInterval(heartbeatTimer);
        await heartbeatInFlight;
      }
      await this.prisma.webhookEvent.updateMany({
        where: {
          id: claim.id,
          leaseToken: claim.lease_token,
          status: 'PROCESSING',
        },
        data: {
          status: 'COMPLETED',
          processedAt: new Date(),
          lockedAt: null,
          leaseToken: null,
          lastError: null,
        },
      });
    } catch (error) {
      const retryable = this.isRetryable(error);
      const terminal = !retryable || claim.attempts >= 6;
      const delayMs = Math.min(
        15 * 60_000,
        5_000 * 2 ** Math.max(0, claim.attempts - 1),
      );
      const jitter = Math.floor(
        Math.random() * Math.min(delayMs * 0.2, 30_000),
      );
      await this.prisma.webhookEvent.updateMany({
        where: {
          id: claim.id,
          leaseToken: claim.lease_token,
          status: 'PROCESSING',
        },
        data: {
          status: terminal ? 'DEAD' : 'RETRY',
          nextAttemptAt: terminal
            ? new Date()
            : new Date(Date.now() + delayMs + jitter),
          lockedAt: null,
          leaseToken: null,
          lastError: this.safeError(error),
        },
      });
      if (terminal)
        this.logger.error(
          'Stripe webhook moved to dead-letter.',
          this.safeError(error),
        );
      else
        this.logger.warn(
          'Stripe webhook scheduled for retry.',
          this.safeError(error),
        );
    }
  }

  private isRetryable(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;

    const candidate = error as {
      code?: unknown;
      errorCode?: unknown;
      type?: unknown;
      statusCode?: unknown;
    };
    const code =
      typeof candidate.code === 'string'
        ? candidate.code
        : typeof candidate.errorCode === 'string'
          ? candidate.errorCode
          : null;

    if (
      code &&
      ['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2034'].includes(code)
    ) {
      return true;
    }

    if (
      candidate.type === 'StripeConnectionError' ||
      candidate.type === 'StripeRateLimitError'
    ) {
      return true;
    }

    return (
      candidate.type === 'StripeAPIError' &&
      typeof candidate.statusCode === 'number' &&
      candidate.statusCode >= 500
    );
  }

  private safeError(error: unknown): string {
    const message =
      error instanceof Error ? error.message : 'Unknown processing error';
    return message
      .replace(/(sk|rk|whsec)_[A-Za-z0-9_]+/g, '[REDACTED]')
      .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
      .replace(
        /\b(access_token|refresh_token|client_secret|authorization)\s*[:=]\s*[^&\s]+/gi,
        '$1=[REDACTED]',
      )
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\+?\d[\d ()-]{7,}\d/g, '[PHONE]')
      .slice(0, 500);
  }
}
