import {
  BadRequestException,
  ConflictException,
  GoneException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

const mockStripeCreate = jest.fn<
  Promise<unknown>,
  [Record<string, unknown>, { idempotencyKey?: string }]
>();
const mockStripeRetrieve = jest.fn();
const mockStripePaymentLinkCreate = jest.fn();
const mockStripePaymentLinkRetrieve = jest.fn();

jest.mock('stripe', () =>
  jest.fn().mockImplementation(() => ({
    checkout: {
      sessions: {
        create: mockStripeCreate,
        retrieve: mockStripeRetrieve,
      },
    },
    paymentLinks: {
      create: mockStripePaymentLinkCreate,
      retrieve: mockStripePaymentLinkRetrieve,
    },
  })),
);

import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  const product = {
    id: 'product-1',
    code: 'TREINO-ESSENCIAL',
    name: 'Treino Essencial',
    description: 'Plano de treinamento',
    price: { toFixed: () => '149.90' },
    currency: 'BRL',
    billingType: 'ONE_TIME',
    billingInterval: null,
    stripePriceId: 'price_essential',
  };

  const customer = {
    id: 'customer-1',
    name: 'Cliente Teste',
    email: 'cliente@example.com',
    phoneE164: '+5531999999999',
  };

  const input = {
    name: ' Cliente Teste ',
    email: ' CLIENTE@EXAMPLE.COM ',
    phoneE164: ' +5531999999999 ',
    productCode: 'TREINO-ESSENCIAL',
    countryCode: 'BR',
    whatsappConsent: true,
    marketingConsent: false,
    leadId: null,
  };

  const tx = {
    customer: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    order: {
      create: jest.fn(),
    },
    lead: { findUnique: jest.fn() },
  };

  const prisma = {
    product: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
    order: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    customer: { findUnique: jest.fn() },
    stripeSubscription: { count: jest.fn() },
  };

  const configValues: Record<string, string | undefined> = {
    STRIPE_SECRET_KEY: 'sk_test_checkout_unit',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_checkout',
    STRIPE_WEBHOOK_WORKER_ENABLED: 'true',
    CHECKOUT_ENABLED: 'true',
    CHECKOUT_SUCCESS_URL: 'https://app.example.com/checkout/success?source=web',
    CHECKOUT_CANCEL_URL: 'https://app.example.com/checkout/cancel',
    CHECKOUT_ACCESS_TOKEN_SECRET:
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    STRIPE_CHECKOUT_MODE: 'session',
    CHECKOUT_PUBLIC_URL: undefined,
    WHATSAPP_PUBLIC_NUMBER: '5511999999999',
  };
  const config = {
    get: jest.fn((key: string) => configValues[key]),
  } as unknown as ConfigService;

  let service: CheckoutService;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(configValues, {
      STRIPE_SECRET_KEY: 'sk_test_checkout_unit',
      STRIPE_WEBHOOK_SECRET: 'whsec_test_checkout',
      STRIPE_WEBHOOK_WORKER_ENABLED: 'true',
      CHECKOUT_ENABLED: 'true',
      CHECKOUT_SUCCESS_URL:
        'https://app.example.com/checkout/success?source=web',
      CHECKOUT_CANCEL_URL: 'https://app.example.com/checkout/cancel',
      CHECKOUT_ACCESS_TOKEN_SECRET:
        'test-secret-for-checkout-fingerprint-at-least-32-chars',
      STRIPE_CHECKOUT_MODE: 'session',
      CHECKOUT_PUBLIC_URL: undefined,
      WHATSAPP_PUBLIC_NUMBER: '5511999999999',
    });

    tx.customer.upsert.mockResolvedValue(customer);
    tx.customer.update.mockResolvedValue(customer);
    tx.order.create.mockResolvedValue({ id: 'order-1' });

    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.findFirst.mockResolvedValue(product);
    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );
    prisma.order.findUnique.mockResolvedValue(null);
    prisma.order.update.mockResolvedValue({});
    prisma.order.updateMany.mockResolvedValue({ count: 1 });
    prisma.order.count.mockResolvedValue(0);
    prisma.order.findFirst.mockResolvedValue(null);
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.stripeSubscription.count.mockResolvedValue(0);

    mockStripeCreate.mockResolvedValue({
      id: 'cs_test_123',
      url: 'https://checkout.stripe.com/c/pay/cs_test_123',
      status: 'open',
    });
    mockStripeRetrieve.mockResolvedValue({
      id: 'cs_test_123',
      url: 'https://checkout.stripe.com/c/pay/cs_test_123',
      status: 'open',
    });
    mockStripePaymentLinkCreate.mockResolvedValue({
      id: 'plink_test_123',
      url: 'https://buy.stripe.com/test_123',
      active: true,
    });
    mockStripePaymentLinkRetrieve.mockResolvedValue({
      id: 'plink_test_123',
      url: 'https://buy.stripe.com/test_123',
      active: true,
    });

    service = new CheckoutService(prisma as never, config);
  });

  it('lists active catalog products and serializes decimal prices', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        code: 'CLUBE-TREINADOR-RUAN',
        name: 'Clube Treinador Ruan',
        description: 'ConteÃºdo mensal',
        price: { toFixed: () => '39.90' },
        currency: 'BRL',
        billingType: 'RECURRING',
        billingInterval: 'MONTHLY',
      },
    ]);

    await expect(service.listAvailableProducts()).resolves.toEqual([
      {
        code: 'CLUBE-TREINADOR-RUAN',
        name: 'Clube Treinador Ruan',
        description: 'ConteÃºdo mensal',
        price: '39.90',
        currency: 'BRL',
        billingType: 'RECURRING',
        billingInterval: 'MONTHLY',
      },
    ]);
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'ACTIVE', code: 'TREINO-ESSENCIAL' },
        orderBy: { createdAt: 'asc' },
      }),
    );
  });

  it('creates a direct Stripe Checkout session that collects customer name and phone', async () => {
    configValues.STRIPE_WEBHOOK_WORKER_ENABLED = 'true';
    configValues.STRIPE_WEBHOOK_SECRET = 'whsec_test_checkout';
    const idempotencyKey = 'b7f0a63d-88a0-4b9e-9e3a-12a1d11b8a10';

    await expect(
      service.createDirectSession(
        {
          productCode: 'TREINO-ESSENCIAL',
          marketingTrackingConsent: true,
          metaFbp: 'fb.1.1234567890.123',
        },
        { clientUserAgent: 'Unit test browser' },
        idempotencyKey,
      ),
    ).resolves.toEqual({
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
    });

    const firstCall = mockStripeCreate.mock.calls[0];
    expect(firstCall).toBeDefined();
    const firstMetadataValue = firstCall?.[0].metadata;
    if (
      !firstMetadataValue ||
      typeof firstMetadataValue !== 'object' ||
      !('orderId' in firstMetadataValue)
    ) {
      throw new Error('Direct checkout metadata was not created.');
    }
    const firstMetadata = firstMetadataValue as Record<string, unknown>;
    expect(firstMetadata.flow).toBe('direct_v1');
    expect(typeof firstMetadata.orderId).toBe('string');
    expect(firstMetadata.productCode).toBe('TREINO-ESSENCIAL');
    expect(firstMetadata.marketingTrackingConsent).toBe('true');
    expect(firstMetadata.metaFbp).toBe('fb.1.1234567890.123');
    expect(firstMetadata.metaClientUserAgent).toBe('Unit test browser');
    expect(firstCall?.[1]).toEqual({
      idempotencyKey: 'direct-checkout:' + idempotencyKey,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();

    await service.createDirectSession(
      {
        productCode: 'TREINO-ESSENCIAL',
        marketingTrackingConsent: true,
        metaFbp: 'fb.1.1234567890.123',
      },
      { clientUserAgent: 'Unit test browser' },
      idempotencyKey,
    );
    const secondCall = mockStripeCreate.mock.calls[1];
    const secondMetadataValue = secondCall?.[0].metadata;
    if (
      !secondMetadataValue ||
      typeof secondMetadataValue !== 'object' ||
      !('orderId' in secondMetadataValue)
    ) {
      throw new Error('Idempotent retry did not preserve checkout metadata.');
    }
    expect(secondMetadataValue.orderId).toBe(firstMetadata.orderId);
    expect(secondCall?.[1]).toEqual({
      idempotencyKey: 'direct-checkout:' + idempotencyKey,
    });
  });

  it('fails closed when direct checkout webhook processing is not ready', async () => {
    configValues.STRIPE_WEBHOOK_WORKER_ENABLED = 'false';
    configValues.STRIPE_WEBHOOK_SECRET = 'whsec_test_checkout';

    await expect(
      service.createDirectSession({
        productCode: 'TREINO-ESSENCIAL',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(mockStripeCreate).not.toHaveBeenCalled();
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });

  it('blocks the legacy checkout when webhook processing is disabled', async () => {
    configValues.STRIPE_WEBHOOK_WORKER_ENABLED = 'false';

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(mockStripeCreate).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('fails closed when checkout is disabled', async () => {
    configValues.CHECKOUT_ENABLED = 'false';
    service = new CheckoutService(prisma as never, config);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('fails closed when Stripe is not configured', async () => {
    configValues.STRIPE_SECRET_KEY = undefined;
    service = new CheckoutService(prisma as never, config);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed when the HMAC secret for request fingerprints is missing', async () => {
    configValues.CHECKOUT_ACCESS_TOKEN_SECRET = '';

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('rejects malformed request idempotency keys', async () => {
    await expect(
      service.createSession(input, undefined, 'not-a-uuid'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('reuses an existing open Stripe session for the same request key', async () => {
    const idempotencyKey = 'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2';
    const fingerprintKey = createHmac(
      'sha256',
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    )
      .update('checkout-request-fingerprint:v1')
      .digest();
    const fingerprint = createHmac('sha256', fingerprintKey)
      .update(
        JSON.stringify({
          name: 'Cliente Teste',
          email: 'cliente@example.com',
          phone: '+5531999999999',
          productCode: 'TREINO-ESSENCIAL',
          whatsappConsent: true,
          marketingConsent: false,
          leadId: null,
          countryCode: 'BR',
        }),
      )
      .digest('hex');
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'order-existing',
      customerId: 'customer-1',
      providerOrderId: 'cs_test_existing',
      status: 'PENDING',
      checkoutRequestFingerprint: fingerprint,
    });

    await expect(
      service.createSession(input, { clientUserAgent: null }, idempotencyKey),
    ).resolves.toEqual({
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
      orderReference: 'order-existing',
    });

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
    expect(mockStripeRetrieve).toHaveBeenCalledWith('cs_test_existing');
  });

  it('converges concurrent requests on the order created by the winning request', async () => {
    const idempotencyKey = 'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2';
    const fingerprintKey = createHmac(
      'sha256',
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    )
      .update('checkout-request-fingerprint:v1')
      .digest();
    const fingerprint = createHmac('sha256', fingerprintKey)
      .update(
        JSON.stringify({
          name: 'Cliente Teste',
          email: 'cliente@example.com',
          phone: '+5531999999999',
          productCode: 'TREINO-ESSENCIAL',
          whatsappConsent: true,
          marketingConsent: false,
          leadId: null,
          countryCode: 'BR',
        }),
      )
      .digest('hex');

    prisma.order.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'order-race-winner',
      customerId: 'customer-1',
      providerOrderId: 'pending_order-race-winner',
      status: 'PENDING',
      checkoutRequestFingerprint: fingerprint,
      createdAt: new Date(),
    });
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.createSession(input, undefined, idempotencyKey),
    ).resolves.toEqual({
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
      orderReference: 'order-race-winner',
    });

    expect(tx.customer.upsert).not.toHaveBeenCalled();
    expect(mockStripeCreate).toHaveBeenCalledWith(expect.any(Object), {
      idempotencyKey: `checkout-session:${idempotencyKey}`,
    });
  });

  it('does not retry an unpersisted Stripe request beyond the safe idempotency window', async () => {
    const fingerprint = createHmac(
      'sha256',
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    )
      .update('checkout-request-fingerprint:v1')
      .digest();
    const requestFingerprint = createHmac('sha256', fingerprint)
      .update(
        JSON.stringify({
          name: 'Cliente Teste',
          email: 'cliente@example.com',
          phone: '+5531999999999',
          productCode: 'TREINO-ESSENCIAL',
          whatsappConsent: true,
          marketingConsent: false,
          leadId: null,
          countryCode: 'BR',
        }),
      )
      .digest('hex');
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'order-old-pending',
      customerId: 'customer-1',
      providerOrderId: 'pending_order-old-pending',
      status: 'PENDING',
      checkoutRequestFingerprint: requestFingerprint,
      createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000),
    });

    await expect(
      service.createSession(
        input,
        undefined,
        'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(mockStripeCreate).not.toHaveBeenCalled();
    expect(mockStripeRetrieve).not.toHaveBeenCalled();
  });

  it('returns Gone when the existing Stripe session has expired', async () => {
    const fingerprintKey = createHmac(
      'sha256',
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    )
      .update('checkout-request-fingerprint:v1')
      .digest();
    const fingerprint = createHmac('sha256', fingerprintKey)
      .update(
        JSON.stringify({
          name: 'Cliente Teste',
          email: 'cliente@example.com',
          phone: '+5531999999999',
          productCode: 'TREINO-ESSENCIAL',
          whatsappConsent: true,
          marketingConsent: false,
          leadId: null,
          countryCode: 'BR',
        }),
      )
      .digest('hex');
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'order-existing',
      customerId: 'customer-1',
      providerOrderId: 'cs_test_expired',
      status: 'PENDING',
      checkoutRequestFingerprint: fingerprint,
    });
    mockStripeRetrieve.mockResolvedValueOnce({
      id: 'cs_test_expired',
      url: null,
      status: 'expired',
    });

    await expect(
      service.createSession(
        input,
        undefined,
        'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
      ),
    ).rejects.toBeInstanceOf(GoneException);

    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('rejects reuse of an idempotency key with a different checkout payload', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'order-existing',
      customerId: 'customer-1',
      providerOrderId: 'pending_order-existing',
      status: 'PENDING',
      checkoutRequestFingerprint: '0'.repeat(64),
    });

    await expect(
      service.createSession(
        input,
        undefined,
        'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('rejects products outside the Essential launch scope', async () => {
    await expect(
      service.createSession({ ...input, productCode: 'CLUBE-TREINADOR-RUAN' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.product.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('rejects when the success URL is missing or invalid', async () => {
    configValues.CHECKOUT_SUCCESS_URL = undefined;
    service = new CheckoutService(prisma as never, config);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.product.findFirst).not.toHaveBeenCalled();

    configValues.CHECKOUT_SUCCESS_URL = 'javascript:alert(1)';
    service = new CheckoutService(prisma as never, config);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });

  it('rejects when the cancel URL is invalid', async () => {
    configValues.CHECKOUT_CANCEL_URL = 'file:///etc/passwd';
    service = new CheckoutService(prisma as never, config);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });

  it('rejects recurring billing for the one-time Essential launch', async () => {
    prisma.product.findFirst.mockResolvedValueOnce({
      ...product,
      billingType: 'RECURRING',
    });

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('rejects unavailable products', async () => {
    prisma.product.findFirst.mockResolvedValueOnce(null);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('creates a one-time payment session with normalized customer data and metadata', async () => {
    await expect(service.createSession(input)).resolves.toEqual({
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      orderReference: expect.any(String),
    });

    expect(tx.customer.upsert).toHaveBeenCalledWith({
      where: { phoneE164: '+5531999999999' },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      create: expect.objectContaining({
        name: 'Cliente Teste',
        email: 'cliente@example.com',
        phoneE164: '+5531999999999',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        whatsappOptInAt: expect.any(Date),
        whatsappMarketingConsentAt: null,
        consentEvents: {
          create: [
            expect.objectContaining({
              purpose: 'TRANSACTIONAL_WHATSAPP',
              channel: 'WHATSAPP',
              action: 'GRANTED',
              source: 'checkout',
            }),
          ],
        },
      }),
      update: {},
    });
    expect(tx.order.create).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        customerId: 'customer-1',
        provider: 'stripe',
        total: '47.90',
        currency: 'BRL',
        market: 'BR',
        countryCode: 'BR',
        language: 'pt',
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        items: { create: expect.objectContaining({ productId: product.id }) },
      }),
    });

    const stripePayload = mockStripeCreate.mock.calls[0][0];
    expect(stripePayload).toEqual(
      expect.objectContaining({
        mode: 'payment',
        success_url:
          'https://app.example.com/checkout/success?source=web&session_id={CHECKOUT_SESSION_ID}',
        cancel_url: 'https://app.example.com/checkout/cancel',
        customer_email: 'cliente@example.com',
        client_reference_id: 'customer-1',
        payment_intent_data: {
          // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          metadata: expect.objectContaining({
            localCustomerId: 'customer-1',
            productCode: 'TREINO-ESSENCIAL',
            // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            orderId: expect.any(String),
          }),
        },
      }),
    );
    expect(mockStripeCreate).toHaveBeenCalledWith(expect.any(Object), {
      // Jest asymmetric matcher is typed as any by its public declarations.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      idempotencyKey: expect.stringMatching(/^checkout-session:[0-9a-f-]{36}$/),
    });
    expect(stripePayload).toHaveProperty('expires_at');
    expect(stripePayload).not.toHaveProperty('subscription_data');
    expect(prisma.order.update).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      where: { id: expect.any(String) },
      data: { providerOrderId: 'cs_test_123' },
    });
  });

  it('does not create WhatsApp consent events when the transactional opt-in is false', async () => {
    await service.createSession({ ...input, whatsappConsent: false });

    expect(tx.customer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({
          whatsappOptInAt: null,
          consentEvents: { create: [] },
        }),
        update: {},
      }),
    );
  });

  it('records marketing consent separately from the transactional WhatsApp opt-in', async () => {
    await service.createSession({
      ...input,
      whatsappConsent: false,
      marketingConsent: true,
    });

    expect(tx.customer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({
          whatsappOptInAt: null,
          consentEvents: {
            create: [
              expect.objectContaining({
                purpose: 'MARKETING_COMMUNICATION',
                channel: 'WHATSAPP',
                action: 'GRANTED',
              }),
            ],
          },
        }),
      }),
    );
  });

  it('reuses an existing customer without overwriting profile data or consent before phone ownership is proven', async () => {
    tx.customer.upsert.mockResolvedValue(customer);

    await expect(service.createSession(input)).resolves.toEqual(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      expect.objectContaining({ checkoutUrl: expect.any(String) }),
    );

    expect(tx.customer.upsert).toHaveBeenCalledWith({
      where: { phoneE164: '+5531999999999' },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      create: expect.any(Object),
      update: {},
    });
    expect(tx.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ customerId: 'customer-1' }),
      }),
    );
  });

  it('associates a captured lead only when the checkout contact matches', async () => {
    const leadId = '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12';
    tx.lead.findUnique.mockResolvedValueOnce({
      id: leadId,
      email: 'cliente@example.com',
      phoneE164: '+5531999999999',
    });
    await service.createSession(
      { ...input, leadId },
      undefined,
      'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );
    expect(tx.order.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({ leadId }),
    });
  });

  it('rejects a lead ID that does not match the checkout contact', async () => {
    const leadId = '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12';
    tx.lead.findUnique.mockResolvedValueOnce({
      id: leadId,
      email: 'another@example.com',
      phoneE164: '+5511999999999',
    });
    await expect(
      service.createSession(
        { ...input, leadId },
        undefined,
        'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });
  it('creates an order-specific Stripe Payment Link without requiring a website domain', async () => {
    configValues.STRIPE_CHECKOUT_MODE = 'payment_link';
    configValues.CHECKOUT_SUCCESS_URL = undefined;
    configValues.CHECKOUT_CANCEL_URL = undefined;
    service = new CheckoutService(prisma as never, config);

    const result = await service.createSession(
      input,
      undefined,
      'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );
    expect(result.checkoutUrl).toBe('https://buy.stripe.com/test_123');
    expect(result.orderReference).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    expect(mockStripeCreate).not.toHaveBeenCalled();
    expect(mockStripePaymentLinkCreate).toHaveBeenCalledTimes(1);
    const paymentLinkCalls = mockStripePaymentLinkCreate.mock
      .calls as unknown as Array<[unknown, unknown]>;
    const [paymentLinkPayload, requestOptions] = paymentLinkCalls[0] as [
      {
        line_items: Array<{ price: string; quantity: number }>;
        restrictions: { completed_sessions: { limit: number } };
        metadata: Record<string, string>;
        payment_intent_data: { metadata: Record<string, string> };
        after_completion: { type: string; redirect: { url: string } };
      },
      { idempotencyKey: string },
    ];

    expect(paymentLinkPayload.line_items).toEqual([
      { price: 'price_1UlzbXJKSqr8gbEaaSDsRPTL', quantity: 1 },
    ]);
    expect(paymentLinkPayload.restrictions.completed_sessions.limit).toBe(1);
    expect(paymentLinkPayload.metadata.app).toBe('treinador-ruan-business');
    expect(paymentLinkPayload.metadata.localCustomerId).toBe('customer-1');
    expect(paymentLinkPayload.metadata.productCode).toBe('TREINO-ESSENCIAL');
    expect(paymentLinkPayload.metadata.orderId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(paymentLinkPayload.payment_intent_data.metadata).toEqual(
      paymentLinkPayload.metadata,
    );
    expect(paymentLinkPayload.after_completion.type).toBe('redirect');

    const redirectUrl = new URL(
      paymentLinkPayload.after_completion.redirect.url,
    );
    expect(redirectUrl.origin + redirectUrl.pathname).toBe(
      'https://wa.me/5511999999999',
    );
    const message = redirectUrl.searchParams.get('text') ?? '';
    expect(message).toContain('[TR-ACCESS:');
    expect(message).toContain('Treinador Ruan');
    expect(requestOptions.idempotencyKey).toBe(
      'payment-link:d5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );

    const orderUpdateCalls = prisma.order.update.mock.calls as unknown as Array<
      [unknown]
    >;
    const orderUpdate = orderUpdateCalls[0][0] as {
      where: { id: string };
      data: { providerOrderId: string };
    };
    expect(orderUpdate.where.id).toBe(result.orderReference);
    expect(orderUpdate.data.providerOrderId).toBe('plink_test_123');
  });

  it('redirects Payment Link buyers to the hosted triage page when a provider subdomain is configured', async () => {
    configValues.STRIPE_CHECKOUT_MODE = 'payment_link';
    configValues.CHECKOUT_PUBLIC_URL = 'https://treinador-ruan.vercel.app/';
    service = new CheckoutService(prisma as never, config);

    await service.createSession(
      input,
      undefined,
      'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );

    const paymentLinkCalls = mockStripePaymentLinkCreate.mock
      .calls as unknown as Array<[Record<string, unknown>, unknown]>;
    const payload = paymentLinkCalls[0][0];
    const afterCompletion = payload.after_completion as {
      redirect: { url: string };
    };
    expect(afterCompletion.redirect.url).toBe(
      'https://treinador-ruan.vercel.app/checkout-success?session_id={CHECKOUT_SESSION_ID}',
    );
  });

  it('reuses an active Payment Link for an idempotent retry', async () => {
    configValues.STRIPE_CHECKOUT_MODE = 'payment_link';
    const fingerprintKey = createHmac(
      'sha256',
      'test-secret-for-checkout-fingerprint-at-least-32-chars',
    )
      .update('checkout-request-fingerprint:v1')
      .digest();
    const fingerprint = createHmac('sha256', fingerprintKey)
      .update(
        JSON.stringify({
          name: 'Cliente Teste',
          email: 'cliente@example.com',
          phone: '+5531999999999',
          productCode: 'TREINO-ESSENCIAL',
          whatsappConsent: true,
          marketingConsent: false,
          leadId: null,
          countryCode: 'BR',
        }),
      )
      .digest('hex');
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'order-existing',
      customerId: 'customer-1',
      providerOrderId: 'plink_existing',
      status: 'PENDING',
      checkoutRequestFingerprint: fingerprint,
    });

    await expect(
      service.createSession(
        input,
        undefined,
        'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
      ),
    ).resolves.toEqual({
      checkoutUrl: 'https://buy.stripe.com/test_123',
      orderReference: 'order-existing',
    });

    expect(mockStripePaymentLinkRetrieve).toHaveBeenCalledWith(
      'plink_existing',
    );
    expect(mockStripePaymentLinkCreate).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps the order pending and maps Stripe errors to a safe retryable response', async () => {
    const stripeError = new Error('Stripe unavailable with internal details');
    mockStripeCreate.mockRejectedValue(stripeError);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(prisma.order.updateMany).not.toHaveBeenCalled();
    expect(prisma.order.update).not.toHaveBeenCalled();
  });

  it('keeps the pending order recoverable when persisting the Stripe session reference fails', async () => {
    const persistenceError = new Error('Database write failed');
    prisma.order.update.mockRejectedValue(persistenceError);

    await expect(service.createSession(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(prisma.order.updateMany).not.toHaveBeenCalled();
  });

  it('creates Consultoria subscription checkout with upgrade coupon and discounted first month', async () => {
    prisma.product.findFirst.mockResolvedValue({
      ...product,
      code: 'CONSULTORIA-ACOMPANHADA',
      name: 'Consultoria Acompanhada',
      billingType: 'RECURRING',
      billingInterval: 'MONTHLY',
    });
    prisma.customer.findUnique.mockResolvedValue({ id: 'customer-1' });
    prisma.order.findFirst
      .mockResolvedValueOnce({ id: 'essential-order' })
      .mockResolvedValueOnce(null);
    await service.createSession(
      {
        ...input,
        productCode: 'CONSULTORIA-ACOMPANHADA',
        applyUpgradeCoupon: true,
      },
      { clientUserAgent: null },
      'c7f0a63d-88a0-4b9e-9e3a-12a1d11b8a10',
    );
    const payload = mockStripeCreate.mock.calls[0][0] as {
      mode?: string;
      discounts?: Array<{ coupon: string }>;
      subscription_data?: { metadata?: Record<string, string> };
      payment_intent_data?: unknown;
    };
    expect(payload.mode).toBe('subscription');
    expect(payload.discounts).toEqual([{ coupon: '3OBXzbt7' }]);
    expect(payload.subscription_data?.metadata?.productCode).toBe(
      'CONSULTORIA-ACOMPANHADA',
    );
    expect(payload.payment_intent_data).toBeUndefined();
    const orderData = (
        tx.order.create.mock.calls as unknown as Array<
          [{ data: Record<string, unknown> }]
        >
      )[0][0].data;
    expect(orderData.total).toBe('149.10');
    expect(orderData.listAmount).toBe('197.00');
    expect(orderData.discountAmount).toBe('47.90');
    expect(orderData.couponId).toBe('3OBXzbt7');
  });

  it('denies upgrade coupon without paid Essencial in same market', async () => {
    prisma.product.findFirst.mockResolvedValue({
      ...product,
      code: 'CONSULTORIA-ACOMPANHADA',
      billingType: 'RECURRING',
    });
    await expect(
      service.createSession(
        {
          ...input,
          productCode: 'CONSULTORIA-ACOMPANHADA',
          applyUpgradeCoupon: true,
        },
        { clientUserAgent: null },
        'd7f0a63d-88a0-4b9e-9e3a-12a1d11b8a10',
      ),
    ).rejects.toThrow('Cupom de upgrade');
    expect(mockStripeCreate).not.toHaveBeenCalled();
  });

  it('refuses Consultoria checkout at capacity 20', async () => {
    prisma.product.findFirst.mockResolvedValue({
      ...product,
      code: 'CONSULTORIA-ACOMPANHADA',
      billingType: 'RECURRING',
    });
    prisma.stripeSubscription.count.mockResolvedValue(20);
    await expect(
      service.createSession(
        { ...input, productCode: 'CONSULTORIA-ACOMPANHADA' },
        { clientUserAgent: null },
        'e7f0a63d-88a0-4b9e-9e3a-12a1d11b8a10',
      ),
    ).rejects.toThrow('lista de espera');
  });
});
