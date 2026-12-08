import { ConfigService } from '@nestjs/config';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';
import { WhatsAppOutboxWorker } from './whatsapp-outbox.worker';

describe('WhatsAppOutboxWorker', () => {
  const config = (enabled: boolean, interval?: string) =>
    ({
      get: (key: string) => {
        if (key === 'WHATSAPP_OUTBOX_WORKER_ENABLED') return String(enabled);
        if (key === 'WHATSAPP_OUTBOX_WORKER_INTERVAL_MS') return interval;
        return undefined;
      },
    }) as unknown as ConfigService;

  afterEach(() => jest.useRealTimers());

  it('does not poll unless explicitly enabled', async () => {
    const processBatch = jest.fn();
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(false),
    );
    worker.onModuleInit();
    await expect(worker.runCycle('startup')).resolves.toBe(0);
    expect(processBatch).not.toHaveBeenCalled();
    await worker.onModuleDestroy();
  });

  it('processes the outbox on startup and on the configured interval', async () => {
    jest.useFakeTimers();
    const processBatch = jest.fn().mockResolvedValue({ sent: 2 });
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(true, '15000'),
    );
    worker.onModuleInit();
    await Promise.resolve();
    expect(processBatch).toHaveBeenCalledWith(20);
    await jest.advanceTimersByTimeAsync(15_000);
    expect(processBatch).toHaveBeenCalledTimes(2);
    await worker.onModuleDestroy();
  });

  it('prevents overlapping cycles', async () => {
    let resolveBatch!: (value: { sent: number }) => void;
    const processBatch = jest.fn(
      () =>
        new Promise<{ sent: number }>((resolve) => (resolveBatch = resolve)),
    );
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(true),
    );
    const first = worker.runCycle('startup');
    await expect(worker.runCycle('scheduled')).resolves.toBe(0);
    expect(processBatch).toHaveBeenCalledTimes(1);
    resolveBatch({ sent: 1 });
    await expect(first).resolves.toBe(1);
  });

  it('contains failures and permits the next cycle', async () => {
    const processBatch = jest
      .fn()
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce({ sent: 3 });
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(true),
    );
    await expect(worker.runCycle('startup')).resolves.toBe(0);
    await expect(worker.runCycle('scheduled')).resolves.toBe(3);
  });

  it('clamps invalidly low intervals to five seconds', async () => {
    jest.useFakeTimers();
    const processBatch = jest.fn().mockResolvedValue({ sent: 0 });
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(true, '1'),
    );
    worker.onModuleInit();
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(4_999);
    expect(processBatch).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(processBatch).toHaveBeenCalledTimes(2);
    await worker.onModuleDestroy();
  });

  it('waits for an in-flight batch before completing shutdown', async () => {
    let resolveBatch!: (value: { sent: number }) => void;
    const processBatch = jest.fn(
      () =>
        new Promise<{ sent: number }>((resolve) => (resolveBatch = resolve)),
    );
    const worker = new WhatsAppOutboxWorker(
      { processBatch } as unknown as WhatsAppOutboxService,
      config(true),
    );

    const cycle = worker.runCycle('startup');
    let shutdownComplete = false;
    const shutdown = worker.onModuleDestroy().then(() => {
      shutdownComplete = true;
    });

    await Promise.resolve();
    expect(shutdownComplete).toBe(false);
    await expect(worker.runCycle('scheduled')).resolves.toBe(0);

    resolveBatch({ sent: 1 });
    await expect(cycle).resolves.toBe(1);
    await shutdown;
    expect(shutdownComplete).toBe(true);
  });
});
