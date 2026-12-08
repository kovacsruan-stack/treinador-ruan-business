import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { AdminController } from './admin.controller';
import { ConversationOrchestratorService } from '../whatsapp-access/application/conversation-orchestrator.service';

interface AuditLogCreateArgs {
  data: {
    actorId: string;
    action: string;
    [key: string]: unknown;
  };
}

describe('AdminController CRM', () => {
  const prisma = {
    auditLog: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    webhookEvent: { groupBy: jest.fn(), findFirst: jest.fn() },
    order: { findMany: jest.fn(), groupBy: jest.fn(), count: jest.fn() },
    whatsAppConversation: {
      groupBy: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    whatsAppConversationMessage: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    aiUsageRecord: { aggregate: jest.fn() },
    whatsAppInboundJob: {
      groupBy: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    lead: {
      count: jest.fn(),
      groupBy: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const leadFollowUps = {
    list: jest.fn(),
    schedule: jest.fn(),
    update: jest.fn(),
    cancelPendingForLead: jest.fn(),
  };
  const controller = new AdminController(
    prisma as unknown as PrismaService,
    { getProviderReadiness: jest.fn() } as never,
    {
      takeOver: jest.fn(),
      resumeAutomation: jest.fn(),
    } as unknown as ConversationOrchestratorService,
    { enqueue: jest.fn() } as never,
    leadFollowUps as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.auditLog.findMany.mockResolvedValue([]);
    prisma.auditLog.count.mockResolvedValue(0);
    prisma.order.findMany.mockResolvedValue([]);
    prisma.order.groupBy.mockResolvedValue([]);
    prisma.order.count.mockResolvedValue(0);
    prisma.webhookEvent.groupBy.mockResolvedValue([]);
    prisma.webhookEvent.findFirst.mockResolvedValue(null);
    prisma.auditLog.findFirst.mockResolvedValue(null);
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-event' });
    prisma.lead.count.mockResolvedValue(3);
    prisma.lead.groupBy.mockResolvedValue([]);
    prisma.lead.findMany.mockResolvedValue([]);
    prisma.whatsAppConversation.groupBy.mockResolvedValue([]);
    prisma.whatsAppConversation.count.mockResolvedValue(0);
    prisma.whatsAppConversation.findMany.mockResolvedValue([]);
    prisma.whatsAppConversation.findUnique.mockResolvedValue({
      id: 'conversation-1',
      customer: { whatsappMarketingOptOutAt: null },
    });
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    prisma.whatsAppConversationMessage.count.mockResolvedValue(0);
    prisma.aiUsageRecord.aggregate.mockResolvedValue({
      _count: { _all: 0 },
      _sum: {
        inputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: null,
      },
    });
    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([]);
    prisma.whatsAppInboundJob.findFirst.mockResolvedValue(null);
    prisma.whatsAppInboundJob.count.mockResolvedValue(0);
    prisma.whatsAppInboundJob.findMany.mockResolvedValue([]);
  });

  it('returns a bounded local-only Stripe reconciliation without exposing PII or webhook payloads', async () => {
    prisma.order.findMany
      .mockResolvedValueOnce([
        {
          id: 'order-stale',
          providerOrderId: 'pending_order-stale',
          createdAt: new Date('2026-11-20T10:00:00.000Z'),
          total: '100.00',
          currency: 'BRL',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'order-paid',
          paidAt: new Date('2026-11-24T10:00:00.000Z'),
          total: '150.00',
          currency: 'BRL',
        },
      ]);
    prisma.order.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    prisma.auditLog.count.mockResolvedValue(0);
    prisma.auditLog.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = (await controller.getStripeReconciliation()) as {
      mode: string;
      provider: string;
      externalStripeQueried: boolean;
      stalePending: { sample: Array<{ id: string; severity: string }> };
      paidWithoutAudit: { sample: Array<{ id: string; severity: string }> };
      sessionMismatches: { total: number };
    };
    expect(result).toMatchObject({
      mode: 'LOCAL_READ_ONLY',
      provider: 'stripe',
      externalStripeQueried: false,
    });
    expect(result.stalePending.sample[0]).toMatchObject({
      id: 'order-stale',
      severity: 'REVIEW',
    });
    expect(result.paidWithoutAudit.sample[0]).toMatchObject({
      id: 'order-paid',
      severity: 'REVIEW',
    });
    expect(result.sessionMismatches.total).toBe(0);
    expect(JSON.stringify(result)).not.toContain('email');
    expect(JSON.stringify(result)).not.toContain('payload');
    expect(prisma.order.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.auditLog.findMany).toHaveBeenCalledTimes(2);
  });

  it('returns bounded Stripe queue health without exposing event payloads or customer data', async () => {
    prisma.webhookEvent.groupBy.mockResolvedValue([
      { status: 'PENDING', _count: { _all: 2 } },
      { status: 'PROCESSING', _count: { _all: 1 } },
      { status: 'DEAD', _count: { _all: 3 } },
    ]);
    prisma.webhookEvent.findFirst
      .mockResolvedValueOnce({
        createdAt: new Date('2026-11-25T10:00:00.000Z'),
      })
      .mockResolvedValueOnce({ lockedAt: new Date('2026-11-25T10:01:00.000Z') })
      .mockResolvedValueOnce({
        eventType: 'charge.refunded',
        createdAt: new Date('2026-11-25T10:02:00.000Z'),
      });

    await expect(
      controller.getStripeWebhookQueueHealth(),
    ).resolves.toMatchObject({
      provider: 'stripe',
      counts: { PENDING: 2, PROCESSING: 1, RETRY: 0, COMPLETED: 0, DEAD: 3 },
      pendingTotal: 2,
      oldestPendingAt: new Date('2026-11-25T10:00:00.000Z'),
      oldestProcessingAt: new Date('2026-11-25T10:01:00.000Z'),
      latestDeadLetter: {
        eventType: 'charge.refunded',
        createdAt: new Date('2026-11-25T10:02:00.000Z'),
      },
    });
    expect(prisma.webhookEvent.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['status'],
        where: { provider: 'stripe' },
      }),
    );
    expect(prisma.webhookEvent.findFirst).toHaveBeenCalledTimes(3);
  });

  it('lists audit events with a bounded cursor and excludes metadata payloads', async () => {
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111111',
        actorType: 'STAFF',
        actorId: 'local-admin',
        action: 'LEAD_STATUS_UPDATED',
        entityType: 'Lead',
        entityId: 'lead-1',
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
      },
    ]);
    await expect(
      controller.listEvents('LEAD_STATUS_UPDATED', 'Lead'),
    ).resolves.toEqual({
      items: [
        expect.objectContaining({
          action: 'LEAD_STATUS_UPDATED',
          entityType: 'Lead',
        }),
      ],
      nextCursor: null,
      hasMore: false,
    });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { action: 'LEAD_STATUS_UPDATED', entityType: 'Lead' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 51,
        select: {
          id: true,
          actorType: true,
          actorId: true,
          action: true,
          entityType: true,
          entityId: true,
          createdAt: true,
        },
      }),
    );
  });

  it('rejects invalid event log pagination and filters', async () => {
    await expect(
      controller.listEvents(undefined, undefined, undefined, '500'),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.listEvents('  ')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      controller.listEvents(undefined, undefined, 'not-a-uuid'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.auditLog.findMany).not.toHaveBeenCalled();
  });

  it('returns bounded summary data', async () => {
    await expect(controller.getSummary()).resolves.toMatchObject({
      total: 3,
      byStatus: [],
      recent: [],
    });
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 8 }),
    );
  });

  it('returns a bounded weekly business report without customer PII', async () => {
    prisma.lead.groupBy.mockResolvedValue([
      { status: 'NEW', _count: { _all: 2 } },
      { status: 'QUALIFIED', _count: { _all: 1 } },
    ]);
    prisma.order.groupBy.mockResolvedValue([
      {
        currency: 'BRL',
        _sum: { total: '55.80' },
        _count: { _all: 2 },
      },
    ]);
    prisma.order.count.mockResolvedValue(3);
    prisma.auditLog.count.mockResolvedValueOnce(4).mockResolvedValueOnce(2);
    prisma.whatsAppConversationMessage.count
      .mockResolvedValueOnce(9)
      .mockResolvedValueOnce(7);
    prisma.aiUsageRecord.aggregate.mockResolvedValue({
      _count: { _all: 10 },
      _sum: {
        inputTokens: 1000,
        cachedInputTokens: 100,
        outputTokens: 200,
        estimatedCostUsd: '0.25',
      },
    });

    const result = (await controller.getWeeklyReport()) as {
      mode: string;
      period: { days: number; from: Date; to: Date };
      acquisition: { totalLeads: number; byStatus: Record<string, number> };
      sales: {
        paidOrdersCount: number;
        revenueByCurrency: Record<string, string>;
        pendingOrdersCount: number;
        expiredCheckouts: number;
        recoveryTasksScheduled: number;
      };
      whatsapp: { inboundMessages: number; outboundMessages: number };
      ai: {
        requests: number;
        inputTokens: number;
        cachedInputTokens: number;
        outputTokens: number;
        estimatedCostUsd: string;
      };
    };

    expect(result).toMatchObject({
      mode: 'LOCAL_READ_ONLY',
      period: { days: 7 },
      acquisition: {
        totalLeads: 3,
        byStatus: { NEW: 2, QUALIFIED: 1 },
      },
      sales: {
        paidOrdersCount: 2,
        revenueByCurrency: { BRL: '55.80' },
        pendingOrdersCount: 3,
        expiredCheckouts: 4,
        recoveryTasksScheduled: 2,
      },
      whatsapp: { inboundMessages: 9, outboundMessages: 7 },
      ai: {
        requests: 10,
        inputTokens: 1000,
        cachedInputTokens: 100,
        outputTokens: 200,
        estimatedCostUsd: '0.25',
      },
    });

    expect(prisma.lead.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['status'],
        // Jest asymmetric matcher typings expose any for nested query values.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: { createdAt: { gte: expect.any(Date) } },
      }),
    );
    expect(prisma.order.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['currency'],
        where: {
          status: 'PAID',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          paidAt: { gte: expect.any(Date) },
        },
      }),
    );
    expect(prisma.aiUsageRecord.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: { createdAt: { gte: expect.any(Date) } },
      }),
    );
    expect(JSON.stringify(result)).not.toContain('email');
    expect(JSON.stringify(result)).not.toContain('phone');
  });

  it('rejects invalid weekly report windows before querying the database', async () => {
    await expect(controller.getWeeklyReport('91')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.lead.groupBy).not.toHaveBeenCalled();
    expect(prisma.order.groupBy).not.toHaveBeenCalled();
    expect(prisma.aiUsageRecord.aggregate).not.toHaveBeenCalled();
  });

  it('rejects unsupported CRM status filters', async () => {
    await expect(controller.listLeads('INVALID')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.lead.findMany).not.toHaveBeenCalled();
  });

  it('limits CRM lead retrieval to 100 records', async () => {
    await controller.listLeads();
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('delegates follow-up queue reads and scheduling to the follow-up service', async () => {
    leadFollowUps.list.mockResolvedValue([]);
    leadFollowUps.schedule.mockResolvedValue({ id: 'follow-up-1' });
    leadFollowUps.update.mockResolvedValue({ id: 'follow-up-1' });

    await expect(controller.listLeadFollowUps('PENDING')).resolves.toEqual([]);
    await expect(
      controller.scheduleLeadFollowUp('lead-1', {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).resolves.toEqual({ id: 'follow-up-1' });
    await expect(
      controller.updateLeadFollowUp('follow-up-1', { status: 'COMPLETED' }),
    ).resolves.toEqual({ id: 'follow-up-1' });

    expect(leadFollowUps.list).toHaveBeenCalledWith('PENDING');
    expect(leadFollowUps.schedule).toHaveBeenCalledWith(
      'lead-1',
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      expect.objectContaining({ scheduledAt: expect.any(String) }),
    );
    expect(leadFollowUps.update).toHaveBeenCalledWith('follow-up-1', {
      status: 'COMPLETED',
    });
  });

  it('records a global lead marketing revocation as a new consent event', async () => {
    const tx = {
      lead: {
        findUnique: jest.fn().mockResolvedValue({ id: 'lead-1' }),
      },
      leadConsentEvent: {
        findFirst: jest.fn().mockResolvedValue({
          action: 'GRANTED',
          channel: 'UNSPECIFIED',
        }),
        create: jest.fn().mockResolvedValue({
          id: 'consent-1',
          action: 'REVOKED',
          channel: 'UNSPECIFIED',
          occurredAt: new Date(),
        }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await expect(
      controller.revokeLeadMarketingConsent('lead-1'),
    ).resolves.toMatchObject({
      status: 'REVOKED',
      changed: true,
      event: { action: 'REVOKED', channel: 'UNSPECIFIED' },
    });
    expect(tx.leadConsentEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          leadId: 'lead-1',
          purpose: 'MARKETING_COMMUNICATION',
          channel: 'UNSPECIFIED',
          action: 'REVOKED',
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('cancels pending follow-ups when the CRM marks a lead as converted', async () => {
    const tx = {
      lead: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'lead-1', status: 'QUALIFIED' }),
        update: jest.fn().mockResolvedValue({
          id: 'lead-1',
          status: 'CONVERTED',
          updatedAt: new Date(),
        }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await controller.updateLeadStatus('lead-1', { status: 'CONVERTED' });

    expect(leadFollowUps.cancelPendingForLead).toHaveBeenCalledWith(
      tx,
      'lead-1',
    );
  });

  it('returns qualification funnel metrics without exposing conversation messages', async () => {
    await expect(controller.getAiQualification()).resolves.toEqual({
      stages: [],
      totalConversations: 0,
      qualifiedLeads: 3,
    });
    expect(prisma.whatsAppConversation.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['qualificationStage'],
        where: { qualificationStage: { not: null } },
      }),
    );
  });

  it('updates lead status and writes its audit event in one transaction', async () => {
    const auditCreate = jest.fn((args: AuditLogCreateArgs) =>
      Promise.resolve({ id: 'audit-1', args }),
    );
    const transaction = {
      lead: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'lead-1', status: 'NEW' }),
        update: jest.fn().mockResolvedValue({
          id: 'lead-1',
          status: 'CONTACTED',
          updatedAt: new Date('2026-11-25T12:00:00.000Z'),
        }),
      },
      auditLog: { create: auditCreate },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    await controller.updateLeadStatus('lead-1', { status: 'CONTACTED' });

    expect(transaction.lead.update).toHaveBeenCalled();
    expect(auditCreate).toHaveBeenCalledTimes(1);
    expect(auditCreate.mock.calls[0][0].data).toMatchObject({
      actorId: 'local-admin',
      action: 'LEAD_STATUS_UPDATED',
    });
  });

  it('returns queue counters without exposing message content or recipient data', async () => {
    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([
      { status: 'PENDING', _count: { _all: 2 } },
      { status: 'DEAD', _count: { _all: 1 } },
    ]);
    await expect(controller.getWhatsAppQueueSummary()).resolves.toMatchObject({
      counts: { PENDING: 2, PROCESSING: 0, COMPLETED: 0, DEAD: 1 },
      deadLetterCount: 0,
    });
  });

  it('returns only the latest active queue alert event for each alert key', async () => {
    prisma.auditLog.findMany.mockResolvedValue([
      {
        action: 'WHATSAPP_QUEUE_ALERT_OPENED',
        entityId: 'queue.dead_jobs',
        metadata: { severity: 'CRITICAL' },
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
      },
      {
        action: 'WHATSAPP_QUEUE_ALERT_RESOLVED',
        entityId: 'queue.pending_backlog',
        metadata: {},
        createdAt: new Date('2026-11-25T12:01:00.000Z'),
      },
      {
        action: 'WHATSAPP_QUEUE_ALERT_OPENED',
        entityId: 'queue.pending_backlog',
        metadata: { severity: 'WARNING' },
        createdAt: new Date('2026-11-25T11:59:00.000Z'),
      },
    ]);
    await expect(controller.listWhatsAppQueueAlerts()).resolves.toEqual([
      expect.objectContaining({ key: 'queue.dead_jobs', acknowledged: false }),
    ]);
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('acknowledges an active queue alert and records the local operator', async () => {
    prisma.auditLog.findFirst.mockResolvedValue({
      action: 'WHATSAPP_QUEUE_ALERT_OPENED',
      metadata: { severity: 'CRITICAL' },
    });
    await expect(
      controller.acknowledgeWhatsAppQueueAlert('queue.dead_jobs'),
    ).resolves.toEqual({ key: 'queue.dead_jobs', acknowledged: true });
    const calls = prisma.auditLog.create.mock.calls as unknown as Array<
      [
        {
          data: {
            actorId: string;
            action: string;
            entityType: string;
            entityId: string;
          };
        },
      ]
    >;
    expect(calls[0]?.[0].data).toEqual(
      expect.objectContaining({
        actorId: 'local-admin',
        action: 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED',
        entityType: 'WHATSAPP_QUEUE_ALERT',
        entityId: 'queue.dead_jobs',
      }),
    );
  });

  it('does not duplicate an acknowledgement and rejects unknown or resolved alerts', async () => {
    prisma.auditLog.findFirst.mockResolvedValue({
      action: 'WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED',
      metadata: {},
    });
    await expect(
      controller.acknowledgeWhatsAppQueueAlert('queue.dead_jobs'),
    ).resolves.toMatchObject({ alreadyAcknowledged: true });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
    await expect(
      controller.acknowledgeWhatsAppQueueAlert('queue.unknown'),
    ).rejects.toBeInstanceOf(BadRequestException);
    prisma.auditLog.findFirst.mockResolvedValue({
      action: 'WHATSAPP_QUEUE_ALERT_RESOLVED',
      metadata: {},
    });
    await expect(
      controller.acknowledgeWhatsAppQueueAlert('queue.dead_jobs'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects invalid queue status filters', async () => {
    await expect(
      controller.listWhatsAppQueueJobs('INVALID'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.whatsAppInboundJob.findMany).not.toHaveBeenCalled();
  });

  it('limits queue job listing and selects no message body or phone number', async () => {
    await controller.listWhatsAppQueueJobs('DEAD');
    const calls = prisma.whatsAppInboundJob.findMany.mock
      .calls as unknown as Array<
      [
        {
          where: { status: string };
          take: number;
          select: { message: { select: { occurredAt: boolean } } };
        },
      ]
    >;
    const args = calls[0]?.[0];
    expect(args?.where).toEqual({ status: 'DEAD' });
    expect(args?.take).toBe(100);
    expect(args?.select.message.select.occurredAt).toBe(true);
  });

  it('redacts secrets and phone numbers from queue error details', async () => {
    prisma.whatsAppInboundJob.findMany.mockResolvedValue([
      {
        id: 'job-safe',
        conversationId: 'conversation-1',
        status: 'DEAD',
        attempts: 6,
        nextAttemptAt: new Date(),
        lockedAt: null,
        lastError:
          'Bearer abc123 api_key=sk-secret caller ruan@example.com +55 31 99999-1234\nInjected log line',
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        message: { occurredAt: new Date() },
      },
    ]);
    const result = (await controller.listWhatsAppQueueJobs('DEAD')) as Array<{
      lastError: string;
    }>;
    expect(result[0]?.lastError).not.toContain('abc123');
    expect(result[0]?.lastError).not.toContain('sk-secret');
    expect(result[0]?.lastError).not.toContain('99999-1234');
    expect(result[0]?.lastError).not.toContain('ruan@example.com');
    expect(result[0]?.lastError).not.toContain('\n');
    expect(result[0]?.lastError).toContain('[redacted email]');
    expect(result[0]?.lastError).toContain('[redacted phone]');
  });

  it('replays only DEAD jobs and writes audit atomically', async () => {
    const auditCreate = jest.fn().mockResolvedValue({ id: 'audit-2' });
    const transaction = {
      whatsAppInboundJob: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: 'DEAD',
          attempts: 6,
          conversationId: 'conversation-1',
          message: { occurredAt: new Date('2026-11-25T10:00:00.000Z') },
        }),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: auditCreate },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    await expect(controller.replayDeadWhatsAppJob('job-1')).resolves.toEqual({
      id: 'job-1',
      status: 'PENDING',
      replayed: true,
    });
    const updateCalls = transaction.whatsAppInboundJob.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id: string; status: string };
          data: { status: string; attempts: number; lastError: string | null };
        },
      ]
    >;
    const updateCall = updateCalls[0]?.[0];
    if (!updateCall) throw new Error('Expected conditional job update');
    expect(updateCall.where).toEqual({ id: 'job-1', status: 'DEAD' });
    expect(updateCall.data).toMatchObject({
      status: 'PENDING',
      attempts: 0,
      lastError: null,
    });
    const auditCalls = auditCreate.mock.calls as unknown as Array<
      [{ data: { action: string; actorId: string } }]
    >;
    const auditCall = auditCalls[0]?.[0];
    if (!auditCall) throw new Error('Expected audit event');
    expect(auditCall.data).toMatchObject({
      action: 'WHATSAPP_INBOUND_JOB_REPLAYED',
      actorId: 'local-admin',
    });
  });

  it('refuses stale replay when a newer inbound message was already completed', async () => {
    const transaction = {
      whatsAppInboundJob: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-3',
          status: 'DEAD',
          attempts: 6,
          conversationId: 'conversation-1',
          message: { occurredAt: new Date('2026-11-25T10:00:00.000Z') },
        }),
        count: jest.fn().mockResolvedValue(1),
        updateMany: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    await expect(
      controller.replayDeadWhatsAppJob('job-3'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.whatsAppInboundJob.updateMany).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).not.toHaveBeenCalled();
  });

  it('refuses to replay jobs that are not DEAD', async () => {
    const transaction = {
      whatsAppInboundJob: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'job-2', status: 'PENDING', attempts: 1 }),
        updateMany: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    await expect(
      controller.replayDeadWhatsAppJob('job-2'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.whatsAppInboundJob.updateMany).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).not.toHaveBeenCalled();
  });

  it('lists bounded inbox conversations and supports status and phone filters', async () => {
    await controller.listWhatsAppConversations(
      'HUMAN_PENDING',
      '+55 (31) 99999-1234',
    );
    expect(prisma.whatsAppConversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'HUMAN_PENDING',
          customer: { phoneE164: { contains: '5531999991234' } },
        },
        take: 100,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        select: expect.objectContaining({
          humanAssignedTo: true,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          messages: expect.any(Object),
        }),
      }),
    );
  });

  it('rejects unsupported inbox statuses before querying', async () => {
    await expect(
      controller.listWhatsAppConversations('UNKNOWN'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.whatsAppConversation.findMany).not.toHaveBeenCalled();
  });

  it('returns conversation messages in chronological order with a hard limit', async () => {
    await controller.getWhatsAppConversationMessages(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(prisma.whatsAppConversationMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { conversationId: '11111111-1111-4111-8111-111111111111' },
        orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
        take: 500,
      }),
    );
  });

  it('rejects message history for a missing conversation', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValue(null);
    await expect(
      controller.getWhatsAppConversationMessages(
        '11111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.whatsAppConversationMessage.findMany).not.toHaveBeenCalled();
  });

  it('never resumes AI automation after a WhatsApp opt-out', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValue({
      customer: {
        whatsappMarketingOptOutAt: new Date('2026-11-25T10:00:00.000Z'),
      },
    });
    await expect(
      controller.resumeWhatsAppAutomation(
        '11111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses the authenticated local admin identity for takeover and resume', async () => {
    const orchestrator = (
      controller as unknown as {
        conversations: ConversationOrchestratorService;
      }
    ).conversations;
    await expect(
      controller.takeOverWhatsAppConversation(
        '11111111-1111-4111-8111-111111111111',
      ),
    ).resolves.toEqual({ updated: true, automationEnabled: false });
    await expect(
      controller.resumeWhatsAppAutomation(
        '11111111-1111-4111-8111-111111111111',
      ),
    ).resolves.toEqual({ updated: true, automationEnabled: true });
    expect((orchestrator.takeOver as jest.Mock).mock.calls).toContainEqual([
      '11111111-1111-4111-8111-111111111111',
      'local-admin',
    ]);
    expect(
      (orchestrator.resumeAutomation as jest.Mock).mock.calls,
    ).toContainEqual(['11111111-1111-4111-8111-111111111111', 'local-admin']);
  });

  it('queues manual replies only through the human-origin outbox path', async () => {
    const outbox = (
      controller as unknown as { whatsappOutbox: { enqueue: jest.Mock } }
    ).whatsappOutbox;
    outbox.enqueue.mockResolvedValue({ id: 'outbox-1', status: 'PENDING' });
    await expect(
      controller.queueHumanWhatsAppReply(
        '11111111-1111-4111-8111-111111111111',
        {
          message: 'Olá! Posso ajudar?',
          idempotencyKey: '11111111-1111-4111-8111-111111111112',
        },
      ),
    ).resolves.toEqual({ id: 'outbox-1', status: 'PENDING' });
    expect(outbox.enqueue).toHaveBeenCalledWith({
      conversationId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: 'human:11111111-1111-4111-8111-111111111112',
      body: 'Olá! Posso ajudar?',
      origin: 'HUMAN',
    });
  });

  it('rejects unexpected fields in human reply payloads before queuing', async () => {
    const outbox = (
      controller as unknown as { whatsappOutbox: { enqueue: jest.Mock } }
    ).whatsappOutbox;
    await expect(
      controller.queueHumanWhatsAppReply(
        '11111111-1111-4111-8111-111111111111',
        {
          message: 'Olá! Posso ajudar?',
          idempotencyKey: '11111111-1111-4111-8111-111111111112',
          origin: 'AI',
        } as never,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('rejects invalid human reply payloads before queuing', async () => {
    const outbox = (
      controller as unknown as { whatsappOutbox: { enqueue: jest.Mock } }
    ).whatsappOutbox;
    await expect(
      controller.queueHumanWhatsAppReply(
        '11111111-1111-4111-8111-111111111111',
        {
          message: '   ',
          idempotencyKey: 'invalid',
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  describe('Retention endpoints', () => {
    it('throws NotFoundException when student retention service is unavailable', async () => {
      await expect(controller.getRetentionMetrics()).rejects.toThrow(
        'Módulo de pós-venda e retenção indisponível.',
      );
      await expect(controller.listRetentionCheckIns()).rejects.toThrow(
        'Módulo de pós-venda e retenção indisponível.',
      );
      await expect(
        controller.getRetentionCheckInById(
          '11111111-1111-4111-8111-111111111111',
        ),
      ).rejects.toThrow('Módulo de pós-venda e retenção indisponível.');
      await expect(
        controller.updateRetentionCheckIn(
          '11111111-1111-4111-8111-111111111111',
          { status: 'READY' },
        ),
      ).rejects.toThrow('Módulo de pós-venda e retenção indisponível.');
    });

    it('delegates metrics, query, fetch, and updates when student retention is provided', async () => {
      const mockRetentionService = {
        getRetentionMetrics: jest.fn().mockResolvedValue({
          totalCheckIns: 10,
          overallResponseRatePercent: 85,
        }),
        listCheckIns: jest.fn().mockResolvedValue({
          items: [{ id: '11111111-1111-4111-8111-111111111111' }],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        getCheckInById: jest.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          status: 'SCHEDULED',
        }),
        updateCheckIn: jest.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          status: 'READY',
        }),
      };

      const retentionController = new AdminController(
        prisma as unknown as PrismaService,
        { getProviderReadiness: jest.fn() } as never,
        {
          takeOver: jest.fn(),
          resumeAutomation: jest.fn(),
        } as unknown as ConversationOrchestratorService,
        { enqueue: jest.fn() } as never,
        leadFollowUps as never,
        undefined,
        undefined,
        undefined,
        undefined,
        mockRetentionService as never,
      );

      const metrics = await retentionController.getRetentionMetrics();
      expect(metrics).toEqual({
        totalCheckIns: 10,
        overallResponseRatePercent: 85,
      });

      const list = await retentionController.listRetentionCheckIns(
        'SCHEDULED',
        'DAY_7_ONBOARDING',
      );
      expect(list).toEqual({
        items: [{ id: '11111111-1111-4111-8111-111111111111' }],
        total: 1,
        limit: 50,
        offset: 0,
      });
      expect(mockRetentionService.listCheckIns).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'SCHEDULED',
          type: 'DAY_7_ONBOARDING',
        }),
      );

      const single = await retentionController.getRetentionCheckInById(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(single).toEqual({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'SCHEDULED',
      });

      const updated = await retentionController.updateRetentionCheckIn(
        '11111111-1111-4111-8111-111111111111',
        { status: 'READY', internalNotes: 'Liberado' },
      );
      expect(updated).toEqual({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'READY',
      });
      expect(mockRetentionService.updateCheckIn).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        { status: 'READY', internalNotes: 'Liberado' },
        { actorType: 'STAFF', actorId: 'admin' },
      );
    });
  });
});
