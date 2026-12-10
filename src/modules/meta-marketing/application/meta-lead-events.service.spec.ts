import { ConfigService } from '@nestjs/config';
import { MetaLeadEventsService } from './meta-lead-events.service';

describe('MetaLeadEventsService', () => {
  const event = {
    id: 'event-row-1',
    customerId: 'customer-1',
    eventName: 'LeadSubmitted',
    eventId: 'event-id-1',
    eventTime: new Date(Date.now() - 60 * 60 * 1000),
    ctwaClid: 'ctwa-click-id',
    leadStage: 'NEW',
    value: null,
    currency: null,
    customer: {
      metaMarketingConsentAt: new Date('2026-11-24T10:00:00.000Z'),
      metaMarketingOptOutAt: null,
    },
  };

  const createService = (
    configOverrides: Record<string, string | undefined> = {},
  ) => {
    const values: Record<string, string | undefined> = {
      META_CAPI_DATASET_ID: '987654321012345',
      META_CONVERSIONS_API_ACCESS_TOKEN: 'system-user-token',
      META_CONVERSIONS_API_VERSION: 'v27.0',
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: '123456789012345',
      ...configOverrides,
    };
    const config = { get: (key: string) => values[key] } as ConfigService;
    const prisma = {
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          metaMarketingConsentAt: event.customer.metaMarketingConsentAt,
          metaMarketingOptOutAt: event.customer.metaMarketingOptOutAt,
        }),
      },
      metaLeadEvent: {
        findMany: jest.fn().mockResolvedValue([event]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue({ attempts: 1 }),
      },
    };
    return {
      service: new MetaLeadEventsService(prisma as never, config),
      prisma,
    };
  };

  afterEach(() => jest.restoreAllMocks());

  it('does not start its external worker unless explicitly enabled', async () => {
    const { service } = createService();
    const timer = jest.spyOn(global, 'setInterval');

    service.onModuleInit();

    expect(timer).not.toHaveBeenCalled();
    await service.onModuleDestroy();
  });

  it('starts the Meta lead worker only when explicitly enabled', async () => {
    const { service } = createService({
      META_LEAD_EVENTS_WORKER_ENABLED: 'true',
      META_CAPI_DATASET_ID: undefined,
    });
    const timer = jest.spyOn(global, 'setInterval');

    service.onModuleInit();

    expect(timer).toHaveBeenCalledTimes(1);
    await service.onModuleDestroy();
  });

  it('does not query or send when the WhatsApp dataset is not configured', async () => {
    const { service, prisma } = createService({
      META_CAPI_DATASET_ID: undefined,
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await expect(service.processPending()).resolves.toBe(0);
    expect(prisma.metaLeadEvent.findMany).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('does not send when the WABA ID is missing', async () => {
    const { service, prisma } = createService({
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: undefined,
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await expect(service.processPending()).resolves.toBe(0);
    expect(prisma.metaLeadEvent.findMany).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends supported WhatsApp business messaging events with WABA ID and CTWA click id', async () => {
    const { service, prisma } = createService();
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(1);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, request] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toContain('/987654321012345/events');
    const payload = JSON.parse(request.body as string) as {
      data: Array<{
        event_name: string;
        event_id: string;
        action_source: string;
        messaging_channel: string;
        user_data: {
          whatsapp_business_account_id: string;
          ctwa_clid: string;
        };
        custom_data?: { lead_stage: string };
      }>;
    };
    expect(payload.data[0]).toMatchObject({
      event_name: 'LeadSubmitted',
      event_id: 'event-id-1',
      action_source: 'business_messaging',
      messaging_channel: 'whatsapp',
      user_data: {
        whatsapp_business_account_id: '123456789012345',
        ctwa_clid: 'ctwa-click-id',
      },
    });
    expect(payload.data[0].user_data).not.toHaveProperty('ph');
    expect(payload.data[0].user_data).not.toHaveProperty('em');
    const sentUpdates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<[{ data: { status?: string } }]>;
    expect(sentUpdates.some(([args]) => args.data.status === 'SENT')).toBe(
      true,
    );
  });

  it('fences Meta event completion with the exact claim timestamp', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(1);

    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id?: string; status?: string; lockedAt?: Date };
          data: { status?: string; lockedAt?: Date | null };
        },
      ]
    >;
    const claim = updates.find(
      ([args]) => args.data.status === 'PROCESSING',
    )?.[0];
    const completion = updates.find(
      ([args]) => args.data.status === 'SENT',
    )?.[0];

    expect(claim?.data.lockedAt).toBeInstanceOf(Date);
    expect(completion?.where.lockedAt).toBe(claim?.data.lockedAt);
    expect(completion?.where).toMatchObject({
      id: event.id,
      status: 'PROCESSING',
    });
  });

  it('preserves QualifiedLead as a supported business messaging event', async () => {
    const { service, prisma } = createService();
    prisma.metaLeadEvent.findMany.mockResolvedValue([
      { ...event, eventName: 'QualifiedLead', leadStage: 'QUALIFIED' },
    ]);
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(1);

    const [, request] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    const payload = JSON.parse(request.body as string) as {
      data: Array<{ event_name: string; custom_data: { lead_stage: string } }>;
    };
    expect(payload.data[0]).toMatchObject({
      event_name: 'QualifiedLead',
      custom_data: { lead_stage: 'QUALIFIED' },
    });
  });

  it('includes amount and currency for a WhatsApp-attributed Purchase', async () => {
    const { service, prisma } = createService();
    prisma.metaLeadEvent.findMany.mockResolvedValue([
      {
        ...event,
        eventName: 'Purchase',
        leadStage: null,
        value: { toNumber: () => 149.9 },
        currency: 'BRL',
      },
    ]);
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(1);

    const [, request] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    const payload = JSON.parse(request.body as string) as {
      data: Array<{
        event_name: string;
        custom_data: { value: number; currency: string };
      }>;
    };
    expect(payload.data[0]).toMatchObject({
      event_name: 'Purchase',
      custom_data: { value: 149.9, currency: 'BRL' },
    });
  });

  it('cancels queued events when the customer has no Meta consent', async () => {
    const { service, prisma } = createService();
    prisma.metaLeadEvent.findMany.mockResolvedValue([
      {
        ...event,
        customer: { ...event.customer, metaMarketingConsentAt: null },
      },
    ]);
    const fetchSpy = jest.spyOn(global, 'fetch');
    await expect(service.processPending()).resolves.toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    const cancelledUpdates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<[{ data: { status?: string } }]>;
    expect(
      cancelledUpdates.some(([args]) => args.data.status === 'CANCELLED'),
    ).toBe(true);
  });

  it('re-checks customer consent after claiming an event', async () => {
    const { service, prisma } = createService();
    prisma.customer.findUnique.mockResolvedValue({
      metaMarketingConsentAt: null,
      metaMarketingOptOutAt: new Date('2026-11-27T12:00:00.000Z'),
    });
    const fetchSpy = jest.spyOn(global, 'fetch');

    await expect(service.processPending()).resolves.toBe(0);

    expect(fetchSpy).not.toHaveBeenCalled();
    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [{ where: { id: string; status: string }; data: { status?: string } }]
    >;
    expect(
      updates.some(
        ([args]) =>
          args.where.id === event.id &&
          args.where.status === 'PROCESSING' &&
          args.data.status === 'CANCELLED',
      ),
    ).toBe(true);
  });

  it('retries when Meta returns HTTP 200 but accepts zero events', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 0 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(0);

    const retryUpdates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [{ data: { status?: string; lastError?: string | null } }]
    >;
    expect(
      retryUpdates.some(
        ([args]) =>
          args.data.status === 'RETRY' &&
          args.data.lastError?.includes('did not confirm receipt'),
      ),
    ).toBe(true);
  });

  it('does not expose upstream response bodies when Meta rejects a lead event', async () => {
    const { service, prisma } = createService();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('access_token=secret sensitive upstream body', {
        status: 503,
      }),
    );

    await expect(service.processPending()).resolves.toBe(0);

    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [{ where: { id: string; status: string }; data: { lastError?: string } }]
    >;
    expect(
      updates.some(
        ([args]) =>
          args.where.id === event.id &&
          args.where.status === 'PROCESSING' &&
          args.data.lastError === 'Meta Graph API HTTP 503.',
      ),
    ).toBe(true);
  });

  it('waits for an active delivery cycle before module shutdown completes', async () => {
    const { service } = createService();
    let releaseFetch!: () => void;
    let notifyFetchStarted!: () => void;
    const fetchGate = new Promise<void>((resolve) => {
      releaseFetch = resolve;
    });
    const fetchStarted = new Promise<void>((resolve) => {
      notifyFetchStarted = resolve;
    });
    jest.spyOn(global, 'fetch').mockImplementation(async () => {
      notifyFetchStarted();
      await fetchGate;
      return new Response(JSON.stringify({ events_received: 1 }), {
        status: 200,
      });
    });

    const processing = service.processPending();
    await fetchStarted;
    let shutdownFinished = false;
    const shutdown = service.onModuleDestroy().then(() => {
      shutdownFinished = true;
    });
    await Promise.resolve();
    expect(shutdownFinished).toBe(false);

    releaseFetch();
    await Promise.all([processing, shutdown]);
    expect(shutdownFinished).toBe(true);
  });

  it('redacts credentials from network errors before persistence and logging', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(
        new Error(
          'Request failed access_token=secret-token Bearer bearer-secret',
        ),
      );

    await expect(service.processPending()).resolves.toBe(0);

    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [{ data: { status?: string; lastError?: string | null } }]
    >;
    const persistedError = updates
      .map(([args]) => args.data.lastError)
      .find((value): value is string => Boolean(value));
    expect(persistedError).toContain('access_token=[REDACTED]');
    expect(persistedError).toContain('Bearer [REDACTED]');
    expect(persistedError).not.toContain('secret-token');
    expect(persistedError).not.toContain('bearer-secret');
  });

  it('schedules retry after temporary Meta API failure', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('temporary error', { status: 503 }));
    await expect(service.processPending()).resolves.toBe(0);
    const retryUpdates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [{ data: { status?: string; lastError?: string | null } }]
    >;
    expect(
      retryUpdates.some(
        ([args]) =>
          args.data.status === 'RETRY' && Boolean(args.data.lastError),
      ),
    ).toBe(true);
  });

  it('persists a UUID leaseToken and enforces fencing token on every state transition', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await expect(service.processPending()).resolves.toBe(1);

    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id?: string; status?: string; leaseToken?: string | null };
          data: { status?: string; leaseToken?: string | null };
        },
      ]
    >;
    const claim = updates.find(
      ([args]) => args.data.status === 'PROCESSING',
    )?.[0];
    const completion = updates.find(
      ([args]) => args.data.status === 'SENT',
    )?.[0];

    expect(claim?.data.leaseToken).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(completion?.where.leaseToken).toBe(claim?.data.leaseToken);
    expect(completion?.data.leaseToken).toBeNull();
  });

  it('prevents two concurrent instances from processing or double-completing the same Meta lead event', async () => {
    const { service: workerA, prisma } = createService();
    const { service: workerB } = createService();
    // Share the same prisma state between workerA and workerB
    (workerB as unknown as { prisma: typeof prisma }).prisma = prisma;

    let claimedByFirst = false;
    prisma.metaLeadEvent.updateMany.mockImplementation(
      (args: { data?: { status?: string } }) => {
        if (args.data?.status === 'PROCESSING') {
          if (claimedByFirst) return Promise.resolve({ count: 0 });
          claimedByFirst = true;
          return Promise.resolve({ count: 1 });
        }
        return Promise.resolve({ count: 1 });
      },
    );

    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    const [sentA, sentB] = await Promise.all([
      workerA.processPending(),
      workerB.processPending(),
    ]);

    expect(sentA + sentB).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('cancels events outside the seven-day attribution window', async () => {
    const expiredEvent = {
      ...event,
      eventTime: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    };
    const { service, prisma } = createService();
    prisma.metaLeadEvent.findMany.mockResolvedValue([expiredEvent]);
    const fetchSpy = jest.spyOn(global, 'fetch');

    await expect(service.processPending()).resolves.toBe(0);

    expect(fetchSpy).not.toHaveBeenCalled();
    const updates = prisma.metaLeadEvent.updateMany.mock
      .calls as unknown as Array<
      [
        {
          where: { id?: string };
          data: { status?: string; lastError?: string | null };
        },
      ]
    >;
    expect(
      updates.some(
        ([args]) =>
          args.where.id === expiredEvent.id &&
          args.data.status === 'CANCELLED' &&
          args.data.lastError ===
            'Evento expirado: ultrapassou a janela de atribuição de 7 dias.',
      ),
    ).toBe(true);
  });
});
