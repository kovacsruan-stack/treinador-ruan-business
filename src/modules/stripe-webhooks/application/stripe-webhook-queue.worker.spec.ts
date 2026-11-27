import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { StripeWebhookQueueWorker } from './stripe-webhook-queue.worker';

describe('StripeWebhookQueueWorker', () => {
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
    worker.onModuleDestroy();
  });

  it('marks an event for retry with a lease-fenced update after transient processing failure', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { webhookEvent: { updateMany } } as unknown as PrismaService;
    const processQueuedEvent = jest
      .fn()
      .mockRejectedValue(new Error('temporary failure'));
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
        data: expect.objectContaining({ status: 'RETRY' }),
      }),
    );
  });
});
