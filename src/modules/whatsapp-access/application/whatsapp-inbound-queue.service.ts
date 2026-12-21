import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppAiService } from './whatsapp-ai.service';

interface ClaimedInboundJob {
  id: string;
  messageId: string;
  conversationId: string;
  attempts: number;
  lockedAt: Date;
}

@Injectable()
export class WhatsAppInboundQueueService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(WhatsAppInboundQueueService.name);
  private interval?: NodeJS.Timeout;
  private processing = false;
  private activeProcessingCycle: Promise<number> | null = null;
  private healthInterval?: NodeJS.Timeout;
  private evaluatingHealth = false;
  private activeHealthCycle: Promise<void> | null = null;
  private shuttingDown = false;
  private readonly maxAttempts = 6;
  private readonly leaseMs = 5 * 60 * 1000;
  private readonly healthCheckIntervalMs = 60 * 1000;
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: WhatsAppAiService,
    config?: ConfigService,
  ) {
    this.enabled = config
      ? config.get<string>('WHATSAPP_INBOUND_WORKER_ENABLED') === 'true'
      : true;
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.warn(
        'WhatsApp inbound worker disabled; queued messages remain pending.',
      );
      return;
    }

    this.interval = setInterval(
      () => this.startProcessingCycle('worker cycle'),
      5000,
    );
    this.healthInterval = setInterval(
      () => this.startHealthCycle('health monitor'),
      this.healthCheckIntervalMs,
    );
    this.interval.unref?.();
    this.healthInterval.unref?.();
    this.startProcessingCycle('startup cycle');
    this.startHealthCycle('startup health monitor');
  }

  async onModuleDestroy(): Promise<void> {
    this.shuttingDown = true;
    if (this.interval) clearInterval(this.interval);
    if (this.healthInterval) clearInterval(this.healthInterval);
    this.interval = undefined;
    this.healthInterval = undefined;

    // Drain both loops before Nest closes the database connection.
    const activeCycles: Promise<unknown>[] = [];
    if (this.activeProcessingCycle) {
      activeCycles.push(this.activeProcessingCycle);
    }
    if (this.activeHealthCycle) activeCycles.push(this.activeHealthCycle);
    await Promise.allSettled(activeCycles);
  }

  private startProcessingCycle(scope: string): void {
    if (this.shuttingDown || this.activeProcessingCycle) return;
    const cycle = this.processPending();
    this.activeProcessingCycle = cycle;
    void cycle.then(
      () => {
        if (this.activeProcessingCycle === cycle) {
          this.activeProcessingCycle = null;
        }
      },
      (error: unknown) => {
        this.logFailure(scope, error);
        if (this.activeProcessingCycle === cycle) {
          this.activeProcessingCycle = null;
        }
      },
    );
  }

  private startHealthCycle(scope: string): void {
    if (this.shuttingDown || this.activeHealthCycle) return;
    const cycle = this.evaluateQueueHealth();
    this.activeHealthCycle = cycle;
    void cycle.then(
      () => {
        if (this.activeHealthCycle === cycle) this.activeHealthCycle = null;
      },
      (error: unknown) => {
        this.logFailure(scope, error);
        if (this.activeHealthCycle === cycle) this.activeHealthCycle = null;
      },
    );
  }

  async enqueueInbound(
    conversationId: string,
    providerMessageId: string,
  ): Promise<void> {
    const message = await this.prisma.whatsAppConversationMessage.findFirst({
      where: { conversationId, providerMessageId, direction: 'INBOUND' },
      select: { id: true, intent: true },
    });
    if (!message || message.intent === 'HEALTH_OR_INJURY') return;
    await this.prisma.whatsAppInboundJob.upsert({
      where: { messageId: message.id },
      create: { messageId: message.id, conversationId },
      update: {},
    });
  }

  async processPending(limit = 10): Promise<number> {
    if (
      !this.enabled ||
      this.shuttingDown ||
      !this.prisma.whatsAppInboundJob ||
      this.processing
    )
      return 0;
    this.processing = true;
    let completed = 0;
    try {
      await this.recoverExpiredLeases();
      await this.reconcileUnqueuedMessages(Math.min(Math.max(limit, 1), 50));
      for (
        let index = 0;
        index < Math.min(Math.max(limit, 1), 20);
        index += 1
      ) {
        const job = await this.claimNext();
        if (!job) break;
        let currentLockedAt = job.lockedAt;
        let leaseLost = false;
        let heartbeatInFlight: Promise<void> | null = null;
        const heartbeat = setInterval(
          () => {
            if (heartbeatInFlight || leaseLost) return;
            heartbeatInFlight = (async () => {
              const renewedAt = new Date();
              const renewed = await this.prisma.whatsAppInboundJob.updateMany({
                where: {
                  id: job.id,
                  status: 'PROCESSING',
                  lockedAt: currentLockedAt,
                },
                data: { lockedAt: renewedAt },
              });
              if (renewed.count === 1) currentLockedAt = renewedAt;
              else leaseLost = true;
            })()
              .catch((error: unknown) => {
                leaseLost = true;
                this.logFailure('lease heartbeat ' + job.id, error);
              })
              .finally(() => {
                heartbeatInFlight = null;
              });
          },
          Math.floor(this.leaseMs / 3),
        );
        heartbeat.unref?.();

        try {
          await this.ai.answerInbound({
            conversationId: job.conversationId,
            inboundMessageId: job.messageId,
          });
          clearInterval(heartbeat);
          await Promise.resolve(heartbeatInFlight);
          if (leaseLost) {
            throw new Error('Inbound job lease lost during AI processing.');
          }
          const finalized = await this.prisma.whatsAppInboundJob.updateMany({
            where: {
              id: job.id,
              status: 'PROCESSING',
              lockedAt: currentLockedAt,
            },
            data: {
              status: 'COMPLETED',
              completedAt: new Date(),
              lockedAt: null,
              lastError: null,
            },
          });
          if (finalized.count !== 1) {
            leaseLost = true;
            throw new Error('Inbound job lease lost before completion.');
          }
          completed += 1;
        } catch (error) {
          clearInterval(heartbeat);
          await Promise.resolve(heartbeatInFlight);
          if (leaseLost) {
            this.logFailure('stale job lease ' + job.id, error);
            continue;
          }
          const terminal = job.attempts >= this.maxAttempts;
          const delayMs = Math.min(
            15_000 * 2 ** Math.max(job.attempts - 1, 0),
            60 * 60 * 1000,
          );
          const jitterMs = Math.floor(
            Math.random() * Math.min(delayMs * 0.2, 30_000),
          );
          const released = await this.prisma.whatsAppInboundJob.updateMany({
            where: {
              id: job.id,
              status: 'PROCESSING',
              lockedAt: currentLockedAt,
            },
            data: {
              status: terminal ? 'DEAD' : 'PENDING',
              nextAttemptAt: new Date(Date.now() + delayMs + jitterMs),
              lockedAt: null,
              lastError: this.safeError(error),
            },
          });
          if (released.count !== 1) {
            this.logFailure('stale job release ' + job.id, error);
            continue;
          }
          this.logFailure('job ' + job.id, error);
          if (!terminal) break;
        }
      }
    } finally {
      this.processing = false;
    }
    return completed;
  }

  async evaluateQueueHealth(now = new Date()): Promise<void> {
    if (
      this.shuttingDown ||
      this.evaluatingHealth ||
      !this.prisma.whatsAppInboundJob ||
      !this.prisma.auditLog
    )
      return;
    this.evaluatingHealth = true;
    try {
      const [groups, oldestPending, oldestProcessing] = await Promise.all([
        this.prisma.whatsAppInboundJob.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.whatsAppInboundJob.findFirst({
          where: { status: 'PENDING', nextAttemptAt: { lte: now } },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        this.prisma.whatsAppInboundJob.findFirst({
          where: { status: 'PROCESSING', lockedAt: { not: null } },
          orderBy: { lockedAt: 'asc' },
          select: { lockedAt: true },
        }),
      ]);
      const counts = Object.fromEntries(
        groups.map((group) => [group.status, group._count._all]),
      );
      const pendingCount = counts.PENDING ?? 0;
      const deadCount = counts.DEAD ?? 0;
      const conditions = [
        {
          key: 'queue.dead_jobs',
          active: deadCount > 0,
          severity: 'CRITICAL',
          title: 'Mensagens na fila de falhas definitivas',
          description: `${deadCount} job(s) aguardam análise ou reprocessamento.`,
        },
        {
          key: 'queue.pending_backlog',
          active: pendingCount >= 20,
          severity: 'WARNING',
          title: 'Acúmulo de mensagens pendentes',
          description: `${pendingCount} mensagens estão pendentes (limite: 20).`,
        },
        {
          key: 'queue.pending_latency',
          active: Boolean(
            oldestPending &&
              now.getTime() - oldestPending.createdAt.getTime() >=
                5 * 60 * 1000,
          ),
          severity: 'CRITICAL',
          title: 'Mensagem aguardando processamento há mais de 5 minutos',
          description: oldestPending
            ? `Mensagem mais antiga recebida em ${oldestPending.createdAt.toISOString()}.`
            : '',
        },
        {
          key: 'queue.processing_lease',
          active: Boolean(
            oldestProcessing?.lockedAt &&
              now.getTime() - oldestProcessing.lockedAt.getTime() >=
                this.leaseMs,
          ),
          severity: 'CRITICAL',
          title: 'Job com lease de processamento expirado',
          description: oldestProcessing?.lockedAt
            ? `Lease iniciado em ${oldestProcessing.lockedAt.toISOString()}.`
            : '',
        },
      ];

      for (const condition of conditions) {
        const latest = await this.prisma.auditLog.findFirst({
          where: {
            entityType: 'WHATSAPP_QUEUE_ALERT',
            entityId: condition.key,
          },
          orderBy: { createdAt: 'desc' },
          select: { action: true },
        });
        const isOpen =
          latest?.action === 'WHATSAPP_QUEUE_ALERT_OPENED' ||
          latest?.action === 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED';
        if (condition.active && !isOpen) {
          await this.prisma.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'whatsapp-queue-monitor',
              action: 'WHATSAPP_QUEUE_ALERT_OPENED',
              entityType: 'WHATSAPP_QUEUE_ALERT',
              entityId: condition.key,
              metadata: {
                severity: condition.severity,
                title: condition.title,
                description: condition.description,
              },
            },
          });
          this.logger.warn(`Queue alert opened: ${condition.key}`);
        } else if (!condition.active && isOpen) {
          await this.prisma.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'whatsapp-queue-monitor',
              action: 'WHATSAPP_QUEUE_ALERT_RESOLVED',
              entityType: 'WHATSAPP_QUEUE_ALERT',
              entityId: condition.key,
              metadata: { resolvedAt: now.toISOString() },
            },
          });
          this.logger.log(`Queue alert resolved: ${condition.key}`);
        }
      }
    } finally {
      this.evaluatingHealth = false;
    }
  }

  private async claimNext(): Promise<ClaimedInboundJob | null> {
    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<ClaimedInboundJob[]>(Prisma.sql`
        WITH candidate AS (
          SELECT job.id FROM whatsapp_inbound_jobs job
          JOIN whatsapp_conversation_messages message ON message.id = job.message_id
          WHERE job.status = 'PENDING' AND job.next_attempt_at <= NOW()
            AND NOT EXISTS (
              SELECT 1 FROM whatsapp_inbound_jobs earlier
              JOIN whatsapp_conversation_messages earlier_message ON earlier_message.id = earlier.message_id
              WHERE earlier.conversation_id = job.conversation_id
                AND earlier.status IN ('PENDING', 'PROCESSING')
                AND (earlier_message.occurred_at, earlier_message.created_at, earlier.id) < (message.occurred_at, message.created_at, job.id)
            )
          ORDER BY message.occurred_at, message.created_at, job.id
          FOR UPDATE OF job SKIP LOCKED LIMIT 1
        )
        UPDATE whatsapp_inbound_jobs job
        SET status = 'PROCESSING', attempts = job.attempts + 1, locked_at = NOW(), updated_at = NOW()
        FROM candidate WHERE job.id = candidate.id
        RETURNING job.id, (SELECT inbound.provider_message_id FROM whatsapp_conversation_messages inbound WHERE inbound.id = job.message_id) AS "messageId", job.conversation_id AS "conversationId", job.attempts, job.locked_at AS "lockedAt"
      `);
        return rows[0] ?? null;
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  private async recoverExpiredLeases(): Promise<void> {
    await this.prisma.whatsAppInboundJob.updateMany({
      where: {
        status: 'PROCESSING',
        lockedAt: { lt: new Date(Date.now() - this.leaseMs) },
      },
      data: { status: 'PENDING', lockedAt: null, nextAttemptAt: new Date() },
    });
  }

  private async reconcileUnqueuedMessages(limit: number): Promise<void> {
    // Reconcile only the short webhook-persistence/enqueue crash window.
    // Historical messages require explicit operational review, not silent replay.
    const reconciliationCutoff = new Date(Date.now() - 10 * 60 * 1000);
    const messages = await this.prisma.whatsAppConversationMessage.findMany({
      where: {
        direction: 'INBOUND',
        intent: { not: 'HEALTH_OR_INJURY' },
        createdAt: { gte: reconciliationCutoff },
        inboundJob: { is: null },
      },
      orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
      take: limit,
      select: { id: true, conversationId: true },
    });
    if (messages.length === 0) return;
    await this.prisma.whatsAppInboundJob.createMany({
      data: messages.map((message) => ({
        messageId: message.id,
        conversationId: message.conversationId,
      })),
      skipDuplicates: true,
    });
  }

  private safeError(error: unknown): string {
    const message =
      error instanceof Error
        ? error.message
        : 'Unknown inbound processing error';
    return message
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/(?:sk|rk|whsec)_[A-Za-z0-9_]+/g, '[REDACTED]')
      .replace(/access_token(?:=|:)\s*[^&\s]+/gi, 'access_token=[REDACTED]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\+?\d[\d ()-]{7,}\d/g, '[PHONE]')
      .replace(/[\r\n\t]/g, ' ')
      .slice(0, 500);
  }

  private logFailure(scope: string, error: unknown): void {
    this.logger.error(
      'WhatsApp inbound ' + scope + ' failed: ' + this.safeError(error),
    );
  }
}
