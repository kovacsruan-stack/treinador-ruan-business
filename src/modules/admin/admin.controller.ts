import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  Optional,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConversationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import {
  calculateLeadScore,
  LeadQueue,
} from '../leads/domain/lead-scoring.policy';
import { LeadFollowUpService } from '../leads/application/lead-follow-up.service';
import type {
  ScheduleLeadFollowUpInput,
  UpdateLeadFollowUpInput,
} from '../leads/application/lead-follow-up.service';
import { AiProviderGateway } from '../whatsapp-access/application/ai-provider.gateway';
import { ConversationOrchestratorService } from '../whatsapp-access/application/conversation-orchestrator.service';
import { WhatsAppOutboxService } from '../whatsapp-access/application/whatsapp-outbox.service';
import { AdminLocalAccessGuard } from './admin-local-access.guard';
import { AdminRbacGuard, RequireAdminRole } from './admin-rbac.guard';
import { OperationsAlertsService } from '../operations-alerts/application/operations-alerts.service';
import { httpMetricsRegistry } from '../../shared/infrastructure/observability/http-metrics.registry';
import {
  IntegrationConfigService,
  type UpsertIntegrationInput,
} from '../integrations/application/integration-config.service';
import {
  IntegrationAdapterRegistry,
  type IntegrationCategory,
} from '../integrations/domain/integration-adapter.registry';
import {
  LgpdGovernanceService,
  type LgpdRetentionPolicyConfig,
} from '../integrations/application/lgpd-governance.service';
import { StudentRetentionService } from '../student-retention/application/student-retention.service';
import type {
  CheckInFeedbackCategory,
  CheckInStatus,
  CheckInType,
} from '../student-retention/domain/student-checkin.policy';
import { DistributedRateLimitGuard } from '../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../shared/presentation/decorators/rate-limit.decorator';

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
] as const;
type LeadStatus = (typeof LEAD_STATUSES)[number];

const INTEGRATION_CATEGORIES: readonly IntegrationCategory[] = [
  'AI',
  'META',
  'STRIPE',
  'N8N',
  'SMTP',
  'EMAIL_SERVICE',
  'S3_STORAGE',
  'GOOGLE_APIS',
  'ANALYTICS',
  'MONITORING',
  'CUSTOM',
];

