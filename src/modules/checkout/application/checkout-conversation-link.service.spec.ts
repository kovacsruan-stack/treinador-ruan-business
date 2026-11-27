import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const mockRetrieve = jest.fn();
jest.mock('stripe', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    checkout: { sessions: { retrieve: mockRetrieve } },
  })),
}));

import { CheckoutConversationLinkService } from './checkout-conversation-link.service';

describe('CheckoutConversationLinkService', () => {
  const order = {
    id: '11111111-1111-4111-8111-111111111111',
    provider: 'stripe',
    providerOrderId: 'cs_test_session123',
    status: 'PAID',
    customer: { phoneE164: '+5511999999999' },
  };
  const prisma = { order: { findUnique: jest.fn() } };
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
    service = new CheckoutConversationLinkService(prisma as never, config);
  });

  it('creates a WhatsApp link only for a paid, matching local order', async () => {
    const result = await service.createConfirmation('cs_test_session123');
    expect(result.status).toBe('PAID');
    expect(result.channelStatus).toBe('AVAILABLE');
    expect(result.whatsappUrl).toContain('https://wa.me/5511888888888?text=');
    expect(decodeURIComponent(result.whatsappUrl!)).toContain('[TR-ACCESS:');
    expect(mockRetrieve).toHaveBeenCalledWith('cs_test_session123');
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
    const result = await service.createConfirmation('cs_test_session123');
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

  it('confirms payment without exposing a link when the WhatsApp number is not configured', async () => {
    values.WHATSAPP_PUBLIC_NUMBER = '';
    service = new CheckoutConversationLinkService(prisma as never, config);

    await expect(
      service.createConfirmation('cs_test_session123'),
    ).resolves.toEqual({
      status: 'PAID',
      channelStatus: 'NOT_CONFIGURED',
    });

    values.WHATSAPP_PUBLIC_NUMBER = '5511888888888';
  });

  it('rejects access tokens safely when the signing secret is unavailable', async () => {
    const result = await service.createConfirmation('cs_test_session123');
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
