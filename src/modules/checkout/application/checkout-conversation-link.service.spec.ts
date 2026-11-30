import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { signCheckoutAccessToken } from './checkout-access-token';

const mockRetrieve = jest.fn();
const mockListSessions = jest.fn();
jest.mock('stripe', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    checkout: {
      sessions: { retrieve: mockRetrieve, list: mockListSessions },
    },
  })),
}));

import { CheckoutConversationLinkService } from './checkout-conversation-link.service';

describe('CheckoutConversationLinkService', () => {
  const order = {
    id: '11111111-1111-4111-8111-111111111111',
    customerId: '22222222-2222-4222-8222-222222222222',
    provider: 'stripe',
    providerOrderId: 'cs_test_session123',
    status: 'PAID',
    customer: { phoneE164: '+5511999999999' },
    items: [{ productCodeSnapshot: 'TREINO-ESSENCIAL' }],
  };
  const transaction = {
    customer: { update: jest.fn() },
    customerConsentEvent: { upsert: jest.fn() },
  };
  const prisma = {
    order: { findUnique: jest.fn() },
    $transaction: jest.fn(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  const values: Record<string, string> = {
    STRIPE_SECRET_KEY: 'sk_test_' + 'x'.repeat(24),
    CHECKOUT_ACCESS_TOKEN_SECRET:
      'secret-value-that-is-longer-than-thirty-two-characters',
    WHATSAPP_PUBLIC_NUMBER: '5511888888888',
  };
  const config = {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
  let service: CheckoutConversationLinkService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.order.findUnique.mockResolvedValue(order);
    mockRetrieve.mockResolvedValue({
      id: 'cs_test_session123',
      payment_status: 'paid',
      metadata: { orderId: order.id },
    });
    mockListSessions.mockResolvedValue({ data: [] });
    service = new CheckoutConversationLinkService(prisma as never, config);
  });

  it('creates a WhatsApp link only for a paid, matching local order', async () => {
    const result = await service.createConfirmation('cs_test_session123', true);
    expect(result.status).toBe('PAID');
    expect(result.channelStatus).toBe('AVAILABLE');
    expect(result.whatsappUrl).toContain('https://wa.me/5511888888888?text=');
    expect(decodeURIComponent(result.whatsappUrl!)).toContain('[TR-ACCESS:');
    expect(mockRetrieve).toHaveBeenCalledWith('cs_test_session123');
  });

  it('exposes the WhatsApp link after payment without a separate consent checkbox', async () => {
    const result = await service.createConfirmation('cs_test_session123');
    expect(result.status).toBe('PAID');
    expect(result.channelStatus).toBe('AVAILABLE');
    expect(result.whatsappUrl).toContain('https://wa.me/5511888888888?text=');
    expect(typeof result.triageToken).toBe('string');
  });

  it('records the WhatsApp consent and returns a signed link only after payment', async () => {
    const result = await service.recordWhatsAppConsent(
      'cs_test_session123',
      true,
    );
    expect(result.status).toBe('PAID');
    expect(result.channelStatus).toBe('AVAILABLE');
    expect(result.whatsappUrl).toContain('https://wa.me/5511888888888?text=');
    expect(transaction.customer.update).toHaveBeenCalledTimes(1);
    expect(transaction.customerConsentEvent.upsert).toHaveBeenCalledTimes(2);
  });

  it('does not create a marketing consent event when the optional checkbox is not selected', async () => {
    await service.recordWhatsAppConsent('cs_test_session123', false);
    expect(transaction.customerConsentEvent.upsert).toHaveBeenCalledTimes(1);
  });

  it('does not record WhatsApp consent before the webhook persists PAID', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      ...order,
      status: 'PENDING',
    });
    await expect(
      service.recordWhatsAppConsent('cs_test_session123', true),
    ).resolves.toEqual({ status: 'PROCESSING' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps the success page in processing until the webhook persists PAID', async () => {
    prisma.order.findUnique.mockResolvedValue({ ...order, status: 'PENDING' });
    await expect(
      service.createConfirmation('cs_test_session123'),
    ).resolves.toEqual({ status: 'PROCESSING' });
  });

  it('rejects a session that does not match the local order', async () => {
    prisma.order.findUnique.mockResolvedValue({
      ...order,
      providerOrderId: 'cs_test_other',
    });
    await expect(
      service.createConfirmation('cs_test_session123'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not create access for an unpaid Stripe session', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'cs_test_session123',
      payment_status: 'unpaid',
      metadata: { orderId: order.id },
    });
    await expect(
      service.createConfirmation('cs_test_session123'),
    ).resolves.toEqual({ status: 'PROCESSING' });
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it('binds signed tokens to the paid order and WhatsApp sender phone', async () => {
    const result = await service.createConfirmation('cs_test_session123', true);
    const text = new URL(result.whatsappUrl!).searchParams.get('text')!;
    const token = text.match(/\[TR-ACCESS:([^\]]+)\]/)![1];
    await expect(
      service.validateInboundToken(token, '+5511999999999'),
    ).resolves.toBe(true);
    await expect(
      service.validateInboundToken(token, '+5511888888888'),
    ).resolves.toBe(false);
    await expect(
      service.validateInboundToken(token + 'x', '+5511999999999'),
    ).resolves.toBe(false);
  });

  it('validates a Payment Link redirect against Stripe when the webhook worker has not persisted PAID yet', async () => {
    const pendingOrder = {
      ...order,
      providerOrderId: 'plink_test_123',
      status: 'PENDING',
      total: 27.9,
      currency: 'BRL',
    };
    prisma.order.findUnique.mockResolvedValueOnce(pendingOrder);
    mockListSessions.mockResolvedValueOnce({
      data: [
        {
          id: 'cs_test_paid_link',
          payment_status: 'paid',
          amount_total: 2790,
          currency: 'brl',
          payment_link: 'plink_test_123',
          metadata: { orderId: order.id },
        },
      ],
    });
    const token = signCheckoutAccessToken(
      {
        version: 1,
        orderId: order.id,
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
      values.CHECKOUT_ACCESS_TOKEN_SECRET,
    );

    await expect(
      service.validateInboundToken(token, '+5511999999999'),
    ).resolves.toBe(true);
    expect(mockListSessions).toHaveBeenCalledWith({
      payment_link: 'plink_test_123',
      limit: 10,
    });
  });

  it('does not accept a Payment Link redirect before Stripe confirms the correct paid amount', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      ...order,
      providerOrderId: 'plink_test_123',
      status: 'PENDING',
      total: 27.9,
      currency: 'BRL',
    });
    mockListSessions.mockResolvedValueOnce({
      data: [
        {
          id: 'cs_test_unpaid_link',
          payment_status: 'unpaid',
          amount_total: 2790,
          currency: 'brl',
          payment_link: 'plink_test_123',
          metadata: { orderId: order.id },
        },
      ],
    });
    const token = signCheckoutAccessToken(
      {
        version: 1,
        orderId: order.id,
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
      values.CHECKOUT_ACCESS_TOKEN_SECRET,
    );

    await expect(
      service.validateInboundToken(token, '+5511999999999'),
    ).resolves.toBe(false);
  });

  it('confirms payment without exposing a link when the WhatsApp number is not configured', async () => {
    values.WHATSAPP_PUBLIC_NUMBER = '';
    service = new CheckoutConversationLinkService(prisma as never, config);

    const result = await service.createConfirmation('cs_test_session123');
    expect(result.status).toBe('PAID');
    expect(result.channelStatus).toBe('NOT_CONFIGURED');
    expect(result.triageToken).toEqual(expect.any(String));

    values.WHATSAPP_PUBLIC_NUMBER = '5511888888888';
  });

  it('issues a purpose-bound triage token for a paid Essential order', async () => {
    const result = await service.createConfirmation('cs_test_session123');
    expect(result.triageToken).toEqual(expect.any(String));
    await expect(
      service.validateTriageToken(result.triageToken!),
    ).resolves.toBe(order.id);
    await expect(
      service.validateTriageToken(`${result.triageToken}x`),
    ).resolves.toBeNull();
  });

  it('does not issue an Essential triage token for another product', async () => {
    prisma.order.findUnique.mockResolvedValue({
      ...order,
      items: [{ productCodeSnapshot: 'OTHER-PRODUCT' }],
    });
    const result = await service.createConfirmation('cs_test_session123');
    expect(result.status).toBe('PAID');
    expect(result.triageToken).toBeUndefined();
  });

  it('rejects public triage tokens for unpaid or unrelated orders', async () => {
    const result = await service.createConfirmation('cs_test_session123');
    prisma.order.findUnique.mockResolvedValue({ ...order, status: 'REFUNDED' });
    await expect(
      service.validateTriageToken(result.triageToken!),
    ).resolves.toBeNull();
    prisma.order.findUnique.mockResolvedValue({
      ...order,
      items: [{ productCodeSnapshot: 'OTHER-PRODUCT' }],
    });
    await expect(
      service.validateTriageToken(result.triageToken!),
    ).resolves.toBeNull();
  });

  it('rejects an expired public triage token', async () => {
    jest.useFakeTimers();
    try {
      const result = await service.createConfirmation('cs_test_session123');
      jest.advanceTimersByTime(48 * 60 * 60 * 1000 + 1);
      await expect(
        service.validateTriageToken(result.triageToken!),
      ).resolves.toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('rejects access tokens safely when the signing secret is unavailable', async () => {
    const result = await service.createConfirmation('cs_test_session123', true);
    const text = new URL(result.whatsappUrl!).searchParams.get('text')!;
    const token = text.match(/\[TR-ACCESS:([^\]]+)\]/)![1];

    values.CHECKOUT_ACCESS_TOKEN_SECRET = '';
    service = new CheckoutConversationLinkService(prisma as never, config);
    await expect(
      service.validateInboundToken(token, '+5511999999999'),
    ).resolves.toBe(false);

    values.CHECKOUT_ACCESS_TOKEN_SECRET =
      'secret-value-that-is-longer-than-thirty-two-characters';
  });

  it('confirms payment without exposing a link when the token secret is missing', async () => {
    values.CHECKOUT_ACCESS_TOKEN_SECRET = '';
    service = new CheckoutConversationLinkService(prisma as never, config);

    await expect(
      service.createConfirmation('cs_test_session123'),
    ).resolves.toEqual({
      status: 'PAID',
      channelStatus: 'NOT_CONFIGURED',
    });

    values.CHECKOUT_ACCESS_TOKEN_SECRET =
      'secret-value-that-is-longer-than-thirty-two-characters';
  });
});