@Controller('admin')
@UseGuards(AdminLocalAccessGuard, AdminRbacGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiProviders: AiProviderGateway,
    private readonly conversations: ConversationOrchestratorService,
    private readonly whatsappOutbox: WhatsAppOutboxService,
    private readonly leadFollowUps: LeadFollowUpService,
    @Optional() private readonly operationsAlerts?: OperationsAlertsService,
    @Optional() private readonly integrationConfigs?: IntegrationConfigService,
    @Optional()
    private readonly integrationAdapters?: IntegrationAdapterRegistry,
    @Optional() private readonly lgpdGovernance?: LgpdGovernanceService,
    @Optional() private readonly studentRetention?: StudentRetentionService,
  ) {}

  @Get('operations/observability')
  async getOperationsObservability(): Promise<unknown> {
    if (!this.operationsAlerts)
      throw new NotFoundException('Observabilidade indisponível.');
    const dashboard = await this.operationsAlerts.getDashboard();
    return { ...dashboard, http: httpMetricsRegistry.snapshot() };
  }

  @Get('operations/alerts')
  async listOperationsAlerts(): Promise<unknown> {
    if (!this.operationsAlerts)
      throw new NotFoundException('Alertas operacionais indisponíveis.');
    return this.operationsAlerts.listAlerts();
  }

  @Post('operations/alerts/:key/acknowledge')
  async acknowledgeOperationsAlert(
    @Param('key') key: string,
  ): Promise<unknown> {
    if (!this.operationsAlerts)
      throw new NotFoundException('Alertas operacionais indisponíveis.');
    return this.operationsAlerts.acknowledge(key);
  }
  @Get('operations/stripe-webhooks/queue')
  async getStripeWebhookQueueHealth(): Promise<unknown> {
    const [groups, oldestPending, oldestProcessing, latestDead] =
      await Promise.all([
        this.prisma.webhookEvent.groupBy({
          by: ['status'],
          where: { provider: 'stripe' },
          _count: { _all: true },
        }),
        this.prisma.webhookEvent.findFirst({
          where: { provider: 'stripe', status: { in: ['PENDING', 'RETRY'] } },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        this.prisma.webhookEvent.findFirst({
          where: { provider: 'stripe', status: 'PROCESSING' },
          orderBy: { lockedAt: 'asc' },
          select: { lockedAt: true },
        }),
        this.prisma.webhookEvent.findFirst({
          where: { provider: 'stripe', status: 'DEAD' },
          orderBy: { createdAt: 'desc' },
          select: { eventType: true, createdAt: true },
        }),
      ]);
    const counts = Object.fromEntries(
      ['PENDING', 'PROCESSING', 'RETRY', 'COMPLETED', 'DEAD'].map((status) => [
        status,
        groups.find((group) => group.status === status)?._count._all ?? 0,
      ]),
    );
    return {
      provider: 'stripe',
      counts,
      pendingTotal: counts.PENDING + counts.RETRY,
      oldestPendingAt: oldestPending?.createdAt ?? null,
      oldestProcessingAt: oldestProcessing?.lockedAt ?? null,
      latestDeadLetter: latestDead,
      sampledAt: new Date(),
    };
  }

  @Get('operations/stripe-reconciliation')
  async getStripeReconciliation(): Promise<unknown> {
    const sampledAt = new Date();
    const staleBefore = new Date(sampledAt.getTime() - 24 * 60 * 60 * 1000);
    const mismatchSince = new Date(
      sampledAt.getTime() - 7 * 24 * 60 * 60 * 1000,
    );
    const sampleLimit = 100;

    const [
      statusGroups,
      stalePending,
      paidOrders,
      mismatchEvents,
      stalePendingTotal,
      paidTotal,
      mismatchTotal,
    ] = await Promise.all([
      this.prisma.order.groupBy({
        by: ['status'],
        where: { provider: 'stripe' },
        _count: { _all: true },
      }),
      this.prisma.order.findMany({
        where: {
          provider: 'stripe',
          status: 'PENDING',
          providerOrderId: { startsWith: 'pending_' },
          createdAt: { lt: staleBefore },
        },
        orderBy: { createdAt: 'asc' },
        take: sampleLimit,
        select: {
          id: true,
          providerOrderId: true,
          createdAt: true,
          total: true,
          currency: true,
        },
      }),
      this.prisma.order.findMany({
        where: { provider: 'stripe', status: 'PAID' },
        orderBy: { paidAt: 'desc' },
        take: sampleLimit,
        select: { id: true, paidAt: true, total: true, currency: true },
      }),
      this.prisma.auditLog.findMany({
        where: {
          entityType: 'ORDER',
          action: {
            in: [
              'CHECKOUT_SESSION_MISMATCH',
              'CHECKOUT_FAILURE_SESSION_MISMATCH',
              'CHECKOUT_EXPIRY_SESSION_MISMATCH',
            ],
          },
          createdAt: { gte: mismatchSince },
        },
        orderBy: { createdAt: 'desc' },
        take: sampleLimit,
        select: { entityId: true, action: true, createdAt: true },
      }),
      this.prisma.order.count({
        where: {
          provider: 'stripe',
          status: 'PENDING',
          providerOrderId: { startsWith: 'pending_' },
          createdAt: { lt: staleBefore },
        },
      }),
      this.prisma.order.count({
        where: { provider: 'stripe', status: 'PAID' },
      }),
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
          createdAt: { gte: mismatchSince },
        },
      }),
    ]);

    const paidIds = paidOrders.map((order) => order.id);
    const paidAuditRows = paidIds.length
      ? await this.prisma.auditLog.findMany({
          where: {
            entityType: 'ORDER',
            action: 'CHECKOUT_PAID',
            entityId: { in: paidIds },
          },
          select: { entityId: true },
        })
      : [];
    const paidAuditIds = new Set(paidAuditRows.map((row) => row.entityId));

    return {
      mode: 'LOCAL_READ_ONLY',
      provider: 'stripe',
      externalStripeQueried: false,
      sampledAt,
      thresholds: { stalePendingHours: 24, mismatchWindowDays: 7, sampleLimit },
      countsByStatus: Object.fromEntries(
        statusGroups.map((group) => [group.status, group._count._all]),
      ),
      stalePending: {
        total: stalePendingTotal,
        sample: stalePending.map(
          ({ id, providerOrderId, createdAt, total, currency }) => ({
            id,
            providerReferencePending: providerOrderId.startsWith('pending_'),
            createdAt,
            total,
            currency,
            severity: 'REVIEW',
          }),
        ),
        truncated: stalePendingTotal > stalePending.length,
      },
      paidWithoutAudit: {
        totalInSample: paidOrders.filter((order) => !paidAuditIds.has(order.id))
          .length,
        paidOrdersSampled: paidOrders.length,
        paidOrdersTotal: paidTotal,
        sample: paidOrders
          .filter((order) => !paidAuditIds.has(order.id))
          .map(({ id, paidAt, total, currency }) => ({
            id,
            paidAt,
            total,
            currency,
            severity: 'REVIEW',
          })),
        truncated: paidTotal > paidOrders.length,
        note: 'Aus?ncia de auditoria ? um ind?cio para revis?o, n?o prova isolada de falha financeira.',
      },
      sessionMismatches: {
        total: mismatchTotal,
        sample: mismatchEvents.map(({ entityId, action, createdAt }) => ({
          orderId: entityId,
          action,
          createdAt,
          severity: 'REVIEW',
        })),
        truncated: mismatchTotal > mismatchEvents.length,
      },
    };
  }

  @Get('crm/summary')
  async getSummary(): Promise<unknown> {
    const [total, groups, recent] = await Promise.all([
      this.prisma.lead.count(),
      this.prisma.lead.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.lead.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          name: true,
          status: true,
          source: true,
          createdAt: true,
        },
      }),
    ]);
    return { total, byStatus: groups, recent };
  }

  @Get('reports/weekly')
  async getWeeklyReport(@Query('days') daysRaw = '7'): Promise<unknown> {
    const days = Number(daysRaw);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      throw new BadRequestException(
        'The reporting window must be between 1 and 90 days.',
      );
    }

    const sampledAt = new Date();
    const from = new Date(sampledAt.getTime() - days * 24 * 60 * 60 * 1000);
    const createdInPeriod = { createdAt: { gte: from } };
    const occurredInPeriod = { occurredAt: { gte: from } };

    const [
      leadsByStatus,
      paidOrdersByCurrency,
      pendingOrdersCount,
      expiredCheckouts,
      recoveryTasks,
      inboundMessages,
      outboundMessages,
      aiUsage,
    ] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['status'],
        where: createdInPeriod,
        _count: { _all: true },
        orderBy: { status: 'asc' },
      }),
      this.prisma.order.groupBy({
        by: ['currency'],
        where: { status: 'PAID', paidAt: { gte: from } },
        _sum: { total: true },
        _count: { _all: true },
        orderBy: { currency: 'asc' },
      }),
      this.prisma.order.count({
        where: { status: 'PENDING', ...createdInPeriod },
      }),
      this.prisma.auditLog.count({
        where: {
          entityType: 'ORDER',
          action: 'CHECKOUT_SESSION_EXPIRED',
          createdAt: { gte: from },
        },
      }),
      this.prisma.auditLog.count({
        where: {
          action: 'CHECKOUT_RECOVERY_TASK_SCHEDULED',
          createdAt: { gte: from },
        },
      }),
      this.prisma.whatsAppConversationMessage.count({
        where: { direction: 'INBOUND', ...occurredInPeriod },
      }),
      this.prisma.whatsAppConversationMessage.count({
        where: {
          direction: 'OUTBOUND',
          status: { in: ['SENT', 'DELIVERED', 'READ'] },
          ...occurredInPeriod,
        },
      }),
      this.prisma.aiUsageRecord.aggregate({
        where: createdInPeriod,
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _count: { _all: true },
      }),
    ]);

    return {
      mode: 'LOCAL_READ_ONLY',
      sampledAt,
      period: { from, to: sampledAt, days },
      acquisition: {
        totalLeads: leadsByStatus.reduce(
          (total, group) => total + group._count._all,
          0,
        ),
        byStatus: Object.fromEntries(
          leadsByStatus.map((group) => [group.status, group._count._all]),
        ),
      },
      sales: {
        paidOrdersCount: paidOrdersByCurrency.reduce(
          (total, group) => total + group._count._all,
          0,
        ),
        revenueByCurrency: Object.fromEntries(
          paidOrdersByCurrency.map((group) => [
            group.currency,
            group._sum.total?.toString() ?? '0.00',
          ]),
        ),
        pendingOrdersCount,
        expiredCheckouts,
        recoveryTasksScheduled: recoveryTasks,
      },
      whatsapp: { inboundMessages, outboundMessages },
      ai: {
        requests: aiUsage._count._all,
        inputTokens: aiUsage._sum.inputTokens ?? 0,
        cachedInputTokens: aiUsage._sum.cachedInputTokens ?? 0,
        outputTokens: aiUsage._sum.outputTokens ?? 0,
        estimatedCostUsd:
          aiUsage._sum.estimatedCostUsd?.toString() ?? '0.00000000',
      },
    };
  }

  @Get('crm/leads')
  async listLeads(
    @Query('status') status?: string,
    @Query('queue') queue?: string,
  ): Promise<unknown> {
    if (status && !LEAD_STATUSES.includes(status as LeadStatus)) {
      throw new BadRequestException('Filtro de status inválido.');
    }
    const queues: LeadQueue[] = ['HUMAN_REVIEW', 'READY', 'NURTURE'];
    if (queue && !queues.includes(queue as LeadQueue)) {
      throw new BadRequestException('Fila de distribuição inválida.');
    }
    const leads = await this.prisma.lead.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        phoneE164: true,
        source: true,
        utmSource: true,
        campaign: true,
        medium: true,
        landingPath: true,
        marketingConsentAt: true,
        contactChannel: true,
        contactRequestedAt: true,
        consentEvents: {
          where: { purpose: 'MARKETING_COMMUNICATION' },
          orderBy: { occurredAt: 'desc' },
          take: 1,
          select: { action: true, channel: true, occurredAt: true },
        },
        qualificationData: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    const scored = leads.map(({ consentEvents, ...lead }) => ({
      ...lead,
      marketingConsent: {
        status: consentEvents?.[0]?.action ?? 'NOT_RECORDED',
        channel: consentEvents?.[0]?.channel ?? null,
        occurredAt: consentEvents?.[0]?.occurredAt ?? null,
      },
      scoring: calculateLeadScore({
        status: lead.status,
        source: lead.source,
        qualificationData: lead.qualificationData,
      }),
    }));
    const filtered = queue
      ? scored.filter((lead) => lead.scoring.queue === queue)
      : scored;
    return filtered.sort(
      (left, right) =>
        right.scoring.score - left.scoring.score ||
        right.createdAt.getTime() - left.createdAt.getTime(),
    );
  }

  @Get('crm/follow-ups')
  listLeadFollowUps(@Query('status') status = 'PENDING'): Promise<unknown> {
    return this.leadFollowUps.list(status);
  }

  @Post('crm/leads/:id/follow-ups')
  scheduleLeadFollowUp(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ScheduleLeadFollowUpInput,
  ): Promise<unknown> {
    return this.leadFollowUps.schedule(id, body);
  }

  @Patch('crm/follow-ups/:id')
  updateLeadFollowUp(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateLeadFollowUpInput,
  ): Promise<unknown> {
    return this.leadFollowUps.update(id, body);
  }

  @Post('crm/leads/:id/consent/marketing/revoke')
  async revokeLeadMarketingConsent(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    return await this.prisma.$transaction(
      async (tx) => {
        const lead = await tx.lead.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!lead) throw new BadRequestException('Lead não encontrado.');

        const latest = await tx.leadConsentEvent.findFirst({
          where: {
            leadId: id,
            purpose: 'MARKETING_COMMUNICATION',
          },
          orderBy: { occurredAt: 'desc' },
          select: { action: true, channel: true },
        });
        if (latest?.action === 'REVOKED' && latest.channel === 'UNSPECIFIED') {
          return { status: 'REVOKED', changed: false };
        }

        const occurredAt = new Date();
        const event = await tx.leadConsentEvent.create({
          data: {
            leadId: id,
            purpose: 'MARKETING_COMMUNICATION',
            channel: 'UNSPECIFIED',
            action: 'REVOKED',
            source: 'admin_local',
            policyVersion: 'marketing-v1',
            idempotencyKey: 'lead:' + id + ':marketing:revoke:' + randomUUID(),
            occurredAt,
          },
          select: { id: true, action: true, channel: true, occurredAt: true },
        });
        await tx.auditLog.create({
          data: {
            actorType: 'SYSTEM',
            actorId: 'local-crm',
            action: 'LEAD_MARKETING_CONSENT_REVOKED',
            entityType: 'Lead',
            entityId: id,
            metadata: { consentEventId: event.id, channel: 'UNSPECIFIED' },
          },
        });
        return { status: 'REVOKED', changed: true, event };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  @Patch('crm/leads/:id/status')
  async updateLeadStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { status?: string },
  ): Promise<unknown> {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== 'status') ||
      !LEAD_STATUSES.includes(body.status as LeadStatus)
    ) {
      throw new BadRequestException('Status de lead inválido.');
    }
    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.lead.findUnique({
          where: { id },
          select: { id: true, status: true },
        });
        if (!current) throw new BadRequestException('Lead não encontrado.');
        if (current.status === body.status) return current;

        const updated = await tx.lead.update({
          where: { id },
          data: { status: body.status },
          select: { id: true, status: true, updatedAt: true },
        });
        if (body.status === 'CONVERTED' || body.status === 'LOST') {
          await this.leadFollowUps.cancelPendingForLead(tx, id);
        }
        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId: 'local-admin',
            action: 'LEAD_STATUS_UPDATED',
            entityType: 'Lead',
            entityId: id,
            metadata: {
              previousStatus: current.status,
              status: updated.status,
            },
          },
        });
        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  @Get('whatsapp/conversations')
  async listWhatsAppConversations(
    @Query('status') status?: string,
    @Query('q') query?: string,
  ): Promise<unknown> {
    const allowedStatuses = Object.values(ConversationStatus);
    if (status && !allowedStatuses.includes(status as ConversationStatus)) {
      throw new BadRequestException('Filtro de conversa inválido.');
    }
    const normalizedQuery = query?.trim().slice(0, 40);
    const phoneDigits = normalizedQuery?.replace(/\D/g, '');
    return await this.prisma.whatsAppConversation.findMany({
      where: {
        ...(status ? { status: status as ConversationStatus } : {}),
        ...(phoneDigits
          ? { customer: { phoneE164: { contains: phoneDigits } } }
          : {}),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        status: true,
        automationEnabled: true,
        humanAssignedTo: true,
        humanTakenOverAt: true,
        lastMessageAt: true,
        lastIntent: true,
        qualificationStage: true,
        customer: { select: { id: true, phoneE164: true } },
        _count: { select: { messages: true } },
        messages: {
          orderBy: { occurredAt: 'desc' },
          take: 1,
          select: { body: true, direction: true, occurredAt: true },
        },
      },
    });
  }

  @Get('whatsapp/conversations/:id/messages')
  async getWhatsAppConversationMessages(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    const exists = await this.prisma.whatsAppConversation.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new BadRequestException('Conversa não encontrada.');
    return this.prisma.whatsAppConversationMessage.findMany({
      where: { conversationId: id },
      orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
      take: 500,
      select: {
        id: true,
        direction: true,
        status: true,
        body: true,
        intent: true,
        occurredAt: true,
      },
    });
  }

  @Post('whatsapp/conversations/:id/replies')
  async queueHumanWhatsAppReply(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { message?: string; idempotencyKey?: string },
  ): Promise<unknown> {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some(
        (key) => !['message', 'idempotencyKey'].includes(key),
      ) ||
      typeof body.message !== 'string' ||
      body.message.trim().length < 1 ||
      body.message.trim().length > 4096 ||
      typeof body.idempotencyKey !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        body.idempotencyKey,
      )
    ) {
      throw new BadRequestException(
        'Mensagem ou chave de idempotência inválida.',
      );
    }
    return this.whatsappOutbox.enqueue({
      conversationId: id,
      idempotencyKey: 'human:' + body.idempotencyKey,
      body: body.message,
      origin: 'HUMAN',
    });
  }

  @Post('whatsapp/conversations/:id/takeover')
  async takeOverWhatsAppConversation(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ updated: true; automationEnabled: false }> {
    await this.conversations.takeOver(id, 'local-admin');
    return { updated: true, automationEnabled: false };
  }

  @Post('whatsapp/conversations/:id/resume')
  async resumeWhatsAppAutomation(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ updated: true; automationEnabled: true }> {
    const conversation = await this.prisma.whatsAppConversation.findUnique({
      where: { id },
      select: { customer: { select: { whatsappMarketingOptOutAt: true } } },
    });
    if (!conversation)
      throw new BadRequestException('Conversa não encontrada.');
    if (conversation.customer.whatsappMarketingOptOutAt) {
      throw new BadRequestException(
        'A automação não pode ser retomada: o contato solicitou interrupção de mensagens.',
      );
    }
    await this.conversations.resumeAutomation(id, 'local-admin');
    return { updated: true, automationEnabled: true };
  }

  @Get('whatsapp/queue/summary')
  async getWhatsAppQueueSummary(): Promise<unknown> {
    const [groups, oldestPending, oldestDead, recentFailures] =
      await Promise.all([
        this.prisma.whatsAppInboundJob.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.whatsAppInboundJob.findFirst({
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true, nextAttemptAt: true },
        }),
        this.prisma.whatsAppInboundJob.findFirst({
          where: { status: 'DEAD' },
          orderBy: { updatedAt: 'desc' },
          select: { updatedAt: true },
        }),
        this.prisma.whatsAppInboundJob.count({
          where: { status: 'DEAD' },
        }),
      ]);
    const counts = Object.fromEntries(
      groups.map((group) => [group.status, group._count._all]),
    );
    return {
      counts: {
        PENDING: counts.PENDING ?? 0,
        PROCESSING: counts.PROCESSING ?? 0,
        COMPLETED: counts.COMPLETED ?? 0,
        DEAD: counts.DEAD ?? 0,
      },
      oldestPendingAt: oldestPending?.createdAt ?? null,
      nextPendingAttemptAt: oldestPending?.nextAttemptAt ?? null,
      latestDeadAt: oldestDead?.updatedAt ?? null,
      deadLetterCount: recentFailures,
    };
  }

  @Get('whatsapp/queue/alerts')
  async listWhatsAppQueueAlerts(): Promise<unknown> {
    const events = await this.prisma.auditLog.findMany({
      where: { entityType: 'WHATSAPP_QUEUE_ALERT' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { action: true, entityId: true, metadata: true, createdAt: true },
    });
    const latestByKey = new Map<string, (typeof events)[number]>();
    for (const event of events) {
      if (!latestByKey.has(event.entityId))
        latestByKey.set(event.entityId, event);
    }
    return Array.from(latestByKey.values())
      .filter(
        (event) =>
          event.action === 'WHATSAPP_QUEUE_ALERT_OPENED' ||
          event.action === 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED',
      )
      .map((event) => ({
        key: event.entityId,
        acknowledged: event.action === 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED',
        metadata: event.metadata,
        createdAt: event.createdAt,
      }));
  }

  @Post('whatsapp/queue/alerts/:key/acknowledge')
  async acknowledgeWhatsAppQueueAlert(
    @Param('key') key: string,
  ): Promise<{ key: string; acknowledged: true; alreadyAcknowledged?: true }> {
    const allowedKeys = new Set([
      'queue.dead_jobs',
      'queue.pending_backlog',
      'queue.pending_latency',
      'queue.processing_lease',
    ]);
    if (!allowedKeys.has(key)) {
      throw new BadRequestException('Identificador de alerta inválido.');
    }

    const latest = await this.prisma.auditLog.findFirst({
      where: { entityType: 'WHATSAPP_QUEUE_ALERT', entityId: key },
      orderBy: { createdAt: 'desc' },
      select: { action: true, metadata: true },
    });
    if (latest?.action === 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED') {
      return { key, acknowledged: true, alreadyAcknowledged: true };
    }
    if (latest?.action !== 'WHATSAPP_QUEUE_ALERT_OPENED') {
      throw new BadRequestException('O alerta não está ativo.');
    }

    await this.prisma.auditLog.create({
      data: {
        actorType: 'STAFF',
        actorId: 'local-admin',
        action: 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED',
        entityType: 'WHATSAPP_QUEUE_ALERT',
        entityId: key,
        metadata: {
          acknowledgedAt: new Date().toISOString(),
          severity:
            latest.metadata &&
            typeof latest.metadata === 'object' &&
            'severity' in latest.metadata
              ? latest.metadata.severity
              : 'WARNING',
        },
      },
    });
    return { key, acknowledged: true };
  }

  @Get('whatsapp/queue/jobs')
  async listWhatsAppQueueJobs(
    @Query('status') status?: string,
  ): Promise<unknown> {
    const allowedStatuses = ['PENDING', 'PROCESSING', 'COMPLETED', 'DEAD'];
    if (status && !allowedStatuses.includes(status)) {
      throw new BadRequestException('Filtro de fila inválido.');
    }
    const jobs = await this.prisma.whatsAppInboundJob.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        conversationId: true,
        status: true,
        attempts: true,
        nextAttemptAt: true,
        lockedAt: true,
        lastError: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        message: { select: { occurredAt: true } },
      },
    });
    return jobs.map((job) => ({
      ...job,
      lastError: this.sanitizeOperationalError(job.lastError),
    }));
  }

  @Patch('whatsapp/queue/jobs/:id/replay')
  async replayDeadWhatsAppJob(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.whatsAppInboundJob.findUnique({
          where: { id },
          select: {
            id: true,
            status: true,
            attempts: true,
            conversationId: true,
            message: { select: { occurredAt: true } },
          },
        });
        if (!current) throw new BadRequestException('Job não encontrado.');
        if (current.status !== 'DEAD') {
          throw new BadRequestException(
            'Somente jobs DEAD podem ser reprocessados.',
          );
        }
        const laterCompleted = await tx.whatsAppInboundJob.count({
          where: {
            conversationId: current.conversationId,
            status: 'COMPLETED',
            message: { occurredAt: { gt: current.message.occurredAt } },
          },
        });
        if (laterCompleted > 0) {
          throw new BadRequestException(
            'Este job ficou obsoleto: uma mensagem mais recente já foi processada.',
          );
        }
        const updated = await tx.whatsAppInboundJob.updateMany({
          where: { id, status: 'DEAD' },
          data: {
            status: 'PENDING',
            attempts: 0,
            nextAttemptAt: new Date(),
            lockedAt: null,
            lastError: null,
            completedAt: null,
          },
        });
        if (updated.count !== 1) {
          throw new BadRequestException(
            'O job mudou de estado. Atualize a fila e tente novamente.',
          );
        }
        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId: 'local-admin',
            action: 'WHATSAPP_INBOUND_JOB_REPLAYED',
            entityType: 'WhatsAppInboundJob',
            entityId: id,
            metadata: {
              previousStatus: current.status,
              previousAttempts: current.attempts,
            },
          },
        });
        return { id, status: 'PENDING', replayed: true };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private sanitizeOperationalError(value: string | null): string | null {
    if (!value) return null;
    const normalized = Array.from(value, (character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127 ? ' ' : character;
    }).join('');
    return normalized
      .replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [redacted]')
      .replace(
        /(api[_-]?key|token|secret|password)\s*[:=]\s*[^\s,;]+/gi,
        '$1=[redacted]',
      )
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted email]')
      .replace(/\+?\d[\d\s().-]{7,}\d/g, '[redacted phone]')
      .replace(/\s+/g, ' ')
      .slice(0, 500);
  }

  @Get('ai/qualification')
  async getAiQualification(): Promise<unknown> {
    const [stages, totalConversations, qualifiedLeads] = await Promise.all([
      this.prisma.whatsAppConversation.groupBy({
        by: ['qualificationStage'],
        where: { qualificationStage: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.whatsAppConversation.count(),
      this.prisma.lead.count({ where: { status: 'QUALIFIED' } }),
    ]);
    return { stages, totalConversations, qualifiedLeads };
  }

  @Get('events')
  async listEvents(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limitRaw = '50',
  ): Promise<unknown> {
    const limit = Number(limitRaw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('O limite deve estar entre 1 e 100.');
    }
    if (action !== undefined && (!action.trim() || action.length > 120)) {
      throw new BadRequestException('Filtro de a??o inv?lido.');
    }
    if (
      entityType !== undefined &&
      (!entityType.trim() || entityType.length > 80)
    ) {
      throw new BadRequestException('Filtro de entidade inv?lido.');
    }
    if (
      cursor !== undefined &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        cursor,
      )
    ) {
      throw new BadRequestException('Cursor inv?lido.');
    }
    const events = await this.prisma.auditLog.findMany({
      where: {
        ...(action ? { action: action.trim() } : {}),
        ...(entityType ? { entityType: entityType.trim() } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
      select: {
        id: true,
        actorType: true,
        actorId: true,
        action: true,
        entityType: true,
        entityId: true,
        createdAt: true,
      },
    });
    const hasMore = events.length > limit;
    const items = hasMore ? events.slice(0, limit) : events;
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
      hasMore,
    };
  }

  @Get('ai/providers')
  getAiProviderReadiness(): ReturnType<
    AiProviderGateway['getProviderReadiness']
  > {
    return this.aiProviders.getProviderReadiness();
  }

  @Get('ai/usage')
  async getAiUsage(@Query('days') daysRaw = '30'): Promise<unknown> {
    const days = Number(daysRaw);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      throw new BadRequestException(
        'The reporting window must be between 1 and 90 days.',
      );
    }
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const where = { createdAt: { gte: from } };
    const [providers, totals] = await Promise.all([
      this.prisma.aiUsageRecord.groupBy({
        by: ['provider', 'model'],
        where,
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _avg: { latencyMs: true },
        _count: { _all: true },
        orderBy: [{ provider: 'asc' }, { model: 'asc' }],
      }),
      this.prisma.aiUsageRecord.aggregate({
        where,
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _count: { _all: true },
      }),
    ]);
    return { from, days, totals, providers };
  }

  @Get('ai/governance')
  getAiGovernance(): unknown {
    return this.aiProviders.getFinancialGovernanceSnapshot();
  }

  @Patch('ai/governance/budgets')
  @RequireAdminRole('ADMIN')
  updateAiBudgets(
    @Body()
    body: {
      dailyBudgetUsd?: number;
      monthlyBudgetUsd?: number;
      perCustomerDailyBudgetUsd?: number;
      perConversationBudgetUsd?: number;
      perConversationTokenLimit?: number;
      perProviderDailyBudgetUsd?: Record<string, number>;
    },
  ): unknown {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Parâmetros de orçamento inválidos.');
    }
    return this.aiProviders.updateBudgetPolicy(body);
  }

  @Post('ai/governance/kill-switch')
  @RequireAdminRole('ADMIN')
  setAiFinancialKillSwitch(
    @Body() body: { active?: boolean; reason?: string },
  ): unknown {
    if (!body || typeof body.active !== 'boolean') {
      throw new BadRequestException(
        'Informe o campo booleano active para o Kill Switch Financeiro.',
      );
    }
    return this.aiProviders.setFinancialKillSwitch(
      body.active,
      body.reason,
      'MANUAL',
    );
  }

  @Get('ai/providers/:providerKey/health')
  checkAiProviderHealth(@Param('providerKey') providerKey: string): unknown {
    return this.aiProviders.checkProviderHealth(providerKey);
  }

  @Get('whatsapp/outbox/ambiguous')
  listAmbiguousWhatsAppDeliveries(): Promise<unknown> {
    return this.whatsappOutbox.listAmbiguousDeliveries();
  }

  @Post('whatsapp/outbox/:id/reconcile')
  @RequireAdminRole('OPERATOR')
  reconcileAmbiguousWhatsAppDelivery(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body()
    body: {
      resolution: 'CONFIRMED_SENT' | 'RETRY' | 'CANCEL';
      providerMessageId?: string;
      reason?: string;
    },
  ): Promise<unknown> {
    return this.whatsappOutbox.reconcileAmbiguousDelivery({
      outboxId: id,
      resolution: body?.resolution,
      providerMessageId: body?.providerMessageId,
      reason: body?.reason,
      actorId: 'local-admin',
    });
  }

  @Get('customers')
  async listCustomers(@Query('q') query?: string): Promise<unknown> {
    const normalized = query?.trim().slice(0, 60);
    return await this.prisma.customer.findMany({
      where: normalized
        ? {
            OR: [
              { name: { contains: normalized, mode: 'insensitive' } },
              { email: { contains: normalized, mode: 'insensitive' } },
              { phoneE164: { contains: normalized.replace(/\D/g, '') } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        phoneE164: true,
        whatsappOptInAt: true,
        whatsappMarketingConsentAt: true,
        whatsappMarketingOptOutAt: true,
        metaMarketingConsentAt: true,
        metaMarketingOptOutAt: true,
        createdAt: true,
        _count: {
          select: {
            orders: true,
            protocolAccesses: true,
          },
        },
      },
    });
  }

  @Get('financial/summary')
  async getFinancialSummary(): Promise<unknown> {
    const [orderGroups, paidAggregate, subscriptionGroups, recentOrders] =
      await Promise.all([
        this.prisma.order.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.order.aggregate({
          where: { status: 'PAID' },
          _sum: { total: true },
          _count: { _all: true },
        }),
        this.prisma.stripeSubscription.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.order.findMany({
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            provider: true,
            status: true,
            currency: true,
            total: true,
            paidAt: true,
            createdAt: true,
          },
        }),
      ]);

    return {
      ordersByStatus: Object.fromEntries(
        orderGroups.map((g) => [g.status, g._count._all]),
      ),
      paidOrdersCount: paidAggregate._count._all,
      paidRevenueTotal: paidAggregate._sum.total?.toString() ?? '0.00',
      subscriptionsByStatus: Object.fromEntries(
        subscriptionGroups.map((g) => [g.status, g._count._all]),
      ),
      recentOrders: recentOrders.map((o) => ({
        ...o,
        total: o.total.toString(),
      })),
    };
  }

  @Get('integrations/summary')
  async getIntegrationsSummary(
    @Query('tenantId') tenantId?: string,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    return this.integrationConfigs.getInfrastructureSummary(tenantId);
  }

  @Get('integrations/adapters')
  listIntegrationAdapters(): unknown {
    if (!this.integrationAdapters) {
      throw new NotFoundException('Registry de adapters indisponível.');
    }
    return this.integrationAdapters.listDescriptors();
  }

  @Get('integrations')
  async listIntegrations(
    @Query('tenantId') tenantId?: string,
    @Query('category') category?: string,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    let validatedCategory: IntegrationCategory | undefined;
    if (category) {
      const upper = category.trim().toUpperCase() as IntegrationCategory;
      if (!INTEGRATION_CATEGORIES.includes(upper)) {
        throw new BadRequestException('Categoria de integração inválida.');
      }
      validatedCategory = upper;
    }
    return this.integrationConfigs.listIntegrations(
      tenantId,
      validatedCategory,
    );
  }

  @Post('integrations')
  @RequireAdminRole('ADMIN')
  async createOrUpdateIntegration(
    @Body() body: UpsertIntegrationInput,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Payload de integração inválido.');
    }
    const category = String(
      body.category ?? '',
    ).toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    const saved = await this.integrationConfigs.upsertIntegration({
      ...body,
      category,
      actorId: 'local-admin',
    });

    if (category === 'AI' && body.secrets?.apiKey) {
      this.aiProviders.registerDynamicProvider({
        name: saved.providerKey,
        displayName: saved.displayName,
        protocol:
          saved.adapterType === 'openai-responses'
            ? 'openai-responses'
            : 'openai-chat-completions',
        apiKey: body.secrets.apiKey,
        endpoint:
          typeof saved.config.baseUrl === 'string' ? saved.config.baseUrl : '',
        model:
          typeof saved.config.defaultModel === 'string'
            ? saved.config.defaultModel
            : '',
        priority: saved.priority,
        timeoutMs: Number(saved.operationalParams.timeoutMs ?? 8000),
        rateLimitRequestsPerMinute: Number(
          saved.operationalParams.rateLimitRequestsPerMinute ?? 60,
        ),
        tokenLimitPerMinute: Number(
          saved.operationalParams.tokenLimitPerMinute ?? 120000,
        ),
        estimatedInputCostUsdPerMillion: Number(
          saved.operationalParams.estimatedInputCostUsdPerMillion ?? 0,
        ),
        estimatedOutputCostUsdPerMillion: Number(
          saved.operationalParams.estimatedOutputCostUsdPerMillion ?? 0,
        ),
        enabled: saved.isEnabled,
        isPrimary: saved.isPrimary,
        dataSharingApproved: Boolean(
          saved.operationalParams.dataSharingApproved ?? true,
        ),
      });
    }

    return saved;
  }

  @Patch('integrations/:category/:providerKey')
  @RequireAdminRole('ADMIN')
  async patchIntegration(
    @Param('category') categoryRaw: string,
    @Param('providerKey') providerKey: string,
    @Body() body: Partial<UpsertIntegrationInput>,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    const category = categoryRaw.trim().toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    return this.createOrUpdateIntegration({
      ...(body ?? {}),
      category,
      providerKey,
    });
  }

  @Delete('integrations/:category/:providerKey')
  @RequireAdminRole('ADMIN')
  async deleteIntegration(
    @Param('category') categoryRaw: string,
    @Param('providerKey') providerKey: string,
    @Query('tenantId') tenantId?: string,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    const category = categoryRaw.trim().toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    if (category === 'AI') {
      this.aiProviders.removeDynamicProvider(providerKey);
    }
    return this.integrationConfigs.removeIntegration(
      tenantId,
      category,
      providerKey,
      'local-admin',
    );
  }

  @Post('integrations/:category/:providerKey/test')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'admin-integration-test', limit: 20, windowMs: 60_000 })
  @RequireAdminRole('OPERATOR')
  async testIntegrationConnection(
    @Param('category') categoryRaw: string,
    @Param('providerKey') providerKey: string,
    @Body()
    body?: {
      tenantId?: string;
      testScope?: string;
      dryRunOnly?: boolean;
    },
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    const category = categoryRaw.trim().toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    return this.integrationConfigs.testIntegration(
      body?.tenantId,
      category,
      providerKey,
      {
        testScope: body?.testScope,
        dryRunOnly: body?.dryRunOnly ?? true,
        actorId: 'local-admin',
      },
    );
  }

  @Post('integrations/ai/:providerKey/set-primary')
  @RequireAdminRole('ADMIN')
  async setPrimaryAiProvider(
    @Param('providerKey') providerKey: string,
    @Body() body?: { tenantId?: string },
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    this.aiProviders.setPrimaryProvider(providerKey);
    return this.integrationConfigs.setPrimaryAiProvider(
      body?.tenantId,
      providerKey,
      'local-admin',
    );
  }

  @Get('integrations/:category/:providerKey/revisions')
  @RequireAdminRole('AUDITOR')
  async listIntegrationRevisions(
    @Param('category') categoryRaw: string,
    @Param('providerKey') providerKey: string,
    @Query('tenantId') tenantId?: string,
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    const category = categoryRaw.trim().toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    return this.integrationConfigs.listRevisions(
      tenantId,
      category,
      providerKey,
    );
  }

  @Post('integrations/:category/:providerKey/rollback')
  @RequireAdminRole('ADMIN')
  async rollbackIntegrationVersion(
    @Param('category') categoryRaw: string,
    @Param('providerKey') providerKey: string,
    @Body() body: { tenantId?: string; targetVersion?: number },
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    const category = categoryRaw.trim().toUpperCase() as IntegrationCategory;
    if (!INTEGRATION_CATEGORIES.includes(category)) {
      throw new BadRequestException('Categoria de integração inválida.');
    }
    const targetVersion = Number(body?.targetVersion);
    if (!Number.isInteger(targetVersion) || targetVersion < 1) {
      throw new BadRequestException(
        'targetVersion deve ser um número inteiro positivo.',
      );
    }
    return this.integrationConfigs.rollbackToVersion(
      body?.tenantId,
      category,
      providerKey,
      targetVersion,
      'local-admin',
    );
  }

  @Post('integrations/credentials/rotate')
  @RequireAdminRole('SUPER_ADMIN')
  async rotateTenantCredentials(
    @Body() body?: { tenantId?: string },
  ): Promise<unknown> {
    if (!this.integrationConfigs) {
      throw new NotFoundException('Módulo de integrações indisponível.');
    }
    return this.integrationConfigs.rotateTenantCredentials(
      body?.tenantId,
      'local-admin',
    );
  }

  @Get('lgpd/policy')
  @RequireAdminRole('AUDITOR')
  getLgpdPolicy(): unknown {
    if (!this.lgpdGovernance) {
      throw new NotFoundException('Módulo de governança LGPD indisponível.');
    }
    return this.lgpdGovernance.getPolicySummary();
  }

  @Patch('lgpd/retention')
  @RequireAdminRole('ADMIN')
  updateLgpdRetention(
    @Body() body: Partial<LgpdRetentionPolicyConfig>,
  ): unknown {
    if (!this.lgpdGovernance) {
      throw new NotFoundException('Módulo de governança LGPD indisponível.');
    }
    return this.lgpdGovernance.updateRetentionPolicy(body ?? {});
  }

  @Post('lgpd/export')
  @RequireAdminRole('ADMIN')
  exportLgpdSubjectData(
    @Body()
    body: {
      customerId?: string;
      leadId?: string;
      phoneE164?: string;
      email?: string;
    },
  ): Promise<unknown> {
    if (!this.lgpdGovernance) {
      throw new NotFoundException('Módulo de governança LGPD indisponível.');
    }
    return this.lgpdGovernance.exportSubjectData({
      ...(body ?? {}),
      actorId: 'local-admin',
    });
  }

  @Post('lgpd/anonymize')
  @RequireAdminRole('SUPER_ADMIN')
  anonymizeLgpdSubject(
    @Body()
    body: {
      customerId?: string;
      leadId?: string;
      reason: string;
      mode?: 'ANONYMIZE' | 'DELETE_IF_ELIGIBLE';
    },
  ): Promise<unknown> {
    if (!this.lgpdGovernance) {
      throw new NotFoundException('Módulo de governança LGPD indisponível.');
    }
    return this.lgpdGovernance.anonymizeOrDeleteSubject({
      ...(body ?? {}),
      actorId: 'local-admin',
    });
  }

  @Post('lgpd/retention/run')
  @RequireAdminRole('SUPER_ADMIN')
  runLgpdRetentionCleanup(
    @Body() body?: { dryRun?: boolean },
  ): Promise<unknown> {
    if (!this.lgpdGovernance) {
      throw new NotFoundException('Módulo de governança LGPD indisponível.');
    }
    return this.lgpdGovernance.executeRetentionCleanup({
      dryRun: body?.dryRun ?? true,
      actorId: 'local-admin',
    });
  }

  @Get('retention/metrics')
  @RequireAdminRole('VIEWER')
  async getRetentionMetrics(): Promise<unknown> {
    if (!this.studentRetention) {
      throw new NotFoundException(
        'Módulo de pós-venda e retenção indisponível.',
      );
    }
    return this.studentRetention.getRetentionMetrics();
  }

  @Get('retention/check-ins')
  @RequireAdminRole('VIEWER')
  async listRetentionCheckIns(
    @Query('status') status?: CheckInStatus,
    @Query('type') type?: CheckInType,
    @Query('feedbackCategory') feedbackCategory?: CheckInFeedbackCategory,
    @Query('customerId') customerId?: string,
    @Query('orderId') orderId?: string,
    @Query('search') search?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ): Promise<unknown> {
    if (!this.studentRetention) {
      throw new NotFoundException(
        'Módulo de pós-venda e retenção indisponível.',
      );
    }
    return this.studentRetention.listCheckIns({
      status,
      type,
      feedbackCategory,
      customerId,
      orderId,
      search,
      fromDate,
      toDate,
      limit: limitRaw ? Number(limitRaw) : undefined,
      offset: offsetRaw ? Number(offsetRaw) : undefined,
    });
  }

  @Get('retention/check-ins/:id')
  @RequireAdminRole('VIEWER')
  async getRetentionCheckInById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<unknown> {
    if (!this.studentRetention) {
      throw new NotFoundException(
        'Módulo de pós-venda e retenção indisponível.',
      );
    }
    return this.studentRetention.getCheckInById(id);
  }

  @Patch('retention/check-ins/:id')
  @RequireAdminRole('OPERATOR')
  async updateRetentionCheckIn(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body()
    body: {
      status?: CheckInStatus;
      scheduledFor?: string;
      internalNotes?: string;
      takeover?: boolean;
    },
  ): Promise<unknown> {
    if (!this.studentRetention) {
      throw new NotFoundException(
        'Módulo de pós-venda e retenção indisponível.',
      );
    }
    return this.studentRetention.updateCheckIn(id, body, {
      actorType: 'STAFF',
      actorId: 'admin',
    });
  }
}
