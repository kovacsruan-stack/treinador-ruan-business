import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { httpMetricsRegistry } from '../../../shared/infrastructure/observability/http-metrics.registry';

const CHECK_INTERVAL_MS = 60_000;
const PAYMENT_WITHOUT_JOURNEY_MS = 15 * 60_000;
const STALE_TRIAGE_MS = 24 * 60 * 60_000;
const STALE_DELIVERY_MS = 15 * 60_000;
const STALE_PROCESSING_MS = 5 * 60_000;
const ALERT_ENTITY = 'OPERATIONS_ALERT';

function readMetadataString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

export type OperationsAlertSeverity = 'warning' | 'critical';
export interface OperationsAlert {
  key: string;
  severity: OperationsAlertSeverity;
  title: string;
  description: string;
  count: number;
  firstDetectedAt: Date;
  lastUpdatedAt: Date;
  acknowledged: boolean;
  correlationId: string;
}

interface AlertDefinition {
  key: string;
  severity: OperationsAlertSeverity;
  title: string;
  description: string;
  count: number;
}

@Injectable()
export class OperationsAlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OperationsAlertsService.name);
  private interval?: NodeJS.Timeout;
  private evaluating = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return;
    this.interval = setInterval(() => {
      void this.evaluate().catch((error: unknown) => {
        this.logger.error('operations.alert_evaluation_failed', {
          correlationId: randomUUID(),
          errorType: error instanceof Error ? error.name : 'UnknownError',
        });
      });
    }, CHECK_INTERVAL_MS);
    this.interval.unref?.();
    void this.evaluate().catch((error: unknown) => {
      this.logger.error('operations.alert_initial_evaluation_failed', {
        correlationId: randomUUID(),
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
    });
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  async getDashboard(): Promise<Record<string, unknown>> {
    const now = new Date();
    const stalePaymentBefore = new Date(
      now.getTime() - PAYMENT_WITHOUT_JOURNEY_MS,
    );
    const staleTriageBefore = new Date(now.getTime() - STALE_TRIAGE_MS);
    const staleDeliveryBefore = new Date(now.getTime() - STALE_DELIVERY_MS);
    const staleProcessingBefore = new Date(now.getTime() - STALE_PROCESSING_MS);

    const [
      paidWithoutJourney,
      pendingOrders,
      triageAwaitingProtocol,
      staleTriages,
      outboxGroups,
      staleOutbox,
      staleOutboxProcessing,
      inboundGroups,
      staleInbound,
      staleInboundProcessing,
      webhookGroups,
      staleWebhooks,
      staleWebhookProcessing,
      metaEventGroups,
      staleMetaEvents,
      aiUsage,
      alerts,
    ] = await Promise.all([
      this.prisma.order.count({
        where: {
          status: 'PAID',
          paidAt: { lt: stalePaymentBefore },
          journey: { is: null },
        },
      }),
      this.prisma.order.count({ where: { status: 'PENDING' } }),
      this.prisma.essentialTriageSubmission.count({
        where: { status: 'AWAITING_PROTOCOL' },
      }),
      this.prisma.essentialTriageSubmission.count({
        where: {
          status: 'AWAITING_PROTOCOL',
          updatedAt: { lt: staleTriageBefore },
        },
      }),
      this.prisma.whatsAppOutbox.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.whatsAppOutbox.count({
        where: { status: 'PENDING', createdAt: { lt: staleDeliveryBefore } },
      }),
      this.prisma.whatsAppOutbox.count({
        where: {
          status: 'PROCESSING',
          lockedAt: { lt: staleProcessingBefore },
        },
      }),
      this.prisma.whatsAppInboundJob.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.whatsAppInboundJob.count({
        where: { status: 'PENDING', createdAt: { lt: staleDeliveryBefore } },
      }),
      this.prisma.whatsAppInboundJob.count({
        where: {
          status: 'PROCESSING',
          lockedAt: { lt: staleProcessingBefore },
        },
      }),
      this.prisma.webhookEvent.groupBy({
        by: ['provider', 'status'],
        _count: { _all: true },
      }),
      this.prisma.webhookEvent.count({
        where: {
          provider: 'stripe',
          status: { in: ['PENDING', 'RETRY'] },
          createdAt: { lt: staleDeliveryBefore },
        },
      }),
      this.prisma.webhookEvent.count({
        where: {
          provider: 'stripe',
          status: 'PROCESSING',
          lockedAt: { lt: staleProcessingBefore },
        },
      }),
      this.prisma.metaLeadEvent.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.metaLeadEvent.count({
        where: {
          status: { in: ['PENDING', 'RETRY'] },
          createdAt: { lt: staleDeliveryBefore },
        },
      }),
      this.prisma.aiUsageRecord.aggregate({
        where: {
          createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60_000) },
        },
        _count: { _all: true },
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _avg: { latencyMs: true },
      }),
      this.listAlerts(),
    ]);

    const [orphanStripeWebhooks, financialMismatches]: [number, number] =
      await Promise.all([
        this.countOrphanStripeWebhooks(now),
        this.prisma.auditLog.count({
          where: {
            entityType: 'ORDER',
            action: {
              in: [
                'CHECKOUT_SESSION_MISMATCH',
                'CHECKOUT_FAILURE_SESSION_MISMATCH',
                'CHECKOUT_EXPIRY_SESSION_MISMATCH',
              ],
            },
            createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60_000) },
          },
        }),
      ]);
    const toCounts = (
      rows: Array<{ status: string; _count: { _all: number } }>,
    ) => Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
    const outbox = toCounts(outboxGroups);
    const inbound = toCounts(inboundGroups);
    const webhooks = Object.fromEntries(
      webhookGroups.map((row) => [
        row.provider + '.' + row.status,
        row._count._all,
      ]),
    );
    const meta = toCounts(metaEventGroups);

    return {
      sampledAt: now.toISOString(),
      service: {
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        memory: {
          heapUsedBytes: process.memoryUsage().heapUsed,
          heapTotalBytes: process.memoryUsage().heapTotal,
          rssBytes: process.memoryUsage().rss,
        },
      },
      orders: {
        pending: pendingOrders,
        paidWithoutJourney: paidWithoutJourney,
      },
      triage: {
        awaitingProtocol: triageAwaitingProtocol,
        staleOver24h: staleTriages,
      },
      deliveries: {
        whatsappOutbox: {
          counts: outbox,
          stalePending: staleOutbox,
          staleProcessing: staleOutboxProcessing,
        },
        whatsappInbound: {
          counts: inbound,
          stalePending: staleInbound,
          staleProcessing: staleInboundProcessing,
        },
        stripeWebhooks: {
          counts: webhooks,
          stalePending: staleWebhooks,
          staleProcessing: staleWebhookProcessing,
          orphanInRecentSample: orphanStripeWebhooks,
        },
        metaEvents: { counts: meta, stalePending: staleMetaEvents },
        financialMismatchesLast7Days: financialMismatches,
      },
      ai: {
        windowDays: 30,
        requests: aiUsage._count._all,
        inputTokens: aiUsage._sum.inputTokens ?? 0,
        cachedInputTokens: aiUsage._sum.cachedInputTokens ?? 0,
        outputTokens: aiUsage._sum.outputTokens ?? 0,
        estimatedCostUsd: aiUsage._sum.estimatedCostUsd?.toString() ?? '0',
        averageLatencyMs: aiUsage._avg.latencyMs ?? 0,
      },
      alerts,
    };
  }

  async listAlerts(): Promise<OperationsAlert[]> {
    const events = await this.prisma.auditLog.findMany({
      where: { entityType: ALERT_ENTITY },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: { action: true, entityId: true, metadata: true, createdAt: true },
    });
    const latest = new Map<string, (typeof events)[number]>();
    for (const event of events)
      if (!latest.has(event.entityId)) latest.set(event.entityId, event);
    return Array.from(latest.values())
      .filter(
        (event) =>
          event.action === 'OPERATIONS_ALERT_OPENED' ||
          event.action === 'OPERATIONS_ALERT_ACKNOWLEDGED',
      )
      .map((event) => {
        const metadata = (event.metadata ?? {}) as Record<string, unknown>;
        return {
          key: event.entityId,
          severity: metadata.severity === 'critical' ? 'critical' : 'warning',
          title: readMetadataString(metadata.title, event.entityId),
          description: readMetadataString(
            metadata.description,
            'Exceção operacional detectada.',
          ),
          count: Number(metadata.count ?? 0),
          firstDetectedAt: new Date(
            readMetadataString(
              metadata.firstDetectedAt,
              event.createdAt.toISOString(),
            ),
          ),
          lastUpdatedAt: event.createdAt,
          acknowledged: event.action === 'OPERATIONS_ALERT_ACKNOWLEDGED',
          correlationId: readMetadataString(
            metadata.correlationId,
            'unavailable',
          ),
        };
      });
  }

  async acknowledge(key: string): Promise<{ key: string; acknowledged: true }> {
    const allowed = new Set([
      'orders.paid_without_journey',
      'triage.stale',
      'whatsapp.outbox_dead',
      'whatsapp.outbox_stalled',
      'whatsapp.inbound_dead',
      'whatsapp.inbound_stalled',
      'http.server_error_rate',
      'stripe.webhook_dead',
      'stripe.webhook_stalled',
      'stripe.webhook_orphan',
      'stripe.financial_mismatch',
      'meta.events_failed',
      'meta.events_stalled',
    ]);
    if (!allowed.has(key))
      throw new BadRequestException('Identificador de alerta inválido.');
    const latest = await this.prisma.auditLog.findFirst({
      where: { entityType: ALERT_ENTITY, entityId: key },
      orderBy: { createdAt: 'desc' },
      select: { action: true, metadata: true },
    });
    if (latest?.action !== 'OPERATIONS_ALERT_OPENED')
      return { key, acknowledged: true };
    await this.prisma.auditLog.create({
      data: {
        actorType: 'STAFF',
        actorId: 'local-admin',
        action: 'OPERATIONS_ALERT_ACKNOWLEDGED',
        entityType: ALERT_ENTITY,
        entityId: key,
        metadata: (latest.metadata ?? {}) as object,
      },
    });
    return { key, acknowledged: true };
  }

  async evaluate(): Promise<void> {
    if (this.evaluating) return;
    this.evaluating = true;
    try {
      const now = new Date();
      const stalePaymentBefore = new Date(
        now.getTime() - PAYMENT_WITHOUT_JOURNEY_MS,
      );
      const staleTriageBefore = new Date(now.getTime() - STALE_TRIAGE_MS);
      const staleDeliveryBefore = new Date(now.getTime() - STALE_DELIVERY_MS);
      const staleProcessingBefore = new Date(
        now.getTime() - STALE_PROCESSING_MS,
      );
      const [
        paidWithoutJourney,
        staleTriages,
        outboxDead,
        outboxStalled,
        inboundDead,
        inboundStalled,
        webhookDead,
        webhookStalled,
        metaFailed,
        metaStalled,
        orphanStripeWebhooks,
        financialMismatches,
      ] = await Promise.all([
        this.prisma.order.count({
          where: {
            status: 'PAID',
            paidAt: { lt: stalePaymentBefore },
            journey: { is: null },
          },
        }),
        this.prisma.essentialTriageSubmission.count({
          where: {
            status: 'AWAITING_PROTOCOL',
            updatedAt: { lt: staleTriageBefore },
          },
        }),
        this.prisma.whatsAppOutbox.count({
          where: { status: { in: ['DEAD', 'FAILED'] } },
        }),
        this.prisma.whatsAppOutbox.count({
          where: {
            OR: [
              { status: 'PENDING', createdAt: { lt: staleDeliveryBefore } },
              { status: 'PROCESSING', lockedAt: { lt: staleProcessingBefore } },
            ],
          },
        }),
        this.prisma.whatsAppInboundJob.count({ where: { status: 'DEAD' } }),
        this.prisma.whatsAppInboundJob.count({
          where: {
            OR: [
              { status: 'PENDING', createdAt: { lt: staleDeliveryBefore } },
              { status: 'PROCESSING', lockedAt: { lt: staleProcessingBefore } },
            ],
          },
        }),
        this.prisma.webhookEvent.count({
          where: { provider: 'stripe', status: 'DEAD' },
        }),
        this.prisma.webhookEvent.count({
          where: {
            provider: 'stripe',
            OR: [
              {
                status: { in: ['PENDING', 'RETRY'] },
                createdAt: { lt: staleDeliveryBefore },
              },
              { status: 'PROCESSING', lockedAt: { lt: staleProcessingBefore } },
            ],
          },
        }),
        this.prisma.metaLeadEvent.count({ where: { status: 'FAILED' } }),
        this.prisma.metaLeadEvent.count({
          where: {
            status: { in: ['PENDING', 'RETRY'] },
            createdAt: { lt: staleDeliveryBefore },
          },
        }),
        this.countOrphanStripeWebhooks(now),
        this.prisma.auditLog.count({
          where: {
            entityType: 'ORDER',
            action: {
              in: [
                'CHECKOUT_SESSION_MISMATCH',
                'CHECKOUT_FAILURE_SESSION_MISMATCH',
                'CHECKOUT_EXPIRY_SESSION_MISMATCH',
              ],
            },
            createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60_000) },
          },
        }),
      ]);
      const http = httpMetricsRegistry.snapshot();
      const httpErrorThresholdReached =
        http.requests >= 20 && http.errorRate >= 0.05;
      const definitions: AlertDefinition[] = [
        {
          key: 'http.server_error_rate',
          severity: 'warning',
          title: 'Taxa de erros HTTP elevada',
          description:
            'Mais de 5% de respostas com erro na janela móvel de 5 minutos, com volume mínimo de 20 requisições.',
          count: httpErrorThresholdReached ? http.serverErrors : 0,
        },
        {
          key: 'orders.paid_without_journey',
          severity: 'critical',
          title: 'Pagamento sem jornada',
          description: 'Pedidos pagos sem jornada após 15 minutos.',
          count: paidWithoutJourney,
        },
        {
          key: 'triage.stale',
          severity: 'warning',
          title: 'Triagem parada',
          description: 'Triagens aguardando protocolo há mais de 24 horas.',
          count: staleTriages,
        },
        {
          key: 'whatsapp.outbox_dead',
          severity: 'critical',
          title: 'WhatsApp Outbox em DEAD/FAILED',
          description: 'Mensagens que atingiram estado terminal de entrega.',
          count: outboxDead,
        },
        {
          key: 'whatsapp.outbox_stalled',
          severity: 'warning',
          title: 'WhatsApp Outbox parada',
          description:
            'Mensagens pendentes há 15 minutos ou em processamento há 5 minutos.',
          count: outboxStalled,
        },
        {
          key: 'whatsapp.inbound_dead',
          severity: 'critical',
          title: 'Entrada WhatsApp em DEAD',
          description: 'Eventos de entrada que esgotaram as tentativas.',
          count: inboundDead,
        },
        {
          key: 'whatsapp.inbound_stalled',
          severity: 'warning',
          title: 'Fila de entrada WhatsApp parada',
          description: 'Jobs pendentes há 15 minutos ou com lease vencida.',
          count: inboundStalled,
        },
        {
          key: 'stripe.webhook_dead',
          severity: 'critical',
          title: 'Webhook Stripe em DEAD',
          description: 'Webhooks Stripe que esgotaram as tentativas.',
          count: webhookDead,
        },
        {
          key: 'stripe.webhook_stalled',
          severity: 'warning',
          title: 'Webhook Stripe atrasado',
          description: 'Webhooks pendentes há 15 minutos ou com lease vencida.',
          count: webhookStalled,
        },
        {
          key: 'stripe.webhook_orphan',
          severity: 'critical',
          title: 'Webhook Stripe órfão',
          description:
            'Webhooks de checkout concluídos sem pedido local correspondente na amostra recente.',
          count: orphanStripeWebhooks,
        },
        {
          key: 'stripe.financial_mismatch',
          severity: 'critical',
          title: 'Divergência financeira Stripe',
          description:
            'Divergências de sessão de checkout registradas nos últimos 7 dias.',
          count: financialMismatches,
        },
        {
          key: 'meta.events_failed',
          severity: 'critical',
          title: 'Eventos Meta com falha',
          description: 'Eventos de conversão que atingiram estado FAILED.',
          count: metaFailed,
        },
        {
          key: 'meta.events_stalled',
          severity: 'warning',
          title: 'Eventos Meta atrasados',
          description: 'Eventos de conversão pendentes há 15 minutos.',
          count: metaStalled,
        },
      ];
      const current = await this.prisma.auditLog.findMany({
        where: { entityType: ALERT_ENTITY },
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: { action: true, entityId: true, metadata: true },
      });
      const latest = new Map<string, (typeof current)[number]>();
      for (const event of current)
        if (!latest.has(event.entityId)) latest.set(event.entityId, event);
      for (const definition of definitions) {
        const previous = latest.get(definition.key);
        const previousMetadata = (previous?.metadata ?? {}) as Record<
          string,
          unknown
        >;
        const isOpen = previous?.action === 'OPERATIONS_ALERT_OPENED';
        if (definition.count > 0) {
          if (
            (isOpen || previous?.action === 'OPERATIONS_ALERT_ACKNOWLEDGED') &&
            Number(previousMetadata.count ?? 0) === definition.count &&
            previousMetadata.severity === definition.severity
          )
            continue;
          const correlationId = randomUUID();
          await this.prisma.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'operations-monitor',
              action: 'OPERATIONS_ALERT_OPENED',
              entityType: ALERT_ENTITY,
              entityId: definition.key,
              metadata: {
                severity: definition.severity,
                title: definition.title,
                description: definition.description,
                count: definition.count,
                firstDetectedAt: isOpen
                  ? readMetadataString(
                      previousMetadata.firstDetectedAt,
                      now.toISOString(),
                    )
                  : now.toISOString(),
                correlationId,
              },
            },
          });
          this.logger.warn(
            JSON.stringify({
              event: 'operations.alert.opened',
              key: definition.key,
              severity: definition.severity,
              count: definition.count,
              correlationId,
            }),
          );
        } else if (
          isOpen ||
          previous?.action === 'OPERATIONS_ALERT_ACKNOWLEDGED'
        ) {
          await this.prisma.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'operations-monitor',
              action: 'OPERATIONS_ALERT_RESOLVED',
              entityType: ALERT_ENTITY,
              entityId: definition.key,
              metadata: {
                title: definition.title,
                resolvedAt: now.toISOString(),
                correlationId: randomUUID(),
              },
            },
          });
        }
      }
    } finally {
      this.evaluating = false;
    }
  }

  private async countOrphanStripeWebhooks(now: Date): Promise<number> {
    const sample = await this.prisma.webhookEvent.findMany({
      where: {
        provider: 'stripe',
        status: 'COMPLETED',
        eventType: {
          in: [
            'checkout.session.completed',
            'checkout.session.async_payment_succeeded',
          ],
        },
        createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60_000) },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, payload: true },
    });
    if (!sample.length) return 0;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const orderIds = sample.map((event) => {
      const payload = event.payload as {
        data?: { object?: { metadata?: { orderId?: unknown } } };
      };
      const orderId = payload?.data?.object?.metadata?.orderId;
      return typeof orderId === 'string' && uuidPattern.test(orderId)
        ? orderId
        : null;
    });
    const validIds = Array.from(
      new Set(orderIds.filter((id): id is string => id !== null)),
    );
    const existingOrders = validIds.length
      ? await this.prisma.order.findMany({
          where: { id: { in: validIds } },
          select: { id: true },
        })
      : [];
    const existingIds = new Set(existingOrders.map((order) => order.id));
    return orderIds.filter((id) => id === null || !existingIds.has(id)).length;
  }
}
