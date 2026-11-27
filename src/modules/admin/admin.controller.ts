import {
  BadRequestException,
  Body,
  Controller,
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
import { OperationsAlertsService } from '../operations-alerts/application/operations-alerts.service';
import { httpMetricsRegistry } from '../../shared/infrastructure/observability/http-metrics.registry';

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
] as const;
type LeadStatus = (typeof LEAD_STATUSES)[number];

@Controller('admin')
@UseGuards(AdminLocalAccessGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiProviders: AiProviderGateway,
    private readonly conversations: ConversationOrchestratorService,
    private readonly whatsappOutbox: WhatsAppOutboxService,
    private readonly leadFollowUps: LeadFollowUpService,
    @Optional() private readonly operationsAlerts?: OperationsAlertsService,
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

  @Get('crm/leads')
  async listLeads(
    @Query('status') status?: string,
    @Query('queue') queue?: string,
  ): Promise<unknown> {
    if (status && !LEAD_STATUSES.includes(status as LeadStatus)) {
      throw new BadRequestException('Filtro de status invÃ¡lido.');
    }
    const queues: LeadQueue[] = ['HUMAN_REVIEW', 'READY', 'NURTURE'];
    if (queue && !queues.includes(queue as LeadQueue)) {
      throw new BadRequestException('Fila de distribui??o inv?lida.');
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
    return this.prisma.$transaction(
      async (tx) => {
        const lead = await tx.lead.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!lead) throw new BadRequestException('Lead nÃ£o encontrado.');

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
    if (!body || !LEAD_STATUSES.includes(body.status as LeadStatus)) {
      throw new BadRequestException('Status de lead invÃ¡lido.');
    }
    return this.prisma.$transaction(
      async (tx) => {
        const current = await tx.lead.findUnique({
          where: { id },
          select: { id: true, status: true },
        });
        if (!current) throw new BadRequestException('Lead nÃ£o encontrado.');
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
      throw new BadRequestException('Filtro de conversa invÃ¡lido.');
    }
    const normalizedQuery = query?.trim().slice(0, 40);
    const phoneDigits = normalizedQuery?.replace(/\D/g, '');
    return this.prisma.whatsAppConversation.findMany({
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
    if (!exists) throw new BadRequestException('Conversa nÃ£o encontrada.');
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
      typeof body.message !== 'string' ||
      body.message.trim().length < 1 ||
      body.message.trim().length > 4096 ||
      typeof body.idempotencyKey !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        body.idempotencyKey,
      )
    ) {
      throw new BadRequestException(
        'Mensagem ou chave de idempotÃªncia invÃ¡lida.',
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
      throw new BadRequestException('Conversa nÃ£o encontrada.');
    if (conversation.customer.whatsappMarketingOptOutAt) {
      throw new BadRequestException(
        'A automaÃ§Ã£o nÃ£o pode ser retomada: o contato solicitou interrupÃ§Ã£o de mensagens.',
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
      throw new BadRequestException('Identificador de alerta invÃ¡lido.');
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
      throw new BadRequestException('O alerta nÃ£o estÃ¡ ativo.');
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
      throw new BadRequestException('Filtro de fila invÃƒÂ¡lido.');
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
    return this.prisma.$transaction(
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
        if (!current) throw new BadRequestException('Job nÃƒÂ£o encontrado.');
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
            'Este job ficou obsoleto: uma mensagem mais recente jÃ¡ foi processada.',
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
    return value
      .replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [redacted]')
      .replace(
        /(api[_-]?key|token|secret|password)\s*[:=]\s*[^\s,;]+/gi,
        '$1=[redacted]',
      )
      .replace(/\+?\d[\d\s().-]{7,}\d/g, '[redacted phone]')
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
}
