import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, ProductBillingType } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { IntegrationConfigService } from '../../integrations/application/integration-config.service';
import { StudentRetentionService } from '../../student-retention/application/student-retention.service';

describe('StripeWebhookService', () => {
  const prisma = {} as PrismaService;

  it('rejects invalid webhook signatures before touching persistence', async () => {
    const config = {
      get: (key: string) =>
        ({
          STRIPE_SECRET_KEY: 'sk_test_unit_test_key',
          STRIPE_WEBHOOK_SECRET: 'whsec_unit_test_secret',
        })[key],
    } as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    await expect(
      service.handle(Buffer.from('{"id":"evt_fake"}'), 'invalid'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects empty raw body before processing', async () => {
    const config = {
      get: (key: string) =>
        ({
          STRIPE_SECRET_KEY: 'sk_test_unit_test_key',
          STRIPE_WEBHOOK_SECRET: 'whsec_unit_test_secret',
        })[key],
    } as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    await expect(service.handle(Buffer.alloc(0), 'sig')).rejects.toThrow(
      'Payload bruto ou assinatura do webhook Stripe ausente.',
    );
  });

  it('rejects empty signature header before processing', async () => {
    const config = {
      get: (key: string) =>
        ({
          STRIPE_SECRET_KEY: 'sk_test_unit_test_key',
          STRIPE_WEBHOOK_SECRET: 'whsec_unit_test_secret',
        })[key],
    } as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    await expect(service.handle(Buffer.from('{}'), '   ')).rejects.toThrow(
      'Payload bruto ou assinatura do webhook Stripe ausente.',
    );
  });

  it('rejects expired webhook signatures to prevent replay attacks', async () => {
    const config = {
      get: (key: string) =>
        ({
          STRIPE_SECRET_KEY: 'sk_test_unit_test_key',
          STRIPE_WEBHOOK_SECRET: 'whsec_unit_test_secret',
        })[key],
    } as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const mockStripe = service['stripe'] as unknown as {
      webhooks: {
        constructEvent: (
          payload: Buffer,
          header: string,
          secret: string,
          tolerance?: number,
        ) => unknown;
      };
    };
    jest
      .spyOn(mockStripe.webhooks, 'constructEvent')
      .mockImplementationOnce(() => {
        throw new Error('Timestamp outside the tolerance zone (123456789)');
      });

    await expect(
      service.handle(Buffer.from('{"id":"evt_replay"}'), 't=1000,v1=abc'),
    ).rejects.toThrow(
      'Assinatura do webhook Stripe expirada (proteção anti-replay).',
    );
  });

  it('resolves Stripe credentials dynamically via IntegrationConfigService when available', async () => {
    const emptyConfig = { get: () => undefined } as unknown as ConfigService;
    const resolveRuntimeIntegrationMock = jest.fn().mockResolvedValue({
      integration: { config: { environment: 'sandbox' } },
      decryptedSecrets: {
        secretKey: 'sk_test_dynamic_from_hub',
        webhookSecret: 'whsec_dynamic_from_hub',
      },
    });
    const mockIntegrationConfigs = {
      resolveRuntimeIntegration: resolveRuntimeIntegrationMock,
    } as unknown as IntegrationConfigService;
    const service = new StripeWebhookService(
      prisma,
      emptyConfig,
      undefined,
      mockIntegrationConfigs,
    );

    // Call resolveStripeRuntime to verify dynamic loading
    const runtimeInvoker = service as unknown as {
      resolveStripeRuntime: () => Promise<{
        stripe: unknown;
        webhookSecret: string;
      }>;
    };
    const runtime = await runtimeInvoker.resolveStripeRuntime();
    expect(runtime.stripe).toBeDefined();
    expect(runtime.webhookSecret).toBe('whsec_dynamic_from_hub');
    expect(resolveRuntimeIntegrationMock).toHaveBeenCalledWith(
      'default',
      'STRIPE',
      'stripe',
    );
  });

  it('does not crash application startup when Stripe credentials are not configured', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    await expect(
      service.handle(Buffer.from('{}'), 'sig'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('cancels a pending order after an asynchronous payment failure', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'cs_test_1',
          status: 'PENDING',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['failAsyncCheckout'](tx, {
      id: 'cs_test_1',
      metadata: { orderId: 'order-1' },
    });
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-1', status: 'PENDING' },
      data: { status: 'CANCELED' },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('immediately revokes subscription access when an early fraud warning is processed', async () => {
    const paidThrough = new Date(Date.now() + 86400000);
    const tx = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      stripeSubscription: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            customerId: 'customer-1',
            stripePriceId: 'price-club',
            status: 'active',
            paidThrough,
          })
          .mockResolvedValue({ accessBlockedAt: new Date() }),
        update: jest.fn().mockResolvedValue({}),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-product',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          whatsappMarketingConsentAt: null,
          whatsappMarketingOptOutAt: null,
        }),
      },
      whatsAppAccess: { upsert: jest.fn().mockResolvedValue({}) },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(database, config);

    await expect(
      service['processEvent'](
        {
          id: 'evt_risk_1',
          type: 'radar.early_fraud_warning.created',
          data: { object: { id: 'issuing_ew_1' } },
        } as never,
        {
          customerId: null,
          subscriptionId: 'sub_risk_1',
          orderId: null,
          shouldBlock: true,
        },
      ),
    ).resolves.toEqual({ received: true });

    expect(tx.stripeSubscription.update).toHaveBeenCalledWith({
      where: { stripeSubscriptionId: 'sub_risk_1' },
      data: {
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        accessBlockedAt: expect.any(Date),
        accessBlockReason: 'radar.early_fraud_warning.created',
      },
    });
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ status: 'ACTIVE' }),
        data: { status: 'REVOKED' },
      }),
    );
    expect(tx.whatsAppAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({ status: 'BLOCKED' }),
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        update: expect.objectContaining({ status: 'BLOCKED' }),
      }),
    );
    expect(tx.webhookEvent.update).toHaveBeenCalledTimes(1);
  });
  it('marks a paid order from its unique Payment Link as PAID and starts its Journey', async () => {
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'plink_test_1',
          status: 'PENDING',
          customerId: 'customer-1',
          leadId: null,
          total: 29.9,
          currency: 'USD',
          items: [{ id: 'item-1' }],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      customer: { findUnique: jest.fn().mockResolvedValue(null) },
      journey: { upsert: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      metaLeadEvent: { upsert: jest.fn() },
    };
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_test_payment_link_session',
        payment_status: 'paid',
        amount_total: 2990,
        currency: 'usd',
        payment_link: 'plink_test_1',
        metadata: {
          orderId: 'order-1',
          product_code: 'TREINO-ESSENCIAL',
          base_currency: 'USD',
          base_amount_minor: '2990',
          protocol_expiration: 'none',
          support_days: '15',
          support_scope: 'simple_questions',
          upgrade_credit: 'none',
          localCustomerId: 'customer-1',
        },
      } as never,
    );

    const orderUpdateCalls = tx.order.update.mock.calls as unknown as Array<
      [unknown]
    >;
    const updateArgs = orderUpdateCalls[0][0] as {
      where: { id: string };
      data: { status: string; providerOrderId: string; paidAt: Date };
    };
    expect(updateArgs.where.id).toBe('order-1');
    expect(updateArgs.data.status).toBe('PAID');
    expect(updateArgs.data.providerOrderId).toBe(
      'cs_test_payment_link_session',
    );
    expect(updateArgs.data.paidAt).toBeInstanceOf(Date);
    expect(tx.journey.upsert).toHaveBeenCalledWith({
      where: { orderId: 'order-1' },
      create: {
        orderId: 'order-1',
        customerId: 'customer-1',
        status: 'PENDING',
      },
      update: {},
    });
  });

  it('does not mark a Payment Link order PAID when amount or currency differs', async () => {
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'plink_test_1',
          status: 'PENDING',
          customerId: 'customer-1',
          leadId: null,
          total: 29.9,
          currency: 'USD',
          items: [{ id: 'item-1' }],
        }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new StripeWebhookService(prisma, {
      get: () => undefined,
    } as unknown as ConfigService);

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_test_wrong_amount',
        payment_status: 'paid',
        amount_total: 100,
        currency: 'usd',
        payment_link: 'plink_test_1',
        metadata: { orderId: 'order-1' },
      } as never,
    );

    expect(tx.order.update).not.toHaveBeenCalled();
    const auditCalls = tx.auditLog.create.mock.calls as unknown as Array<
      [unknown]
    >;
    const auditArgs = auditCalls[0][0] as {
      data: { action: string; entityId: string };
    };
    expect(auditArgs.data.action).toBe('CHECKOUT_AMOUNT_CURRENCY_MISMATCH');
    expect(auditArgs.data.entityId).toBe('order-1');
  });

  it('keeps a Payment Link order pending after an expired or failed session so the link can be retried', async () => {
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'plink_test_1',
          status: 'PENDING',
        }),
        updateMany: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new StripeWebhookService(prisma, {
      get: () => undefined,
    } as unknown as ConfigService);

    await service['failAsyncCheckout'](
      tx as never,
      {
        id: 'cs_test_abandoned',
        payment_link: 'plink_test_1',
        metadata: { orderId: 'order-1' },
      } as never,
      'CHECKOUT_SESSION_EXPIRED',
    );

    expect(tx.order.updateMany).not.toHaveBeenCalled();
    const auditCalls = tx.auditLog.create.mock.calls as unknown as Array<
      [unknown]
    >;
    const auditArgs = auditCalls[0][0] as {
      data: { action: string };
    };
    expect(auditArgs.data.action).toBe(
      'PAYMENT_LINK_SESSION_RETRYABLE_FAILURE',
    );
  });

  it('does not cancel an order when the failed Stripe session does not match', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'cs_expected',
          status: 'PENDING',
        }),
        updateMany: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['failAsyncCheckout'](tx, {
      id: 'cs_other',
      metadata: { orderId: 'order-1' },
    });
    expect(tx.order.updateMany).not.toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('restores recurring product access only for an active paid subscription', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({ accessBlockedAt: null }),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-id',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['syncRecurringProductEntitlements'](
      tx,
      'customer-1',
      'price-club',
      'sub-club',
      'active',
      new Date(Date.now() + 86400000),
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        productId: 'club-id',
        source: 'CLUB_TRAIL',
        status: 'REVOKED',
      },
      data: { status: 'ACTIVE' },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('preserves recurring product access after cancellation while the paid period is valid', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({ accessBlockedAt: null }),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-id',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['syncRecurringProductEntitlements'](
      tx,
      'customer-1',
      'price-club',
      'sub-club',
      'canceled',
      new Date(Date.now() + 86400000),
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        productId: 'club-id',
        source: 'CLUB_TRAIL',
        status: 'REVOKED',
      },
      data: { status: 'ACTIVE' },
    });
  });

  it('revokes recurring product access after the paid period ends', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({ accessBlockedAt: null }),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'premium-id',
          code: 'CONSULTORIA-PREMIUM',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['syncRecurringProductEntitlements'](
      tx,
      'customer-2',
      'price-premium',
      'sub-premium',
      'canceled',
      new Date(Date.now() - 86400000),
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-2',
        productId: 'premium-id',
        source: 'PREMIUM_MANUAL',
        status: 'ACTIVE',
      },
      data: { status: 'REVOKED' },
    });
  });

  it('keeps recurring access revoked after later active subscription syncs when a refund/dispute block exists', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ accessBlockedAt: new Date() }),
      },
      product: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'club-id', code: 'CLUBE-TREINADOR-RUAN' }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['syncRecurringProductEntitlements'](
      tx,
      'customer-1',
      'price-club',
      'sub-blocked',
      'active',
      new Date(Date.now() + 86400000),
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        productId: 'club-id',
        source: 'CLUB_TRAIL',
        status: 'ACTIVE',
      },
      data: { status: 'REVOKED' },
    });
  });
  it('revokes only the refunded customer protocol access and cancels the related journey', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          customerId: 'customer-1',
          status: 'PAID',
          items: [{ productId: 'product-1' }],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      journey: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['revokeOrderEntitlements'](
      tx,
      'order-1',
      'REFUNDED',
      'charge.refunded',
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        productId: { in: ['product-1'] },
        status: 'ACTIVE',
        source: 'ESSENTIAL_PURCHASE',
      },
      data: { status: 'REVOKED' },
    });
    expect(tx.journey.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { orderId: 'order-1', status: { in: ['PENDING', 'ACTIVE'] } },
        data: { status: 'CANCELED' },
      }),
    );
  });

  it('cancels student retention check-ins when order is refunded or charged back', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const mockRetention = {
      cancelCheckInsForOrder: jest.fn().mockResolvedValue(3),
    };
    const service = new StripeWebhookService(
      prisma,
      config,
      undefined,
      undefined,
      undefined,
      mockRetention as unknown as StudentRetentionService,
    );
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-retention-cancel',
          customerId: 'customer-1',
          status: 'PAID',
          items: [{ productId: 'product-1' }],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      journey: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await service['revokeOrderEntitlements'](
      tx as unknown as Prisma.TransactionClient,
      'order-retention-cancel',
      'REFUNDED',
      'charge.refunded',
    );

    expect(mockRetention.cancelCheckInsForOrder).toHaveBeenCalledWith(
      tx,
      'order-retention-cancel',
      'Estorno Stripe',
    );

    await service['revokeOrderEntitlements'](
      tx as unknown as Prisma.TransactionClient,
      'order-retention-cancel',
      'CHARGEBACK',
      'charge.dispute.created',
    );

    expect(mockRetention.cancelCheckInsForOrder).toHaveBeenCalledWith(
      tx,
      'order-retention-cancel',
      'Disputa/Chargeback Stripe',
    );
  });

  it('revokes recurring subscription access for a dispute', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          customerId: 'customer-3',
          stripePriceId: 'price-club',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-product',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    await service['revokeSubscriptionEntitlements'](
      tx,
      'sub_123',
      'CHARGEBACK',
      'charge.dispute.created',
    );
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-3',
        productId: 'club-product',
        source: 'CLUB_TRAIL',
        status: 'ACTIVE',
      },
      data: { status: 'REVOKED' },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('does not attempt a risk block when the subscription is not mapped locally', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    };

    await service['markSubscriptionRiskBlocked'](
      tx,
      'sub_missing',
      'radar.early_fraud_warning.created',
    );

    expect(tx.stripeSubscription.update).not.toHaveBeenCalled();
  });
  it('does not revoke recurring access when subscription price is missing', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new StripeWebhookService(prisma, config);
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          customerId: 'customer-3',
          stripePriceId: null,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      product: { findFirst: jest.fn() },
      customerProtocolAccess: { updateMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    await service['revokeSubscriptionEntitlements'](
      tx,
      'sub_unmapped',
      'REFUNDED',
      'charge.refunded',
    );
    expect(tx.stripeSubscription.update).toHaveBeenCalledWith({
      where: { stripeSubscriptionId: 'sub_unmapped' },
      data: {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        accessBlockedAt: expect.any(Date),
        accessBlockReason: 'charge.refunded',
      },
    });
    expect(tx.product.findFirst).not.toHaveBeenCalled();
    expect(tx.customerProtocolAccess.updateMany).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
});

