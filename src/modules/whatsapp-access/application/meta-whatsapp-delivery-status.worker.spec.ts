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
    worker = new MetaWhatsAppDeliveryStatusWorker(
      service as unknown as MetaWhatsAppDeliveryStatusService,
    );
  });

  afterEach(() => {
    worker.onModuleDestroy();
    jest.useRealTimers();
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

  it('clears the timer during module shutdown', async () => {
    worker.onModuleInit();
    await Promise.resolve();
    worker.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(service.processPending).toHaveBeenCalledTimes(1);
  });
});
