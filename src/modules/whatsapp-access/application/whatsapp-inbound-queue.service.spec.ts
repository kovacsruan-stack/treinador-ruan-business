import { WhatsAppInboundQueueService } from './whatsapp-inbound-queue.service';

describe('WhatsAppInboundQueueService', () => {
  const createService = (workerEnabled = true) => {
    const prisma = {
      whatsAppConversationMessage: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      whatsAppInboundJob: {
        upsert: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
      service: new WhatsAppInboundQueueService(
        prisma as never,
        ai as never,
        {
          get: jest.fn().mockReturnValue(workerEnabled ? 'true' : 'false'),
        } as never,
      ),
      prisma,
      ai,
    };
  };

  it('does not start the inbound worker unless explicitly enabled', async () => {
    const { service } = createService(false);
    const processPending = jest.spyOn(service, 'processPending');
    const evaluateQueueHealth = jest.spyOn(service, 'evaluateQueueHealth');

    service.onModuleInit();

    expect(processPending).not.toHaveBeenCalled();
    expect(evaluateQueueHealth).not.toHaveBeenCalled();
    await expect(service.processPending()).resolves.toBe(0);
    expect(processPending).toHaveBeenCalledTimes(1);
  });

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

  it('redacts credentials and personal identifiers from persisted worker errors', () => {
    const { service } = createService();
    const safe = service['safeError'](
      new Error(
        'Bearer meta-secret sk_test_secret whsec_secret user@example.com +5511999999999',
      ),
    );

    expect(safe).not.toContain('meta-secret');
    expect(safe).not.toContain('sk_test_secret');
    expect(safe).not.toContain('whsec_secret');
    expect(safe).not.toContain('user@example.com');
    expect(safe).not.toContain('+5511999999999');
    expect(safe).toContain('[REDACTED]');
    expect(safe).toContain('[EMAIL]');
    expect(safe).toContain('[PHONE]');
  });

  it('adds bounded jitter to retry delays', async () => {
    const { service, prisma, ai } = createService();
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
    ai.answerInbound.mockRejectedValue(new Error('temporary failure'));
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: 'job-jitter',
              messageId: 'message-jitter',
              conversationId: 'conversation-1',
              attempts: 1,
              lockedAt: new Date('2026-11-27T12:00:00.000Z'),
            },
          ]),
        }),
    );
    const before = Date.now();

    try {
      await service.processPending(1);
    } finally {
      random.mockRestore();
    }

    const updates = prisma.whatsAppInboundJob.updateMany.mock
      .calls as unknown as Array<
      [{ data: { nextAttemptAt?: Date; status?: string } }]
    >;
    const update = updates.find(
      (call) =>
        call[0].data.nextAttemptAt &&
        call[0].data.nextAttemptAt.getTime() > before + 15_000,
    )?.[0];
    if (!update?.data.nextAttemptAt) {
      throw new Error('Expected retry scheduling update');
    }
    expect(update.data.nextAttemptAt.getTime()).toBeGreaterThanOrEqual(
      before + 15_000,
    );
    expect(update.data.nextAttemptAt.getTime()).toBeLessThanOrEqual(
      before + 18_000 + 100,
    );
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
              lockedAt: new Date('2026-11-27T12:00:00.000Z'),
            },
          ]),
        }),
    );
    await expect(service.processPending(1)).resolves.toBe(1);
    expect(ai.answerInbound).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      inboundMessageId: 'message-1',
    });
    const completionCalls = prisma.whatsAppInboundJob.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id: string; status: string; lockedAt: Date };
          data: { status: string };
        },
      ]
    >;
    expect(
      completionCalls.some(
        ([args]) =>
          args.where.id === 'job-1' &&
          args.where.status === 'PROCESSING' &&
          args.where.lockedAt.getTime() ===
            new Date('2026-11-27T12:00:00.000Z').getTime() &&
          args.data.status === 'COMPLETED',
      ),
    ).toBe(true);
  });

  it('does not overwrite a job after losing its processing lease', async () => {
    const { service, prisma, ai } = createService();
    prisma.whatsAppConversationMessage.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: 'job-stale',
              messageId: 'message-stale',
              conversationId: 'conversation-1',
              attempts: 1,
              lockedAt: new Date('2026-11-27T12:00:00.000Z'),
            },
          ]),
        }),
    );
    prisma.whatsAppInboundJob.updateMany.mockImplementation(
      (args: { data?: { status?: string } }) =>
        Promise.resolve({ count: args.data?.status === 'COMPLETED' ? 0 : 1 }),
    );

    await expect(service.processPending(1)).resolves.toBe(0);
    expect(ai.answerInbound).toHaveBeenCalledTimes(1);
    expect(prisma.whatsAppInboundJob.updateMany).toHaveBeenCalledTimes(2);
    // One call recovers already-expired leases; the second attempts fenced
    // completion. A third call would mean the stale worker released the job.
    expect(prisma.whatsAppInboundJob.updateMany).toHaveBeenCalledTimes(2);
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
              lockedAt: new Date('2026-11-27T12:00:00.000Z'),
            },
          ]),
        }),
    );
    await expect(service.processPending(5)).resolves.toBe(0);
    const retryCalls = prisma.whatsAppInboundJob.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id: string; status: string; lockedAt: Date };
          data: { status: string };
        },
      ]
    >;
    expect(
      retryCalls.some(
        ([args]) =>
          args.where.id === 'job-1' &&
          args.where.status === 'PROCESSING' &&
          args.where.lockedAt.getTime() ===
            new Date('2026-11-27T12:00:00.000Z').getTime() &&
          args.data.status === 'PENDING',
      ),
    ).toBe(true);
  });

  it('drains inbound processing and health monitoring before shutdown', async () => {
    jest.useFakeTimers();
    const { service } = createService();
    let resolveProcessing!: (value: number) => void;
    let resolveHealth!: () => void;
    const processing = new Promise<number>((resolve) => {
      resolveProcessing = resolve;
    });
    const health = new Promise<void>((resolve) => {
      resolveHealth = resolve;
    });
    const processPending = jest
      .spyOn(service, 'processPending')
      .mockReturnValue(processing);
    const evaluateQueueHealth = jest
      .spyOn(service, 'evaluateQueueHealth')
      .mockReturnValue(health);

    service.onModuleInit();
    expect(processPending).toHaveBeenCalledTimes(1);
    expect(evaluateQueueHealth).toHaveBeenCalledTimes(1);

    let shutdownComplete = false;
    const shutdown = service.onModuleDestroy().then(() => {
      shutdownComplete = true;
    });

    await Promise.resolve();
    expect(shutdownComplete).toBe(false);

    resolveProcessing(2);
    await Promise.resolve();
    expect(shutdownComplete).toBe(false);

    resolveHealth();
    await shutdown;
    expect(shutdownComplete).toBe(true);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(processPending).toHaveBeenCalledTimes(1);
    expect(evaluateQueueHealth).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