describe('StripeWebhookService event transaction orchestration', () => {
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new StripeWebhookService({} as PrismaService, config);

  it('persists and marks an unhandled Stripe event as processed', async () => {
    const tx = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await expect(
      eventService['processEvent'](
        {
          id: 'evt_unhandled',
          type: 'customer.created',
          data: { object: { id: 'cus_1' } },
        } as never,
        null,
      ),
    ).resolves.toEqual({ received: true });

    expect(tx.webhookEvent.create).toHaveBeenCalledWith({
      data: {
        provider: 'stripe',
        providerEventId: 'evt_unhandled',
        eventType: 'customer.created',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        payload: expect.objectContaining({
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          event: expect.objectContaining({ id: 'evt_unhandled' }),
        }),
        status: 'PROCESSING',
      },
    });
    expect(tx.webhookEvent.update).toHaveBeenCalledWith({
      where: {
        provider_providerEventId: {
          provider: 'stripe',
          providerEventId: 'evt_unhandled',
        },
      },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        processedAt: expect.any(Date),
      }),
    });
  });

  it('returns duplicate without mutating persistence when the event already exists', async () => {
    const tx = {
      webhookEvent: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'existing-event', processedAt: new Date() }),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await expect(
      eventService['processEvent'](
        {
          id: 'evt_duplicate',
          type: 'customer.created',
          data: { object: { id: 'cus_1' } },
        } as never,
        null,
      ),
    ).resolves.toEqual({ received: true, duplicate: true });

    expect(tx.webhookEvent.create).not.toHaveBeenCalled();
    expect(tx.webhookEvent.update).not.toHaveBeenCalled();
  });

  it('acknowledges a concurrent duplicate only when that exact Stripe event exists', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: 'unit-test',
      },
    );
    const findCommittedEvent = jest
      .fn()
      .mockResolvedValue({ id: 'committed-event', processedAt: new Date() });
    const database = {
      $transaction: jest.fn().mockRejectedValue(uniqueError),
      webhookEvent: { findUnique: findCommittedEvent },
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await expect(
      eventService['processEvent'](
        {
          id: 'evt_concurrent_duplicate',
          type: 'customer.created',
          data: { object: { id: 'cus_1' } },
        } as never,
        null,
      ),
    ).resolves.toEqual({ received: true, duplicate: true });

    expect(findCommittedEvent).toHaveBeenCalledWith({
      where: {
        provider_providerEventId: {
          provider: 'stripe',
          providerEventId: 'evt_concurrent_duplicate',
        },
      },
      select: { id: true, processedAt: true },
    });
  });

  it('does not acknowledge an unprocessed queue row after an unrelated unique conflict', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: 'unit-test',
      },
    );
    const database = {
      $transaction: jest.fn().mockRejectedValue(uniqueError),
      webhookEvent: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'queued-event', processedAt: null }),
      },
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);
    await expect(
      eventService['processEvent'](
        {
          id: 'evt_pending',
          type: 'customer.created',
          data: { object: { id: 'cus_1' } },
        } as never,
        null,
      ),
    ).rejects.toBe(uniqueError);
  });

  it('does not misclassify unrelated unique-constraint failures as duplicate webhooks', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: 'unit-test',
      },
    );
    const database = {
      $transaction: jest.fn().mockRejectedValue(uniqueError),
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await expect(
      eventService['processEvent'](
        {
          id: 'evt_not_committed',
          type: 'customer.created',
          data: { object: { id: 'cus_1' } },
        } as never,
        null,
      ),
    ).rejects.toBe(uniqueError);
  });

  it('blocks WhatsApp access for a full refund when a Stripe customer is linked', async () => {
    const tx = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      customer: {
        findFirst: jest.fn().mockResolvedValue({ id: 'customer-1' }),
      },
      whatsAppAccess: { upsert: jest.fn().mockResolvedValue({}) },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await eventService['processEvent'](
      {
        id: 'evt_refund_full',
        type: 'charge.refunded',
        data: { object: { id: 'ch_full' } },
      } as never,
      {
        customerId: 'cus_1',
        subscriptionId: null,
        orderId: null,
        shouldBlock: true,
      },
    );

    expect(tx.whatsAppAccess.upsert).toHaveBeenCalledWith({
      where: { customerId: 'customer-1' },
      create: {
        customerId: 'customer-1',
        status: 'BLOCKED',
        reason: 'charge.refunded',
      },
      update: { status: 'BLOCKED', reason: 'charge.refunded' },
    });
  });

  it('audits a partial refund without revoking order entitlements or blocking WhatsApp', async () => {
    const auditCreate = jest.fn().mockResolvedValue({});
    const tx = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'event-partial' }),
        update: jest.fn().mockResolvedValue({}),
      },
      auditLog: { create: auditCreate },
      customer: { findFirst: jest.fn() },
      whatsAppAccess: { upsert: jest.fn() },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await eventService['processEvent'](
      {
        id: 'evt_partial_audit',
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_partial_audit',
            amount: 1000,
            amount_refunded: 300,
            currency: 'brl',
          },
        },
      } as never,
      {
        customerId: 'cus_1',
        subscriptionId: null,
        orderId: 'order-partial',
        orderMatchesCharge: true,
        shouldBlock: false,
      },
    );

    expect(auditCreate).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'ORDER_PARTIALLY_REFUNDED_NO_ACCESS_REVOCATION',
        entityType: 'ORDER',
        entityId: 'order-partial',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        metadata: expect.objectContaining({
          stripeEventId: 'evt_partial_audit',
          originalAmountMinor: 1000,
          refundedAmountMinor: 300,
          currency: 'BRL',
        }),
      }),
    });
    expect(tx.customer.findFirst).not.toHaveBeenCalled();
    expect(tx.whatsAppAccess.upsert).not.toHaveBeenCalled();
  });

  it('does not block WhatsApp access for a partial refund', async () => {
    const tx = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      customer: { findFirst: jest.fn() },
      whatsAppAccess: { upsert: jest.fn() },
    };
    const database = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;
    const eventService = new StripeWebhookService(database, config);

    await eventService['processEvent'](
      {
        id: 'evt_refund_partial',
        type: 'charge.refunded',
        data: { object: { id: 'ch_partial' } },
      } as never,
      {
        customerId: 'cus_1',
        subscriptionId: null,
        orderId: null,
        shouldBlock: false,
      },
    );

    expect(tx.customer.findFirst).not.toHaveBeenCalled();
    expect(tx.whatsAppAccess.upsert).not.toHaveBeenCalled();
  });

  it('resolves a customer by local metadata and attaches the Stripe customer ID atomically', async () => {
    const linkedCustomer = { id: 'customer-1', stripeCustomerId: 'cus_new' };
    const tx = {
      customer: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'customer-1', stripeCustomerId: null })
          .mockResolvedValueOnce(linkedCustomer),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    await expect(
      service['findCustomer'](tx as never, 'cus_new', 'customer-1'),
    ).resolves.toEqual(linkedCustomer);

    expect(tx.customer.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'customer-1',
        OR: [{ stripeCustomerId: null }, { stripeCustomerId: 'cus_new' }],
      },
      data: { stripeCustomerId: 'cus_new' },
    });
  });

  it('refuses to replace a different Stripe customer already linked locally', async () => {
    const tx = {
      customer: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'customer-1',
            stripeCustomerId: 'cus_existing',
          }),
        updateMany: jest.fn(),
      },
    };

    await expect(
      service['findCustomer'](tx as never, 'cus_new', 'customer-1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(tx.customer.updateMany).not.toHaveBeenCalled();
  });

  it('fails safely when another webhook wins the customer-link race', async () => {
    const tx = {
      customer: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'customer-1', stripeCustomerId: null })
          .mockResolvedValueOnce({
            id: 'customer-1',
            stripeCustomerId: 'cus_race_winner',
          }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    await expect(
      service['findCustomer'](tx as never, 'cus_race_loser', 'customer-1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(tx.customer.updateMany).toHaveBeenCalledTimes(1);
  });

  it('returns null when no local customer can be resolved', async () => {
    const tx = {
      customer: {
        findUnique: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
      },
    };

    await expect(
      service['findCustomer'](tx as never, 'cus_missing', 'customer_missing'),
    ).resolves.toBeNull();
    expect(tx.customer.updateMany).not.toHaveBeenCalled();
  });

  it.each(['PAID', 'CANCELED', 'REFUNDED', 'CHARGEBACK'])(
    'does not complete an order already in terminal state %s',
    async (status) => {
      const tx = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'order-1',
            provider: 'stripe',
            providerOrderId: 'cs_1',
            status,
            customerId: 'customer-1',
            items: [],
          }),
          update: jest.fn(),
        },
        journey: { upsert: jest.fn() },
        auditLog: { create: jest.fn() },
      };

      await service['completeCheckout'](
        tx as never,
        {
          id: 'cs_1',
          payment_status: 'paid',
          metadata: { orderId: 'order-1' },
        } as never,
      );

      expect(tx.order.update).not.toHaveBeenCalled();
      expect(tx.journey.upsert).not.toHaveBeenCalled();
      expect(tx.auditLog.create).not.toHaveBeenCalled();
    },
  );
});
describe('StripeWebhookService risk context and Stripe payload parsing', () => {
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new StripeWebhookService({} as PrismaService, config);

  it('blocks access only when a refund is complete', async () => {
    const fullRefund = await service['resolveRiskContext']({
      id: 'evt_full_refund',
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_full',
          amount: 1000,
          amount_refunded: 1000,
          refunded: true,
          customer: 'cus_1',
          payment_intent: null,
          invoice: null,
        },
      },
    } as never);

    const partialRefund = await service['resolveRiskContext']({
      id: 'evt_partial_refund',
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_partial',
          amount: 1000,
          amount_refunded: 300,
          refunded: true,
          customer: 'cus_1',
          payment_intent: null,
          invoice: null,
        },
      },
    } as never);

    expect(fullRefund).toEqual({
      customerId: 'cus_1',
      subscriptionId: null,
      orderId: null,
      orderMatchesCharge: true,
      shouldBlock: true,
    });
    expect(partialRefund).toEqual({
      customerId: 'cus_1',
      subscriptionId: null,
      orderId: null,
      orderMatchesCharge: true,
      shouldBlock: false,
    });
  });

  it.each([
    { total: '20.00', currency: 'BRL', amount: 1000, currencyOnCharge: 'brl' },
    { total: '10.00', currency: 'USD', amount: 1000, currencyOnCharge: 'brl' },
  ])(
    'does not revoke an order when the full refund amount or currency does not match',
    async (input) => {
      const database = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            total: input.total,
            currency: input.currency,
          }),
        },
      } as unknown as PrismaService;
      const eventService = new StripeWebhookService(database, config);
      const stripe = {
        paymentIntents: {
          retrieve: jest
            .fn()
            .mockResolvedValue({ metadata: { orderId: 'order-1' } }),
        },
        invoices: { retrieve: jest.fn() },
      };
      eventService['getStripeClient'] = jest
        .fn()
        .mockResolvedValue(stripe) as never;

      const result = await eventService['resolveRiskContext']({
        id: 'evt_refund_mismatch',
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_mismatch',
            amount: input.amount,
            amount_refunded: input.amount,
            refunded: true,
            currency: input.currencyOnCharge,
            customer: 'cus_1',
            payment_intent: 'pi_1',
            invoice: null,
          },
        },
      } as never);

      expect(result?.orderMatchesCharge).toBe(false);
      expect(result?.shouldBlock).toBe(false);
    },
  );

  it('ignores risk event payloads without a resolvable charge reference', async () => {
    await expect(
      service['resolveRiskContext']({
        id: 'evt_no_charge',
        type: 'charge.dispute.created',
        data: { object: { id: 'dp_1', charge: null } },
      } as never),
    ).resolves.toBeNull();
  });

  it('does not resolve a risk context for unrelated Stripe events', async () => {
    await expect(
      service['resolveRiskContext']({
        id: 'evt_checkout',
        type: 'checkout.session.completed',
        data: { object: { id: 'cs_1' } },
      } as never),
    ).resolves.toBeNull();
  });

  it('reads invoice subscription references from both legacy and current Stripe payload shapes', () => {
    expect(
      service['invoiceSubscriptionId']({ subscription: 'sub_legacy' } as never),
    ).toBe('sub_legacy');
    expect(
      service['invoiceSubscriptionId']({
        parent: {
          subscription_details: { subscription: { id: 'sub_current' } },
        },
      } as never),
    ).toBe('sub_current');
    expect(service['invoiceSubscriptionId']({} as never)).toBeNull();
  });

  it('uses the latest invoice line period end as the paid-through date', () => {
    expect(
      service['invoicePaidThrough']({
        lines: {
          data: [
            { period: { end: 100 } },
            { period: { end: 300 } },
            { period: { end: 0 } },
          ],
        },
      } as never),
    ).toEqual(new Date(300000));
    expect(
      service['invoicePaidThrough']({ lines: { data: [] } } as never),
    ).toBeNull();
  });

  it('safely reads Stripe IDs and finite numeric values', () => {
    expect(service['readId']('cus_1')).toBe('cus_1');
    expect(service['readId']({ id: 'cus_2' })).toBe('cus_2');
    expect(service['readId']({ id: 12 })).toBeNull();
    expect(service['readId'](null)).toBeNull();
    expect(service['readNumber'](42)).toBe(42);
    expect(service['readNumber'](Number.NaN)).toBeNull();
    expect(service['readNumber']('42')).toBeNull();
  });
});
describe('StripeWebhookService subscription and checkout lifecycle', () => {
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new StripeWebhookService({} as PrismaService, config);

  function createFailedInvoiceTransaction(paidThrough: Date) {
    const subscription = {
      id: 'local-subscription-1',
      customerId: 'customer-1',
      stripePriceId: 'price-club',
      stripeSubscriptionId: 'sub_1',
      currentPeriodEnd: paidThrough,
      paidThrough,
    };
    const tx = {
      stripeSubscription: {
        findUnique: jest
          .fn()
          .mockImplementation((args: { select?: object }) =>
            args.select ? { accessBlockedAt: null } : subscription,
          ),
        update: jest.fn().mockResolvedValue({}),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-product',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          whatsappMarketingConsentAt: null,
          whatsappMarketingOptOutAt: null,
        }),
      },
      whatsAppAccess: { upsert: jest.fn().mockResolvedValue({}) },
    };
    return tx;
  }

  it('synchronizes a Stripe subscription and refreshes access for the linked customer', async () => {
    const periodEnd = Math.floor(Date.now() / 1000) + 86400;
    const customer = { id: 'customer-1' };
    const tx = {
      customer: {
        findUnique: jest.fn().mockImplementation((args: { where: object }) =>
          'stripeCustomerId' in args.where
            ? customer
            : {
                whatsappMarketingConsentAt: null,
                whatsappMarketingOptOutAt: null,
              },
        ),
      },
      stripeSubscription: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ accessBlockedAt: null }),
        upsert: jest.fn().mockResolvedValue({}),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-product',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      whatsAppAccess: { upsert: jest.fn().mockResolvedValue({}) },
    };

    await service['syncSubscription'](
      tx as never,
      {
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        metadata: {},
        current_period_end: periodEnd,
        latest_invoice: 'in_1',
        cancel_at_period_end: false,
        canceled_at: null,
        items: { data: [{ price: { id: 'price-club' } }] },
      } as never,
    );

    expect(tx.stripeSubscription.upsert).toHaveBeenCalledWith({
      where: { stripeSubscriptionId: 'sub_1' },
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      create: expect.objectContaining({
        stripeSubscriptionId: 'sub_1',
        customerId: 'customer-1',
        stripePriceId: 'price-club',
        status: 'active',
        currentPeriodEnd: new Date(periodEnd * 1000),
        paidThrough: new Date(periodEnd * 1000),
        latestInvoiceId: 'in_1',
      }),
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      update: expect.objectContaining({
        customerId: 'customer-1',
        status: 'active',
      }),
    });
    expect(tx.whatsAppAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({ status: 'ACTIVE' }),
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        update: expect.objectContaining({ status: 'ACTIVE' }),
      }),
    );
  });

  it('marks a paid invoice active and advances the paid-through period', async () => {
    const paidThrough = Math.floor(Date.now() / 1000) + 30 * 86400;
    const tx = {
      stripeSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'local-subscription-1',
          customerId: 'customer-1',
          stripePriceId: 'price-club',
          stripeSubscriptionId: 'sub_1',
          currentPeriodEnd: new Date(0),
          paidThrough: new Date(0),
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'club-product',
          code: 'CLUBE-TREINADOR-RUAN',
        }),
      },
      customerProtocolAccess: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          whatsappMarketingConsentAt: null,
          whatsappMarketingOptOutAt: null,
        }),
      },
      whatsAppAccess: { upsert: jest.fn().mockResolvedValue({}) },
    };

    await service['syncPaidInvoice'](
      tx as never,
      {
        id: 'in_paid_1',
        subscription: 'sub_1',
        lines: {
          data: [
            { period: { end: paidThrough - 60 } },
            { period: { end: paidThrough } },
          ],
        },
      } as never,
    );

    expect(tx.stripeSubscription.update).toHaveBeenCalledWith({
      where: { id: 'local-subscription-1' },
      data: {
        status: 'active',
        paidThrough: new Date(paidThrough * 1000),
        latestInvoiceId: 'in_paid_1',
      },
    });
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ status: 'REVOKED' }),
        data: { status: 'ACTIVE' },
      }),
    );
  });

  it('preserves entitlements for a failed invoice while the previously paid period remains valid', async () => {
    const paidThrough = new Date(Date.now() + 86400000);
    const tx = createFailedInvoiceTransaction(paidThrough);

    await service['syncFailedInvoice'](
      tx as never,
      {
        id: 'in_failed_1',
        subscription: 'sub_1',
      } as never,
    );

    expect(tx.stripeSubscription.update).toHaveBeenCalledWith({
      where: { id: 'local-subscription-1' },
      data: { status: 'past_due', latestInvoiceId: 'in_failed_1' },
    });
    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ status: 'REVOKED' }),
        data: { status: 'ACTIVE' },
      }),
    );
    expect(tx.whatsAppAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({ status: 'ACTIVE' }),
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        update: expect.objectContaining({ status: 'ACTIVE' }),
      }),
    );
  });

  it('revokes entitlements for a failed invoice after the paid period has expired', async () => {
    const paidThrough = new Date(Date.now() - 86400000);
    const tx = createFailedInvoiceTransaction(paidThrough);

    await service['syncFailedInvoice'](
      tx as never,
      {
        id: 'in_failed_2',
        subscription: 'sub_1',
      } as never,
    );

    expect(tx.customerProtocolAccess.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ status: 'ACTIVE' }),
        data: { status: 'REVOKED' },
      }),
    );
    expect(tx.whatsAppAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({ status: 'BLOCKED' }),
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        update: expect.objectContaining({ status: 'BLOCKED' }),
      }),
    );
  });

  it('links the Stripe customer to the local customer using the checkout reference', async () => {
    const tx = {
      customer: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'customer-1', stripeCustomerId: null })
          .mockResolvedValueOnce({
            id: 'customer-1',
            stripeCustomerId: 'cus_123',
          }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    await service['linkCheckoutCustomer'](
      tx as never,
      {
        customer: { id: 'cus_123' },
        client_reference_id: 'customer-1',
        metadata: {},
      } as never,
    );

    expect(tx.customer.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'customer-1',
        OR: [{ stripeCustomerId: null }, { stripeCustomerId: 'cus_123' }],
      },
      data: { stripeCustomerId: 'cus_123' },
    });
  });

  it('marks a paid checkout order as paid, creates its journey and writes an audit log', async () => {
    const order = {
      id: 'order-1',
      provider: 'stripe',
      providerOrderId: 'cs_paid_1',
      status: 'PENDING',
      customerId: 'customer-1',
      leadId: 'lead-1',
      total: 89,
      currency: 'USD',
      items: [{ id: 'item-1' }],
    };
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockResolvedValue({}),
      },
      lead: { update: jest.fn().mockResolvedValue({}) },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          metaMarketingConsentAt: new Date('2026-11-24T10:00:00.000Z'),
          metaMarketingOptOutAt: null,
          metaCtwaClid: 'ctwa-click-id',
        }),
      },
      metaLeadEvent: {
        upsert: jest.fn().mockResolvedValue({}),
      },
      journey: { upsert: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_paid_1',
        payment_status: 'paid',
        amount_total: 8900,
        currency: 'usd',
        metadata: {
          orderId: 'order-1',
          product_code: 'CONSULTORIA-ACOMPANHADA',
          base_currency: 'USD',
          base_amount_minor: '8900',
          protocol_expiration: 'none',
          support_days: '15',
          support_scope: 'simple_questions',
          upgrade_credit: 'none',
        },
      } as never,
    );

    const orderUpdateCalls = tx.order.update.mock.calls as unknown as Array<
      [unknown]
    >;
    const updateArgs = orderUpdateCalls[0][0] as {
      where: { id: string };
      data: { status: string; paidAt: Date; providerOrderId: string };
    };
    expect(updateArgs.where.id).toBe('order-1');
    expect(updateArgs.data.status).toBe('PAID');
    expect(updateArgs.data.providerOrderId).toBe('cs_paid_1');
    expect(updateArgs.data.paidAt).toBeInstanceOf(Date);
    expect(tx.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { status: 'CONVERTED' },
    });
    expect(tx.metaLeadEvent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dedupeKey: 'order:order-1:Purchase' },
        // Jest asymmetric matcher typings expose any for the nested create payload.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({
          customerId: 'customer-1',
          eventName: 'Purchase',
          sourceOrderId: 'order-1',
          ctwaClid: 'ctwa-click-id',
          value: 89,
          currency: 'USD',
        }),
        update: {},
      }),
    );
    expect(tx.journey.upsert).toHaveBeenCalledWith({
      where: { orderId: 'order-1' },
      create: {
        orderId: 'order-1',
        customerId: 'customer-1',
        status: 'PENDING',
      },
      update: {},
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'CHECKOUT_PAID',
        entityId: 'order-1',
        metadata: { stripeSessionId: 'cs_paid_1', itemCount: 1 },
      }),
    });
  });

  it('schedules manual lead recovery when a Stripe checkout session expires', async () => {
    const leadFollowUps = {
      scheduleCheckoutRecovery: jest.fn().mockResolvedValue({
        id: 'follow-up-1',
        scheduled: true,
      }),
      cancelPendingForLead: jest.fn(),
    };
    const service = new StripeWebhookService(
      {} as PrismaService,
      { get: () => undefined } as unknown as ConfigService,
      undefined,
      undefined,
      leadFollowUps as never,
    );
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          leadId: 'lead-1',
          provider: 'stripe',
          providerOrderId: 'cs_expired_1',
          status: 'PENDING',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await service['failAsyncCheckout'](
      tx as never,
      {
        id: 'cs_expired_1',
        metadata: { orderId: 'order-1' },
      } as never,
      'CHECKOUT_SESSION_EXPIRED',
    );

    expect(leadFollowUps.scheduleCheckoutRecovery).toHaveBeenCalledWith(
      tx,
      'lead-1',
      'order-1',
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-1', status: 'PENDING' },
      data: { status: 'CANCELED' },
    });
  });

  it('cancels pending follow-ups after Stripe confirms a linked order as paid', async () => {
    const leadFollowUps = {
      scheduleCheckoutRecovery: jest.fn(),
      cancelPendingForLead: jest.fn().mockResolvedValue(1),
    };
    const service = new StripeWebhookService(
      {} as PrismaService,
      { get: () => undefined } as unknown as ConfigService,
      undefined,
      undefined,
      leadFollowUps as never,
    );
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          provider: 'stripe',
          providerOrderId: 'cs_paid_1',
          status: 'PENDING',
          customerId: 'customer-1',
          leadId: 'lead-1',
          total: 29.9,
          currency: 'USD',
          items: [],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      lead: { update: jest.fn().mockResolvedValue({}) },
      customer: { findUnique: jest.fn().mockResolvedValue(null) },
      journey: { upsert: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_paid_1',
        payment_status: 'paid',
        amount_total: 2990,
        currency: 'usd',
        metadata: {
          orderId: 'order-1',
          product_code: 'TREINO-ESSENCIAL',
          base_currency: 'USD',
          base_amount_minor: '2990',
          protocol_expiration: 'none',
          support_days: '15',
          support_scope: 'simple_questions',
          upgrade_credit: 'none',
        },
      } as never,
    );

    expect(leadFollowUps.cancelPendingForLead).toHaveBeenCalledWith(
      tx,
      'lead-1',
    );
  });

  it('does not complete an unpaid checkout session', async () => {
    const tx = {
      order: { findUnique: jest.fn(), update: jest.fn() },
      journey: { upsert: jest.fn() },
      auditLog: { create: jest.fn() },
    };

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_unpaid_1',
        payment_status: 'unpaid',
        metadata: {
          orderId: 'order-1',
          product_code: 'TREINO-ESSENCIAL',
          base_currency: 'USD',
          base_amount_minor: '2990',
          protocol_expiration: 'none',
          support_days: '15',
          support_scope: 'simple_questions',
          upgrade_credit: 'none',
        },
      } as never,
    );

    expect(tx.order.findUnique).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('does not complete a no_payment_required session (free/100% coupon)', async () => {
    const tx = {
      order: { findUnique: jest.fn(), update: jest.fn() },
      journey: { upsert: jest.fn() },
      auditLog: { create: jest.fn() },
    };

    await service['completeCheckout'](
      tx as never,
      {
        id: 'cs_free_1',
        payment_status: 'no_payment_required',
        amount_total: 0,
        currency: 'usd',
        metadata: { orderId: 'order-1' },
      } as never,
    );

    expect(tx.order.findUnique).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.journey.upsert).not.toHaveBeenCalled();
  });
});

