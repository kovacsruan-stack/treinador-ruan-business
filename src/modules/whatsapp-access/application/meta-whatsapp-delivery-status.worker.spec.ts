import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';
import { MetaWhatsAppDeliveryStatusWorker } from './meta-whatsapp-delivery-status.worker';

describe('MetaWhatsAppDeliveryStatusWorker', () => {
  let service: jest.Mocked<
    Pick<MetaWhatsAppDeliveryStatusService, 'processPending'>
  >;
  let worker: MetaWhatsAppDeliveryStatusWorker;

  beforeEach(() => {
    jest.useFakeTimers();
    service = { processPending: jest.fn().mockResolvedValue(0) };
    const config = {
      get: (key: string) =>
        key === 'WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED' ? 'true' : undefined,
    };
    worker = new MetaWhatsAppDeliveryStatusWorker(
      service as unknown as MetaWhatsAppDeliveryStatusService,
      config as never,
    );
  });

  afterEach(async () => {
    await worker.onModuleDestroy();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('does not start the external callback worker unless explicitly enabled', async () => {
    const disabledWorker = new MetaWhatsAppDeliveryStatusWorker(
      service as unknown as MetaWhatsAppDeliveryStatusService,
      { get: () => undefined } as never,
    );
    const timer = jest.spyOn(global, 'setInterval');

    disabledWorker.onModuleInit();

    expect(timer).not.toHaveBeenCalled();
    await disabledWorker.onModuleDestroy();
  });

  it('starts callback reconciliation when explicitly enabled', async () => {
    worker.onModuleInit();
    await Promise.resolve();
    expect(service.processPending).toHaveBeenCalledWith(100);
  });

  it('reconciles pending callbacks on startup and every 15 seconds', async () => {
    worker.onModuleInit();
    await Promise.resolve();
    expect(service.processPending).toHaveBeenCalledWith(100);

    await jest.advanceTimersByTimeAsync(15_000);
    expect(service.processPending).toHaveBeenCalledTimes(2);
  });

  it('does not run overlapping reconciliation cycles', async () => {
    let resolvePending!: (value: number) => void;
    service.processPending.mockImplementation(
      () => new Promise<number>((resolve) => (resolvePending = resolve)),
    );

    const first = worker.runCycle('startup');
    await expect(worker.runCycle('scheduled')).resolves.toBe(0);
    expect(service.processPending).toHaveBeenCalledTimes(1);

    resolvePending(1);
    await expect(first).resolves.toBe(1);
  });

  it('contains reconciliation errors and allows the next cycle', async () => {
    service.processPending.mockRejectedValueOnce(
      new Error('database unavailable'),
    );
    await expect(worker.runCycle('startup')).resolves.toBe(0);
    service.processPending.mockResolvedValueOnce(2);
    await expect(worker.runCycle('scheduled')).resolves.toBe(2);
  });

  it('waits for an in-flight reconciliation before completing shutdown', async () => {
    let resolvePending!: (value: number) => void;
    service.processPending.mockImplementation(
      () => new Promise<number>((resolve) => (resolvePending = resolve)),
    );

    const cycle = worker.runCycle('startup');
    let shutdownComplete = false;
    const shutdown = worker.onModuleDestroy().then(() => {
      shutdownComplete = true;
    });

    await Promise.resolve();
    expect(shutdownComplete).toBe(false);
    await expect(worker.runCycle('scheduled')).resolves.toBe(0);

    resolvePending(3);
    await expect(cycle).resolves.toBe(3);
    await shutdown;
    expect(shutdownComplete).toBe(true);
  });

  it('clears the timer during module shutdown', async () => {
    worker.onModuleInit();
    await Promise.resolve();
    await worker.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(service.processPending).toHaveBeenCalledTimes(1);
  });
});
