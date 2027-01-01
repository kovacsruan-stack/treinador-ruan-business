import { ConfigService } from '@nestjs/config';
import { MetaConversionsService } from './meta-conversions.service';

describe('MetaConversionsService', () => {
  const order = {
    id: 'order-1',
    status: 'PAID',
    currency: 'BRL',
    total: '149.90',
    paidAt: new Date('2026-11-24T12:00:00.000Z'),
    metaMarketingConsent: true,
    metaFbp: 'fb.1.1764000000.12345',
    metaFbc: null,
    metaClientUserAgent: 'Mozilla/5.0',
    metaPurchaseEventId: 'purchase-event-1',
    metaPurchaseSentAt: null,
    customer: {
      email: 'TEST@EXAMPLE.COM',
      phoneE164: '+5531999999999',
      metaCtwaClid: null,
      metaMarketingConsentAt: null,
      metaMarketingOptOutAt: null,
    },
    items: [
      {
        productCodeSnapshot: 'TREINO-ESSENCIAL',
        quantity: 1,
        unitPriceSnapshot: '149.90',
      },
    ],
  };

  const createService = (overrides: Record<string, unknown> = {}) => {
    const values: Record<string, unknown> = {
      META_PIXEL_ID: '123456789012345',
      META_CONVERSIONS_API_ACCESS_TOKEN: 'test-token',
      META_CONVERSIONS_API_VERSION: 'v27.0',
      PUBLIC_SITE_URL: 'https://treinadorruan.com.br',
      APP_ENVIRONMENT: 'production',
      ...overrides,
    };
    const config = { get: (key: string) => values[key] } as ConfigService;
    const prisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    return {
      service: new MetaConversionsService(prisma as never, config),
      prisma,
    };
  };

  afterEach(() => jest.restoreAllMocks());

  it('does not call Meta when conversion credentials are absent', async () => {
    const { service, prisma } = createService({ META_PIXEL_ID: undefined });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await service.sendPurchase('order-1');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it('does not send Purchase outside production without test_event_code', async () => {
    const { service, prisma } = createService({
      APP_ENVIRONMENT: 'homologation',
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await service.sendPurchase('order-1');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it('sends a consented paid purchase using a stable event id', async () => {
    const { service, prisma } = createService();
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ events_received: 1 }), { status: 200 }),
      );

    await service.sendPurchase('order-1');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const request = fetchSpy.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected JSON request body');
    const parsedPayload: unknown = JSON.parse(request.body);
    const payload = parsedPayload as {
      data: Array<{
        event_name: string;
        event_id: string;
        action_source: string;
        custom_data: { currency: string; value: number };
        user_data: { em: string[]; ph: string[] };
      }>;
    };
    expect(payload.data[0]).toMatchObject({
      event_name: 'Purchase',
      event_id: 'purchase-event-1',
      action_source: 'website',
      custom_data: { currency: 'BRL', value: 149.9 },
    });
    expect(payload.data[0].user_data.em).toHaveLength(1);
    expect(payload.data[0].user_data.ph).toHaveLength(1);
    expect(prisma.order.update).toHaveBeenCalledTimes(2);
  });

  it('does not duplicate a CTWA purchase as a website Purchase event', async () => {
    const { service } = createService();
    const prismaOrder = service as unknown as {
      prisma: { order: { findUnique: jest.Mock } };
    };
    prismaOrder.prisma.order.findUnique.mockResolvedValue({
      ...order,
      customer: {
        ...order.customer,
        metaCtwaClid: 'ctwa-click-id',
        metaMarketingConsentAt: new Date('2026-11-24T10:00:00.000Z'),
        metaMarketingOptOutAt: null,
      },
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await service.sendPurchase('order-1');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('does not send purchases without marketing consent', async () => {
    const { service } = createService();
    const prismaOrder = service as unknown as {
      prisma: { order: { findUnique: jest.Mock } };
    };
    prismaOrder.prisma.order.findUnique.mockResolvedValue({
      ...order,
      metaMarketingConsent: false,
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await service.sendPurchase('order-1');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('suppresses website Purchase after customer Meta opt-out', async () => {
    const { service } = createService();
    const prismaOrder = service as unknown as {
      prisma: { order: { findUnique: jest.Mock } };
    };
    prismaOrder.prisma.order.findUnique.mockResolvedValue({
      ...order,
      customer: {
        ...order.customer,
        metaMarketingOptOutAt: new Date('2026-11-24T11:00:00.000Z'),
      },
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    await service.sendPurchase('order-1');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('does not mark a Purchase as sent when Meta omits events_received', async () => {
    const { service, prisma } = createService();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ fbtrace_id: 'trace-1' }), {
        status: 200,
      }),
    );

    await expect(service.sendPurchase('order-1')).rejects.toThrow(
      'Não foi possível enviar a conversão de compra à Meta.',
    );
    expect(prisma.order.update).toHaveBeenCalledTimes(2);
    const updates = prisma.order.update.mock.calls as unknown as Array<
      [{ data: { metaPurchaseLastError?: string | null } }]
    >;
    expect(updates.at(-1)?.[0].data.metaPurchaseLastError).toContain(
      'did not confirm receipt',
    );
  });

  it('does not expose upstream response bodies when Meta returns an error', async () => {
    const { service, prisma } = createService();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('sensitive-upstream-body access_token=secret', {
        status: 503,
      }),
    );

    await expect(service.sendPurchase('order-1')).rejects.toThrow(
      'Não foi possível enviar a conversão de compra à Meta.',
    );
    const updates = prisma.order.update.mock.calls as unknown as Array<
      [{ data: { metaPurchaseLastError?: string | null } }]
    >;
    expect(updates.at(-1)?.[0].data.metaPurchaseLastError).toBe(
      'Meta Graph API returned HTTP 503.',
    );
  });

  it('surfaces Meta API failures so Stripe can retry the webhook', async () => {
    const { service, prisma } = createService();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('temporary failure', { status: 503 }));
    await expect(service.sendPurchase('order-1')).rejects.toThrow(
      'Não foi possível enviar a conversão de compra à Meta.',
    );
    expect(prisma.order.update).toHaveBeenCalledTimes(2);
  });

  it('prevents duplicate Purchase deliveries under concurrent execution with atomic reservation', async () => {
    let isReserved = false;
    let currentLeaseMarker: string | null = null;
    let sentAt: Date | null = null;

    const updateMany = jest.fn(
      (args: {
        where: { metaPurchaseLastError?: string };
        data: {
          metaPurchaseLastError?: string | null;
          metaPurchaseSentAt?: Date;
        };
      }) => {
        if (
          typeof args.data.metaPurchaseLastError === 'string' &&
          args.data.metaPurchaseLastError.startsWith('[META_PURCHASE_LEASE:')
        ) {
          if (isReserved || sentAt !== null) {
            return Promise.resolve({ count: 0 });
          }
          isReserved = true;
          currentLeaseMarker = args.data.metaPurchaseLastError;
          return Promise.resolve({ count: 1 });
        }
        if (args.where.metaPurchaseLastError === currentLeaseMarker) {
          if (args.data.metaPurchaseSentAt) {
            sentAt = args.data.metaPurchaseSentAt;
          }
          isReserved = false;
          currentLeaseMarker = null;
          return Promise.resolve({ count: 1 });
        }
        return Promise.resolve({ count: 0 });
      },
    );

    const values: Record<string, unknown> = {
      META_PIXEL_ID: '123456789012345',
      META_CONVERSIONS_API_ACCESS_TOKEN: 'test-token',
      META_CONVERSIONS_API_VERSION: 'v27.0',
      PUBLIC_SITE_URL: 'https://treinadorruan.com.br',
      APP_ENVIRONMENT: 'production',
    };
    const config = { get: (key: string) => values[key] } as ConfigService;
    const sharedPrisma = {
      order: {
        findUnique: jest.fn(() =>
          Promise.resolve({
            ...order,
            metaPurchaseSentAt: sentAt,
            metaPurchaseLastError: currentLeaseMarker,
          }),
        ),
        updateMany,
        update: jest.fn().mockResolvedValue({}),
      },
    };

    const instanceA = new MetaConversionsService(sharedPrisma as never, config);
    const instanceB = new MetaConversionsService(sharedPrisma as never, config);

    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
        return new Response(JSON.stringify({ events_received: 1 }), {
          status: 200,
        });
      });

    await Promise.all([
      instanceA.sendPurchase('order-1'),
      instanceB.sendPurchase('order-1'),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentAt).toBeInstanceOf(Date);
  });
});
