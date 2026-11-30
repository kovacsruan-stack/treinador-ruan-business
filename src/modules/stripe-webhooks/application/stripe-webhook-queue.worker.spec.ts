import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { StripeWebhookQueueWorker } from './stripe-webhook-queue.worker';

describe('StripeWebhookQueueWorker', () => {
  afterEach(() => jest.useRealTimers());

  const config = (enabled: boolean) =>
    ({
      get: (key: string) =>
        key === 'STRIPE_WEBHOOK_WORKER_ENABLED' ? String(enabled) : undefined,
    }) as unknown as ConfigService;

  it('does not poll when the explicit worker feature flag is disabled', async () => {
    const queryRaw = jest.fn();
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const service = {} as StripeWebhookService;
    const worker = new StripeWebhookQueueWorker(prisma, service, config(false));
    await worker.processBatch();
    worker.onModuleInit();
    expect(queryRaw).not.toHaveBeenCalled();
    await worker.onModuleDestroy();
  });

  it('waits for the active claim operation before completing shutdown', async () => {
    let resolveClaim!: (rows: never[]) => void;
    const queryRaw = jest.fn(
      () => new Promise<never[]>((resolve) => (resolveClaim = resolve)),
    );
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const worker = new StripeWebhookQueueWorker(
      prisma,
      {} as StripeWebhookService,
      config(true),
    );

    const batch = worker.processBatch();
    let shutdownComplete = false;
    const shutdown = worker.onModuleDestroy().then(() => {
      shutdownComplete = true;
    });

    await Promise.resolve();
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(shutdownComplete).toBe(false);

    resolveClaim([]);
    await batch;
    await shutdown;
    expect(shutdownComplete).toBe(true);
    await worker.processBatch();
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('retries a known transient serialization conflict with a lease-fenced update', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const processQueuedEvent = jest
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('serialization conflict'), { code: 'P2034' }),
      );
    const service = { processQueuedEvent } as unknown as StripeWebhookService;
    const worker = new StripeWebhookQueueWorker(prisma, service, config(false));
    await worker['processClaim']({
      id: 'event-1',
      payload: {
        event: { id: 'evt_1', type: 'customer.created', data: { object: {} } },
      },
      attempts: 1,
      lease_token: 'lease-1',
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-1', leaseToken: 'lease-1', status: 'PROCESSING' },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          status: 'RETRY',
          leaseToken: null,
          lockedAt: null,
        }),
      }),
    );
  });

  it('moves an event to dead-letter after the sixth failed attempt', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const processQueuedEvent = jest
      .fn()
      .mockRejectedValue(new Error('permanent failure'));
    const service = { processQueuedEvent } as unknown as StripeWebhookService;
    const worker = new StripeWebhookQueueWorker(prisma, service, config(false));
    await worker['processClaim']({
      id: 'event-2',
      payload: { event: {} },
      attempts: 6,
      lease_token: 'lease-2',
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-2', leaseToken: 'lease-2', status: 'PROCESSING' },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ status: 'DEAD' }),
      }),
    );
  });

  it('does not retry validation or integrity errors', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const processQueuedEvent = jest
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('unique constraint'), { code: 'P2002' }),
      );
    const worker = new StripeWebhookQueueWorker(
      prisma,
      { processQueuedEvent } as unknown as StripeWebhookService,
      config(false),
    );

    await worker['processClaim']({
      id: 'event-integrity',
      payload: {
        event: {
          id: 'evt_integrity',
          type: 'checkout.session.completed',
          data: { object: {} },
        },
      },
      attempts: 1,
      lease_token: 'lease-integrity',
    });

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'event-integrity',
          leaseToken: 'lease-integrity',
          status: 'PROCESSING',
        },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ status: 'DEAD' }),
      }),
    );
  });

  it('redacts bearer and token query values from persisted errors', () => {
    const worker = new StripeWebhookQueueWorker(
      {} as PrismaService,
      {} as StripeWebhookService,
      config(false),
    );
    const sanitized = worker['safeError'](
      new Error(
        'Bearer abc.def access_token=secret refresh_token=refresh client_secret=private',
      ),
    );

    expect(sanitized).not.toContain('abc.def');
    expect(sanitized).not.toContain('access_token=secret');
    expect(sanitized).not.toContain('refresh_token=refresh');
    expect(sanitized).not.toContain('client_secret=private');
    expect(sanitized).toContain('Bearer [REDACTED]');
    expect(sanitized).toContain('access_token=[REDACTED]');
  });

  it('renews the processing lease while a Stripe event is still being handled', async () => {
    jest.useFakeTimers();
    let finishProcessing!: () => void;
    const processing = new Promise<void>((resolve) => {
      finishProcessing = resolve;
    });
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const service = {
      processQueuedEvent: jest.fn(() => processing),
    } as unknown as StripeWebhookService;
    const worker = new StripeWebhookQueueWorker(prisma, service, config(false));

    const claim = worker['processClaim']({
      id: 'event-heartbeat',
      payload: {
        event: {
          id: 'evt_heartbeat',
          type: 'customer.created',
          data: { object: {} },
        },
      },
      attempts: 1,
      lease_token: 'lease-heartbeat',
    });

    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(updateMany).toHaveBeenCalledTimes(1);
    const heartbeatCalls = updateMany.mock.calls as unknown as Array<
      [
        {
          where: { id: string; leaseToken: string; status: string };
          data: { lockedAt: Date };
        },
      ]
    >;
    expect(heartbeatCalls[0]?.[0].where).toEqual({
      id: 'event-heartbeat',
      leaseToken: 'lease-heartbeat',
      status: 'PROCESSING',
    });
    expect(heartbeatCalls[0]?.[0].data.lockedAt).toBeInstanceOf(Date);

    finishProcessing();
    await claim;
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it('does not run processing for an invalid persisted event payload', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const processQueuedEvent = jest.fn();
    const service = { processQueuedEvent } as unknown as StripeWebhookService;
    const worker = new StripeWebhookQueueWorker(prisma, service, config(false));
    await worker['processClaim']({
      id: 'event-3',
      payload: { unexpected: true },
      attempts: 1,
      lease_token: 'lease-3',
    });
    expect(processQueuedEvent).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ status: 'DEAD' }),
      }),
    );
  });
});