describe('StripeWebhookService direct Checkout lifecycle', () => {
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new StripeWebhookService({} as PrismaService, config);

  it('creates the customer and order from Stripe details only after a paid direct session', async () => {
    const order = {
      id: '1b1a1111-1111-4111-8111-111111111111',
      customerId: 'customer-direct-1',
      provider: 'stripe',
      providerOrderId: 'cs_test_direct_1',
      status: 'PENDING',
      currency: 'USD',
      total: 29.9,
      leadId: null,
      items: [{ id: 'item-1' }],
    };
    const tx = {
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'product-1',
          code: 'TREINO-ESSENCIAL',
          name: 'Treino Essencial',
          price: 29.9,
          currency: 'USD',
          billingType: ProductBillingType.ONE_TIME,
        }),
      },
      order: {
        findUnique: jest
          .fn()
          .mockImplementation((args: { where: Record<string, unknown> }) =>
            'provider_providerOrderId' in args.where ? null : order,
          ),
        create: jest
          .fn<
            Promise<{ id: string }>,
            [{ data: Record<string, unknown>; select: { id: true } }]
          >()
          .mockResolvedValue({
            id: '1b1a1111-1111-4111-8111-111111111111',
          }),
        update: jest
          .fn<
            Promise<unknown>,
            [{ where: { id: string }; data: Record<string, unknown> }]
          >()
          .mockResolvedValue({}),
      },
      customer: {
        findUnique: jest
          .fn()
          .mockImplementation((args: { where: Record<string, unknown> }) =>
            'phoneE164' in args.where
              ? null
              : {
                  metaMarketingConsentAt: null,
                  metaMarketingOptOutAt: null,
                  metaCtwaClid: null,
                },
          ),
        create: jest.fn().mockResolvedValue({ id: 'customer-direct-1' }),
      },
      journey: { upsert: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await service['completeDirectCheckout'](
      tx as never,
      {
        id: 'cs_test_direct_1',
        mode: 'payment',
        payment_status: 'paid',
        amount_total: 2990,
        currency: 'usd',
        customer: 'cus_direct_1',
        customer_details: {
          name: 'Cliente Direto',
          email: 'cliente@example.com',
          phone: '+5531999999999',
        },
        metadata: {
          flow: 'direct_v1',
          orderId: '1b1a1111-1111-4111-8111-111111111111',
          productCode: 'TREINO-ESSENCIAL',
          marketingTrackingConsent: 'false',
          product_code: 'TREINO-ESSENCIAL',
          base_currency: 'USD',
          base_amount_minor: '2990',
          protocol_expiration: 'none',
          support_days: '15',
          support_scope: 'simple_questions',
          upgrade_credit: 'none',
        },
      } as never,
    );

    expect(tx.customer.create).toHaveBeenCalledWith({
      data: {
        name: 'Cliente Direto',
        email: 'cliente@example.com',
        phoneE164: '+5531999999999',
        stripeCustomerId: 'cus_direct_1',
      },
      select: { id: true },
    });
    expect(tx.order.create).toHaveBeenCalledTimes(1);
    const createdOrderArgs = tx.order.create.mock.calls[0]?.[0];
    expect(createdOrderArgs?.data.id).toBe(
      '1b1a1111-1111-4111-8111-111111111111',
    );
    expect(createdOrderArgs?.data.customerId).toBe('customer-direct-1');
    expect(createdOrderArgs?.data.metaMarketingConsent).toBe(false);
    expect(tx.order.update).toHaveBeenCalledTimes(1);
    const updatedOrderArgs = tx.order.update.mock.calls[0]?.[0];
    expect(updatedOrderArgs?.where.id).toBe(
      '1b1a1111-1111-4111-8111-111111111111',
    );
    expect(updatedOrderArgs?.data.status).toBe('PAID');
    expect(tx.journey.upsert).toHaveBeenCalled();
  });
});
