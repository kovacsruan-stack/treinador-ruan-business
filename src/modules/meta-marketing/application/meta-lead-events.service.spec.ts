import { ConfigService } from '@nestjs/config';
import { MetaLeadEventsService } from './meta-lead-events.service';

describe('MetaLeadEventsService', () => {
  const event = {
    id: 'event-row-1',
    eventName: 'LeadSubmitted',
    eventId: 'event-id-1',
    eventTime: new Date('2026-11-24T12:00:00.000Z'),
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
    const sentUpdates = prisma.metaLeadEvent.update.mock
      .calls as unknown as Array<[{ data: { status?: string } }]>;
    expect(sentUpdates.some(([args]) => args.data.status === 'SENT')).toBe(
      true,
    );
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
    const cancelledUpdates = prisma.metaLeadEvent.update.mock
      .calls as unknown as Array<[{ data: { status?: string } }]>;
    expect(
      cancelledUpdates.some(([args]) => args.data.status === 'CANCELLED'),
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

    const retryUpdates = prisma.metaLeadEvent.update.mock
      .calls as unknown as Array<
      [{ data: { status?: string; lastError?: string | null } }]
    >;
    expect(
      retryUpdates.some(
        ([args]) =>
          args.data.status === 'RETRY' &&
          args.data.lastError?.includes('zero events'),
      ),
    ).toBe(true);
  });

  it('schedules retry after temporary Meta API failure', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('temporary error', { status: 503 }));
    await expect(service.processPending()).resolves.toBe(0);
    const retryUpdates = prisma.metaLeadEvent.update.mock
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
});
