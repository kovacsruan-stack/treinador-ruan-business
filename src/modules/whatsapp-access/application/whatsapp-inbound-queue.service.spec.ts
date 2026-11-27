import { WhatsAppInboundQueueService } from './whatsapp-inbound-queue.service';

describe('WhatsAppInboundQueueService', () => {
  const createService = () => {
    const prisma = {
      whatsAppConversationMessage: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      whatsAppInboundJob: {
        upsert: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        update: jest.fn(),
        createMany: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      auditLog: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'alert-event' }),
      },
      $transaction: jest.fn(
        async (callback: (tx: unknown) => Promise<unknown>) =>
          callback({ $queryRaw: jest.fn().mockResolvedValue([]) }),
      ),
    };
    const ai = { answerInbound: jest.fn().mockResolvedValue({ queued: true }) };
    return {
      service: new WhatsAppInboundQueueService(prisma as never, ai as never),
      prisma,
      ai,
    };
  };

  it('does not queue health or injury messages', async () => {
    const { service, prisma } = createService();
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValue({
      id: 'message-1',
      intent: 'HEALTH_OR_INJURY',
    });
    await service.enqueueInbound('conversation-1', 'wamid-1');
    expect(prisma.whatsAppInboundJob.upsert).not.toHaveBeenCalled();
  });

  it('creates an idempotent job for a persisted inbound message', async () => {
    const { service, prisma } = createService();
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValue({
      id: 'message-1',
      intent: 'GENERAL',
    });
    await service.enqueueInbound('conversation-1', 'wamid-1');
    expect(prisma.whatsAppInboundJob.upsert).toHaveBeenCalledWith({
      where: { messageId: 'message-1' },
      create: { messageId: 'message-1', conversationId: 'conversation-1' },
      update: {},
    });
  });

  it('limits reconciliation to the recent webhook crash window', async () => {
    const { service, prisma } = createService();
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    await service.processPending(1);
    const calls = prisma.whatsAppConversationMessage.findMany.mock
      .calls as unknown as Array<[{ where: { createdAt: { gte: Date } } }]>;
    const query = calls[0]?.[0];
    if (!query) throw new Error('Expected reconciliation query');
    expect(query.where.createdAt.gte).toBeInstanceOf(Date);
    expect(
      Date.now() - query.where.createdAt.gte.getTime(),
    ).toBeLessThanOrEqual(10 * 60 * 1000 + 100);
    expect(query.where.createdAt.gte.getTime()).toBeGreaterThan(
      Date.now() - 10 * 60 * 1000 - 100,
    );
  });

  it('opens deduplicated critical alerts for dead jobs and resolves them after recovery', async () => {
    const { service, prisma } = createService();
    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([
      { status: 'DEAD', _count: { _all: 2 } },
      { status: 'PENDING', _count: { _all: 0 } },
    ]);
    await service.evaluateQueueHealth(new Date('2026-11-25T12:00:00.000Z'));
    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    const firstAlertCalls = prisma.auditLog.create.mock
      .calls as unknown as Array<
      [{ data: { action: string; entityId: string } }]
    >;
    const firstAlert = firstAlertCalls[0]?.[0];
    if (!firstAlert) throw new Error('Expected alert-open event');
    expect(firstAlert.data).toMatchObject({
      action: 'WHATSAPP_QUEUE_ALERT_OPENED',
      entityId: 'queue.dead_jobs',
    });

    prisma.auditLog.findFirst.mockImplementation(
      (args: { where: { entityId: string } }) =>
        Promise.resolve(
          args.where.entityId === 'queue.dead_jobs'
            ? { action: 'WHATSAPP_QUEUE_ALERT_OPENED' }
            : null,
        ),
    );
    prisma.auditLog.create.mockClear();
    await service.evaluateQueueHealth(new Date('2026-11-25T12:01:00.000Z'));
    expect(prisma.auditLog.create).not.toHaveBeenCalled();

    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([]);
    prisma.auditLog.create.mockClear();
    await service.evaluateQueueHealth(new Date('2026-11-25T12:02:00.000Z'));
    const resolutionCalls = prisma.auditLog.create.mock
      .calls as unknown as Array<
      [{ data: { action: string; entityId: string } }]
    >;
    const resolution = resolutionCalls[0]?.[0];
    if (!resolution) throw new Error('Expected alert-resolution event');
    expect(resolution.data).toMatchObject({
      action: 'WHATSAPP_QUEUE_ALERT_RESOLVED',
      entityId: 'queue.dead_jobs',
    });
  });

  it('opens backlog and latency alerts at their configured thresholds', async () => {
    const { service, prisma } = createService();
    const now = new Date('2026-11-25T12:10:00.000Z');
    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([
      { status: 'PENDING', _count: { _all: 20 } },
    ]);
    prisma.whatsAppInboundJob.findFirst
      .mockResolvedValueOnce({
        createdAt: new Date(now.getTime() - 6 * 60 * 1000),
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await service.evaluateQueueHealth(now);
    const opened = (
      prisma.auditLog.create.mock.calls as unknown as Array<
        [{ data: { entityId: string } }]
      >
    ).map((call) => call[0].data.entityId);
    expect(opened).toContain('queue.pending_backlog');
    expect(opened).toContain('queue.pending_latency');
  });

  it('ignores pending retries whose next attempt is still in the future when measuring latency', async () => {
    const { service, prisma } = createService();
    const now = new Date('2026-11-25T12:10:00.000Z');
    prisma.whatsAppInboundJob.groupBy.mockResolvedValue([
      { status: 'PENDING', _count: { _all: 1 } },
    ]);
    prisma.whatsAppInboundJob.findFirst.mockResolvedValue(null);

    await service.evaluateQueueHealth(now);

    const calls = prisma.whatsAppInboundJob.findFirst.mock
      .calls as unknown as Array<[{ where: Record<string, unknown> }]>;
    expect(calls[0]?.[0].where).toEqual({
      status: 'PENDING',
      nextAttemptAt: { lte: now },
    });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('marks a claimed message completed after AI processing', async () => {
    const { service, prisma, ai } = createService();
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: 'job-1',
              messageId: 'message-1',
              conversationId: 'conversation-1',
              attempts: 1,
            },
          ]),
        }),
    );
    await expect(service.processPending(1)).resolves.toBe(1);
    expect(ai.answerInbound).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      inboundMessageId: 'message-1',
    });
    expect(prisma.whatsAppInboundJob.update).toHaveBeenCalledTimes(1);
  });

  it('schedules retry and stops the FIFO batch after a transient AI failure', async () => {
    const { service, prisma, ai } = createService();
    ai.answerInbound.mockRejectedValue(new Error('temporary provider failure'));
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: 'job-1',
              messageId: 'message-1',
              conversationId: 'conversation-1',
              attempts: 1,
            },
          ]),
        }),
    );
    await expect(service.processPending(5)).resolves.toBe(0);
    expect(prisma.whatsAppInboundJob.update).toHaveBeenCalledTimes(1);
  });
});
