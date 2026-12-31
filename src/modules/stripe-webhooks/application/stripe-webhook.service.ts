import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import {
  Prisma,
  ProtocolAccessSource,
  ProtocolAccessStatus,
  ProductBillingType,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  isStripeSessionPaid,
  resolveStripeEnvironment,
  stripeEventMatchesEnvironment,
} from '../../../shared/stripe-environment';
import { MetaConversionsService } from '../../meta-marketing/application/meta-conversions.service';
import { WhatsAppAccessStatus } from '../../whatsapp-access/domain/whatsapp-access.policy';
import { IntegrationConfigService } from '../../integrations/application/integration-config.service';
import { LeadFollowUpService } from '../../leads/application/lead-follow-up.service';
import { StudentRetentionService } from '../../student-retention/application/student-retention.service';
import { priceForCountry } from '../../catalog/domain/market-pricing';

type StripeObject = Record<string, unknown>;

type StripeRiskContext = {
  customerId: string | null;
  subscriptionId: string | null;
  orderId: string | null;
  orderMatchesCharge?: boolean;
  shouldBlock: boolean;
};

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);
  private readonly stripe: Stripe | null;
  private readonly webhookSecret: string | null;
  private readonly config: ConfigService;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    @Optional() private readonly metaConversions?: MetaConversionsService,
    @Optional() private readonly integrationConfigs?: IntegrationConfigService,
    @Optional() private readonly leadFollowUps?: LeadFollowUpService,
    @Optional() private readonly studentRetention?: StudentRetentionService,
  ) {
    this.config = config;
    const apiKey = config.get<string>('STRIPE_SECRET_KEY');
    this.webhookSecret = config.get<string>('STRIPE_WEBHOOK_SECRET') ?? null;
    this.stripe = apiKey ? new Stripe(apiKey) : null;
  }

  private async resolveStripeRuntime(): Promise<{
    stripe: Stripe;
    webhookSecret: string;
  }> {
    if (this.integrationConfigs) {
      try {
        const resolved =
          await this.integrationConfigs.resolveRuntimeIntegration(
            'default',
            'STRIPE',
            'stripe',
          );
        const secretKey = resolved.decryptedSecrets.secretKey?.trim();
        const webhookSecret = resolved.decryptedSecrets.webhookSecret?.trim();
        if (secretKey && webhookSecret) {
          return {
            stripe: new Stripe(secretKey),
            webhookSecret,
          };
        }
      } catch {
        // Fallback to static env config
      }
    }
    if (this.stripe && this.webhookSecret) {
      return { stripe: this.stripe, webhookSecret: this.webhookSecret };
    }
    throw new ServiceUnavailableException(
      'Integração Stripe ainda não configurada.',
    );
  }

  private async getStripeClient(): Promise<Stripe | null> {
    if (this.integrationConfigs) {
      try {
        const resolved =
          await this.integrationConfigs.resolveRuntimeIntegration(
            'default',
            'STRIPE',
            'stripe',
          );
        const secretKey = resolved.decryptedSecrets.secretKey?.trim();
        if (secretKey) return new Stripe(secretKey);
      } catch {
        // Fallback to static env config
      }
    }
    return this.stripe;
  }

  async handle(
    rawBody: Buffer,
    signature: string,
    toleranceSeconds = 300,
  ): Promise<{ received: true; duplicate?: true }> {
    if (
      !rawBody ||
      rawBody.length === 0 ||
      !signature ||
      typeof signature !== 'string' ||
      signature.trim() === ''
    ) {
      throw new BadRequestException(
        'Payload bruto ou assinatura do webhook Stripe ausente.',
      );
    }
    const { stripe, webhookSecret } = await this.resolveStripeRuntime();
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
        toleranceSeconds,
      );
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message.toLowerCase() : '';
      if (errorMessage.includes('timestamp outside the tolerance zone')) {
        this.logger.warn(
          'Stripe webhook rejeitado: timestamp fora da janela de tolerância (proteção contra replay attack).',
        );
        throw new BadRequestException(
          'Assinatura do webhook Stripe expirada (proteção anti-replay).',
        );
      }
      this.logger.warn('Stripe webhook rejeitado: assinatura inválida.');
      throw new BadRequestException('Assinatura do webhook Stripe inválida.');
    }

    return this.enqueueEvent(event);
  }

  private async enqueueEvent(
    event: Stripe.Event,
  ): Promise<{ received: true; duplicate?: true }> {
    try {
      await this.prisma.webhookEvent.create({
        data: {
          provider: 'stripe',
          providerEventId: event.id,
          eventType: event.type,
          payload: {
            event: this.sanitizeEvent(event),
          },
          status: 'PENDING',
        },
      });
      return { received: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.webhookEvent.findUnique({
          where: {
            provider_providerEventId: {
              provider: 'stripe',
              providerEventId: event.id,
            },
          },
          select: { id: true },
        });
        if (existing) return { received: true, duplicate: true };
      }
      throw error;
    }
  }

  async processQueuedEvent(event: Stripe.Event): Promise<void> {
    const riskContext = await this.resolveRiskContext(event);
    await this.processEvent(event, riskContext);
    if (
      (event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded') &&
      this.metaConversions
    ) {
      const orderId = event.data.object.metadata?.orderId;
      if (orderId) await this.metaConversions.sendPurchase(orderId);
    }
  }

  private sanitizeEvent(value: unknown): Prisma.InputJsonValue {
    const sensitiveKeys =
      /^(email|phone|address|name|billing_details|shipping|client_secret|receipt_url|receipt_number|payment_method_details)$/i;
    const visit = (input: unknown): unknown => {
      if (Array.isArray(input)) return input.map(visit);
      if (input && typeof input === 'object') {
        return Object.fromEntries(
          Object.entries(input as Record<string, unknown>)
            .filter(([key]) => !sensitiveKeys.test(key))
            .map(([key, child]) => [key, visit(child)]),
        );
      }
      return input;
    };
    return visit(value) as Prisma.InputJsonValue;
  }

  private async resolveRiskContext(
    event: Stripe.Event,
  ): Promise<StripeRiskContext | null> {
    if (
      ![
        'charge.refunded',
        'charge.dispute.created',
        'radar.early_fraud_warning.created',
      ].includes(event.type)
    )
      return null;

    const object = event.data.object as unknown as StripeObject;
    const chargeId =
      event.type === 'charge.dispute.created'
        ? this.readId(object.charge)
        : event.type === 'radar.early_fraud_warning.created'
          ? this.readId(object.charge)
          : this.readId(object.id);
    if (!chargeId) return null;

    const stripe = await this.getStripeClient();
    if (!stripe && event.type !== 'charge.refunded') return null;

    const charge =
      event.type === 'charge.refunded'
        ? event.data.object
        : await stripe!.charges.retrieve(chargeId);
    const chargeObject = charge as unknown as StripeObject;
    const paymentIntentId = this.readId(chargeObject.payment_intent);
    const paymentIntent =
      paymentIntentId && stripe
        ? await stripe.paymentIntents.retrieve(paymentIntentId)
        : null;
    const orderId = paymentIntent?.metadata?.orderId ?? null;
    const invoiceId = this.readId(chargeObject.invoice);
    let subscriptionId: string | null = null;
    if (invoiceId && stripe) {
      const invoice = await stripe.invoices.retrieve(invoiceId);
      subscriptionId =
        this.readId((invoice as unknown as StripeObject).subscription) ??
        this.readId(
          (
            (invoice as unknown as StripeObject).parent as
              StripeObject | undefined
          )?.subscription_details
            ? (
                ((invoice as unknown as StripeObject).parent as StripeObject)
                  .subscription_details as StripeObject
              ).subscription
            : null,
        );
    }

    const isFullRefund =
      event.type === 'charge.refunded' &&
      charge.refunded &&
      charge.amount > 0 &&
      charge.amount_refunded >= charge.amount;
    let orderMatchesCharge = true;

    if (event.type === 'charge.refunded' && orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { total: true, currency: true },
      });
      const expectedAmountMinor = order
        ? Math.round(Number(order.total) * 100)
        : Number.NaN;
      orderMatchesCharge = Boolean(
        order &&
        Number.isSafeInteger(expectedAmountMinor) &&
        expectedAmountMinor === charge.amount &&
        order.currency.toUpperCase() === charge.currency.toUpperCase(),
      );
    }

    return {
      customerId: this.readId(chargeObject.customer),
      subscriptionId,
      orderId,
      orderMatchesCharge,
      shouldBlock:
        event.type !== 'charge.refunded' ||
        (isFullRefund && orderMatchesCharge),
    };
  }

  private async processEvent(
    event: Stripe.Event,
    riskContext: StripeRiskContext | null,
  ): Promise<{ received: true; duplicate?: true }> {
    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        if (
          session.customer_details?.name == null ||
          session.customer_details?.email == null
        ) {
          const runtime = await this.resolveStripeRuntime();
          event.data.object = await runtime.stripe.checkout.sessions.retrieve(
            session.id,
          );
        }
      }
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.webhookEvent.findUnique({
            where: {
              provider_providerEventId: {
                provider: 'stripe',
                providerEventId: event.id,
              },
            },
            select: { id: true, processedAt: true },
          });
          if (existing && existing.processedAt !== null)
            return { received: true, duplicate: true } as const;

          if (!existing) {
            await tx.webhookEvent.create({
              data: {
                provider: 'stripe',
                providerEventId: event.id,
                eventType: event.type,
                payload: { event: this.sanitizeEvent(event) },
                status: 'PROCESSING',
              },
            });
          }

          const stripeEnv = resolveStripeEnvironment((key) =>
            this.config.get<string>(key),
          );
          if (!stripeEventMatchesEnvironment(event.livemode, stripeEnv)) {
            await tx.auditLog.create({
              data: {
                actorType: 'SYSTEM',
                actorId: 'stripe-webhook',
                action: 'STRIPE_EVENT_LIVEMODE_MISMATCH_IGNORED',
                entityType: 'STRIPE_EVENT',
                entityId: event.id,
                metadata: {
                  eventType: event.type,
                  eventLivemode: event.livemode,
                  appEnvironment: stripeEnv.appEnvironment,
                  expectedLivemode: stripeEnv.expectedLivemode,
                },
              },
            });
            return { received: true, duplicate: true } as const;
          }

          switch (event.type) {
            case 'customer.subscription.created':
            case 'customer.subscription.updated':
            case 'customer.subscription.deleted':
              await this.syncSubscription(tx, event.data.object);
              break;
            case 'invoice.paid':
              await this.syncPaidInvoice(tx, event.data.object);
              break;
            case 'invoice.payment_failed':
              await this.syncFailedInvoice(tx, event.data.object);
              break;
            case 'checkout.session.completed':
            case 'checkout.session.async_payment_succeeded':
              if (event.data.object.metadata?.flow === 'direct_v1') {
                await this.completeDirectCheckout(tx, event.data.object);
              } else {
                await this.linkCheckoutCustomer(tx, event.data.object);
                await this.completeCheckout(tx, event.data.object);
              }
              break;
            case 'checkout.session.async_payment_failed':
              await this.failAsyncCheckout(tx, event.data.object);
              break;
            case 'checkout.session.expired':
              await this.failAsyncCheckout(
                tx,
                event.data.object,
                'CHECKOUT_SESSION_EXPIRED',
              );
              break;
            case 'charge.refunded':
            case 'charge.dispute.created':
            case 'radar.early_fraud_warning.created':
              if (
                event.type === 'charge.refunded' &&
                riskContext &&
                !riskContext.shouldBlock
              ) {
                const charge = event.data.object;
                const isPartialRefund =
                  charge.amount_refunded > 0 &&
                  charge.amount_refunded < charge.amount;
                const orderMismatch =
                  Boolean(riskContext.orderId) &&
                  riskContext.orderMatchesCharge === false;

                if (isPartialRefund || orderMismatch) {
                  await tx.auditLog.create({
                    data: {
                      actorType: 'SYSTEM',
                      actorId: 'stripe-webhook',
                      action: orderMismatch
                        ? 'ORDER_REFUND_AMOUNT_CURRENCY_MISMATCH'
                        : 'ORDER_PARTIALLY_REFUNDED_NO_ACCESS_REVOCATION',
                      entityType: riskContext.orderId
                        ? 'ORDER'
                        : 'STRIPE_CHARGE',
                      entityId: riskContext.orderId ?? charge.id,
                      metadata: {
                        stripeEventId: event.id,
                        stripeChargeId: charge.id,
                        orderId: riskContext.orderId,
                        originalAmountMinor: charge.amount,
                        refundedAmountMinor: charge.amount_refunded,
                        currency: charge.currency.toUpperCase(),
                        orderMatchesCharge:
                          riskContext.orderMatchesCharge ?? null,
                      },
                    },
                  });
                }
              }
              if (
                event.type === 'radar.early_fraud_warning.created' &&
                riskContext?.shouldBlock &&
                riskContext.subscriptionId
              ) {
                await this.markSubscriptionRiskBlocked(
                  tx,
                  riskContext.subscriptionId,
                  event.type,
                );
              }
              if (
                riskContext?.shouldBlock &&
                (event.type === 'charge.refunded' ||
                  event.type === 'charge.dispute.created')
              ) {
                const revocationStatus =
                  event.type === 'charge.refunded' ? 'REFUNDED' : 'CHARGEBACK';
                if (riskContext.orderId) {
                  await this.revokeOrderEntitlements(
                    tx,
                    riskContext.orderId,
                    revocationStatus,
                    event.type,
                  );
                }
                if (riskContext.subscriptionId) {
                  await this.revokeSubscriptionEntitlements(
                    tx,
                    riskContext.subscriptionId,
                    revocationStatus,
                    event.type,
                  );
                }
              }
              if (riskContext?.shouldBlock && riskContext.customerId) {
                const customer = await tx.customer.findFirst({
                  where: { stripeCustomerId: riskContext.customerId },
                });
                if (customer) {
                  await tx.whatsAppAccess.upsert({
                    where: { customerId: customer.id },
                    create: {
                      customerId: customer.id,
                      status: WhatsAppAccessStatus.BLOCKED,
                      reason: event.type,
                    },
                    update: {
                      status: WhatsAppAccessStatus.BLOCKED,
                      reason: event.type,
                    },
                  });
                }
              }
              break;
            default:
              break;
          }

          await tx.webhookEvent.update({
            where: {
              provider_providerEventId: {
                provider: 'stripe',
                providerEventId: event.id,
              },
            },
            data: { processedAt: new Date() },
          });
          return { received: true } as const;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        // A P2002 may come from any unique constraint inside the transaction.
        // Acknowledge only when this exact provider event was committed elsewhere.
        const existingEvent = await this.prisma.webhookEvent.findUnique({
          where: {
            provider_providerEventId: {
              provider: 'stripe',
              providerEventId: event.id,
            },
          },
          select: { id: true, processedAt: true },
        });
        if (existingEvent?.processedAt)
          return { received: true, duplicate: true };
      }
      throw error;
    }
  }

  private async syncSubscription(
    tx: Prisma.TransactionClient,
    subscription: Stripe.Subscription,
  ): Promise<void> {
    const stripeCustomerId = this.readId(subscription.customer);
    if (!stripeCustomerId) return;
    const customer = await this.findCustomer(
      tx,
      stripeCustomerId,
      subscription.metadata?.localCustomerId,
    );
    if (!customer)
      throw new ServiceUnavailableException(
        'Cliente Stripe ainda nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ vinculado a um cadastro local.',
      );

    const subscriptionObject = subscription as unknown as StripeObject;
    const subscriptionItems = subscriptionObject.items as
      StripeObject | undefined;
    const firstItem = (
      subscriptionItems?.data as StripeObject[] | undefined
    )?.[0];
    const currentPeriodEndSeconds =
      this.readNumber(subscriptionObject.current_period_end) ??
      this.readNumber(firstItem?.current_period_end);
    const currentPeriodEnd = currentPeriodEndSeconds
      ? new Date(currentPeriodEndSeconds * 1000)
      : null;
    const latestInvoiceId = this.readId(subscription.latest_invoice);
    const existing = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
    });
    const paidThrough =
      existing?.paidThrough ??
      (subscription.status === 'active' || subscription.status === 'trialing'
        ? currentPeriodEnd
        : null);

    const data = {
      customerId: customer.id,
      stripePriceId: subscription.items.data[0]?.price.id ?? null,
      status: subscription.status,
      currentPeriodEnd,
      paidThrough,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      canceledAt: subscription.canceled_at
        ? new Date(subscription.canceled_at * 1000)
        : null,
      latestInvoiceId,
    };

    await tx.stripeSubscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      create: { stripeSubscriptionId: subscription.id, ...data },
      update: data,
    });
    await this.syncRecurringProductEntitlements(
      tx,
      customer.id,
      data.stripePriceId,
      subscription.id,
      subscription.status,
      paidThrough,
    );
    await this.refreshAccess(
      tx,
      customer.id,
      subscription.id,
      subscription.status,
      paidThrough,
    );

    // StripeSubscription has no durable relation to an individual Order/Journey.
    // Do not cancel customer-wide check-ins: that could affect unrelated purchases.
  }

  private async syncPaidInvoice(
    tx: Prisma.TransactionClient,
    invoice: Stripe.Invoice,
  ): Promise<void> {
    const subscriptionId = this.invoiceSubscriptionId(invoice);
    if (!subscriptionId) return;
    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
    });
    if (!subscription)
      throw new ServiceUnavailableException(
        'Assinatura Stripe ainda nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ sincronizada localmente.',
      );
    const paidThrough =
      this.invoicePaidThrough(invoice) ?? subscription.currentPeriodEnd;
    await tx.stripeSubscription.update({
      where: { id: subscription.id },
      data: { status: 'active', paidThrough, latestInvoiceId: invoice.id },
    });
    await this.syncRecurringProductEntitlements(
      tx,
      subscription.customerId,
      subscription.stripePriceId,
      subscription.stripeSubscriptionId,
      'active',
      paidThrough,
    );
    await this.refreshAccess(
      tx,
      subscription.customerId,
      subscription.stripeSubscriptionId,
      'active',
      paidThrough,
    );
  }

  private async syncFailedInvoice(
    tx: Prisma.TransactionClient,
    invoice: Stripe.Invoice,
  ): Promise<void> {
    const subscriptionId = this.invoiceSubscriptionId(invoice);
    if (!subscriptionId) return;
    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
    });
    if (!subscription)
      throw new ServiceUnavailableException(
        'Assinatura Stripe ainda nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ sincronizada localmente.',
      );
    await tx.stripeSubscription.update({
      where: { id: subscription.id },
      data: { status: 'past_due', latestInvoiceId: invoice.id },
    });
    await this.syncRecurringProductEntitlements(
      tx,
      subscription.customerId,
      subscription.stripePriceId,
      subscription.stripeSubscriptionId,
      'past_due',
      subscription.paidThrough,
    );
    await this.refreshAccess(
      tx,
      subscription.customerId,
      subscription.stripeSubscriptionId,
      'past_due',
      subscription.paidThrough,
    );
  }

  private async linkCheckoutCustomer(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
  ): Promise<void> {
    const stripeCustomerId = this.readId(session.customer);
    const localCustomerId =
      session.client_reference_id ?? session.metadata?.localCustomerId;
    if (!stripeCustomerId || !localCustomerId) return;

    const customer = await this.findCustomer(
      tx,
      stripeCustomerId,
      localCustomerId,
    );
    if (!customer) {
      throw new ServiceUnavailableException(
        'Cliente Stripe ainda não está vinculado a um cadastro local.',
      );
    }
  }

  private assertCheckoutMetadata(
    session: Stripe.Checkout.Session,
    expectedProductCode?: string,
  ): void {
    const metadata = session.metadata ?? {};
    const productCode = metadata.product_code ?? metadata.productCode;
    if (
      (expectedProductCode && productCode !== expectedProductCode) ||
      metadata.protocol_expiration !== 'none' ||
      metadata.support_days !== '15' ||
      metadata.support_scope !== 'simple_questions' ||
      metadata.upgrade_credit !== 'none' ||
      metadata.base_currency !== 'USD' ||
      !['2990', '8900'].includes(metadata.base_amount_minor ?? '') ||
      (session.total_details?.amount_discount ?? 0) !== 0 ||
      !session.amount_total ||
      session.amount_total <= 0
    ) {
      throw new BadRequestException(
        'Metadata, desconto ou valor base da sessão Stripe inválido.',
      );
    }
  }

  private async completeDirectCheckout(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
  ): Promise<void> {
    if (!isStripeSessionPaid(session.payment_status)) {
      return;
    }
    if (session.mode !== 'payment') {
      throw new BadRequestException('Sessão direta Stripe com modo inválido.');
    }

    const orderId = session.metadata?.orderId;
    if (
      !orderId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        orderId,
      )
    ) {
      throw new BadRequestException(
        'Identificador do pedido ausente ou inválido na sessão direta.',
      );
    }

    const productCode = session.metadata?.productCode;
    if (productCode !== 'TREINO-ESSENCIAL') {
      throw new BadRequestException(
        'Produto da sessão direta não reconhecido.',
      );
    }

    this.assertCheckoutMetadata(session, productCode);
    const product = await tx.product.findFirst({
      where: { code: productCode, status: 'ACTIVE' },
      select: {
        id: true,
        code: true,
        name: true,
        price: true,
        currency: true,
        billingType: true,
      },
    });
    if (!product || product.billingType !== ProductBillingType.ONE_TIME) {
      throw new ServiceUnavailableException(
        'Produto da compra direta não está disponível.',
      );
    }

    if (session.metadata?.base_amount_minor !== '2990') {
      throw new BadRequestException('Valor base da sessão direta inválido.');
    }

    const existingOrder = await tx.order.findUnique({
      where: {
        provider_providerOrderId: {
          provider: 'stripe',
          providerOrderId: session.id,
        },
      },
      select: { id: true },
    });
    if (existingOrder) {
      if (existingOrder.id !== orderId) {
        throw new BadRequestException(
          'A sessão Stripe já está vinculada a outro pedido.',
        );
      }
      await this.completeCheckout(tx, session, existingOrder.id);
      return;
    }

    const customerDetails = session.customer_details;
    const name = customerDetails?.name?.trim() ?? '';
    const email = customerDetails?.email?.trim().toLowerCase() || null;
    const phoneE164 = customerDetails?.phone?.trim() ?? '';
    if (name.length < 2 || name.length > 160) {
      throw new ServiceUnavailableException(
        'O Stripe não retornou um nome válido para concluir o cadastro.',
      );
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phoneE164)) {
      throw new ServiceUnavailableException(
        'O Stripe não retornou um telefone internacional válido para concluir o cadastro.',
      );
    }

    const stripeCustomerId = this.readId(session.customer);
    const existingCustomer = await tx.customer.findUnique({
      where: { phoneE164 },
    });

    let customerId: string;
    if (existingCustomer) {
      const updateData: Prisma.CustomerUpdateInput = {};
      if (!existingCustomer.name) updateData.name = name;
      if (!existingCustomer.email && email) updateData.email = email;
      if (!existingCustomer.stripeCustomerId && stripeCustomerId) {
        updateData.stripeCustomerId = stripeCustomerId;
      }
      const customer = Object.keys(updateData).length
        ? await tx.customer.update({
            where: { id: existingCustomer.id },
            data: updateData,
            select: { id: true },
          })
        : existingCustomer;
      customerId = customer.id;
    } else {
      const customer = await tx.customer.create({
        data: {
          name,
          email,
          phoneE164,
          stripeCustomerId,
        },
        select: { id: true },
      });
      customerId = customer.id;
    }

    const trackingConsent =
      session.metadata?.marketingTrackingConsent === 'true';
    const metaFbp = trackingConsent ? session.metadata?.metaFbp || null : null;
    const metaFbc = trackingConsent ? session.metadata?.metaFbc || null : null;
    const safeFbp =
      metaFbp && /^fb\.1\.\d{10,13}\.\d{1,20}$/.test(metaFbp) ? metaFbp : null;
    const safeFbc =
      metaFbc && /^fb\.1\.\d{10,13}\.[A-Za-z0-9_-]{1,200}$/.test(metaFbc)
        ? metaFbc
        : null;

    const order = await tx.order.create({
      data: {
        id: orderId,
        customerId,
        provider: 'stripe',
        providerOrderId: session.id,
        currency: 'USD',
        total: '29.90',
        metaMarketingConsent: trackingConsent,
        metaFbp: safeFbp,
        metaFbc: safeFbc,
        metaClientUserAgent: trackingConsent
          ? session.metadata?.metaClientUserAgent?.slice(0, 500) || null
          : null,
        metaPurchaseEventId: randomUUID(),
        items: {
          create: {
            productId: product.id,
            productCodeSnapshot: product.code,
            productNameSnapshot: product.name,
            unitPriceSnapshot: '29.90',
            quantity: 1,
          },
        },
      },
      select: { id: true },
    });

    await this.completeCheckout(tx, session, order.id);
  }

  private async completeCheckout(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
    orderIdOverride?: string,
  ): Promise<void> {
    if (!isStripeSessionPaid(session.payment_status)) return;
    const orderId = orderIdOverride ?? session.metadata?.orderId;
    if (!orderId) return;

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order)
      throw new ServiceUnavailableException(
        'Pedido local do checkout nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o encontrado.',
      );
    const paymentLinkId = this.readId(
      (session as unknown as StripeObject).payment_link,
    );
    const providerOrderMatches =
      order.providerOrderId === session.id ||
      Boolean(paymentLinkId && order.providerOrderId === paymentLinkId);
    if (order.provider !== 'stripe' || !providerOrderMatches) {
      await tx.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'stripe-webhook',
          action: 'CHECKOUT_SESSION_MISMATCH',
          entityType: 'ORDER',
          entityId: order.id,
          metadata: { stripeSessionId: session.id },
        },
      });
      return;
    }
    if (
      order.status === 'PAID' ||
      order.status === 'CANCELED' ||
      order.status === 'REFUNDED' ||
      order.status === 'CHARGEBACK'
    )
      return;

    const expectedAmount = Math.round(Number(order.total) * 100);
    const metadata = session.metadata ?? {};
    const metadataMatches =
      metadata.base_currency === order.currency &&
      Number(metadata.base_amount_minor) === expectedAmount &&
      metadata.protocol_expiration === 'none' &&
      metadata.support_days === '15' &&
      metadata.support_scope === 'simple_questions' &&
      metadata.upgrade_credit === 'none' &&
      (session.total_details?.amount_discount ?? 0) === 0;
    if (
      !Number.isSafeInteger(expectedAmount) ||
      !session.amount_total ||
      session.amount_total <= 0 ||
      !metadataMatches
    ) {
      await tx.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'stripe-webhook',
          action: 'CHECKOUT_AMOUNT_CURRENCY_MISMATCH',
          entityType: 'ORDER',
          entityId: order.id,
          metadata: {
            stripeSessionId: session.id,
            expectedAmount,
            receivedAmount: session.amount_total,
            expectedCurrency: order.currency,
            receivedCurrency: session.currency,
          },
        },
      });
      return;
    }

    const paidAt = new Date();
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: 'PAID',
        paidAt,
        providerOrderId: session.id,
      },
    });

    if (order.leadId) {
      await tx.lead.update({
        where: { id: order.leadId },
        data: { status: 'CONVERTED' },
      });
      await this.leadFollowUps?.cancelPendingForLead(tx, order.leadId);
    }

    const customer = await tx.customer.findUnique({
      where: { id: order.customerId },
      select: {
        metaMarketingConsentAt: true,
        metaMarketingOptOutAt: true,
        metaCtwaClid: true,
      },
    });
    if (
      customer?.metaMarketingConsentAt &&
      !customer.metaMarketingOptOutAt &&
      customer.metaCtwaClid
    ) {
      await tx.metaLeadEvent.upsert({
        where: { dedupeKey: 'order:' + order.id + ':Purchase' },
        create: {
          customerId: order.customerId,
          eventName: 'Purchase',
          eventId: randomUUID(),
          dedupeKey: 'order:' + order.id + ':Purchase',
          sourceOrderId: order.id,
          eventTime: paidAt,
          ctwaClid: customer.metaCtwaClid,
          value: order.total,
          currency: order.currency,
        },
        update: {},
      });
    }

    const journey = await tx.journey.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        customerId: order.customerId,
        status: 'PENDING',
      },
      update: {},
    });

    if (this.studentRetention) {
      // Keep payment, journey and check-in scheduling atomic. A persistence error
      // must roll back the checkout transaction instead of committing partial state.
      await this.studentRetention.schedulePostPurchaseCheckIns(tx, {
        orderId: order.id,
        customerId: order.customerId,
        journeyId: journey.id,
        paidAt,
      });
    }
    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'stripe-webhook',
        action: 'CHECKOUT_PAID',
        entityType: 'ORDER',
        entityId: order.id,
        metadata: {
          stripeSessionId: session.id,
          itemCount: order.items.length,
        },
      },
    });
  }
  private async failAsyncCheckout(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
    reason:
      | 'CHECKOUT_ASYNC_PAYMENT_FAILED'
      | 'CHECKOUT_SESSION_EXPIRED' = 'CHECKOUT_ASYNC_PAYMENT_FAILED',
  ): Promise<void> {
    const orderId = session.metadata?.orderId;
    if (!orderId) return;

    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        leadId: true,
        provider: true,
        providerOrderId: true,
        status: true,
      },
    });
    if (!order) return;

    const paymentLinkId = this.readId(
      (session as unknown as StripeObject).payment_link,
    );
    const isPaymentLinkOrder = Boolean(
      paymentLinkId && order.providerOrderId === paymentLinkId,
    );
    if (
      order.provider !== 'stripe' ||
      (order.providerOrderId !== session.id && !isPaymentLinkOrder)
    ) {
      await tx.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'stripe-webhook',
          action:
            reason === 'CHECKOUT_SESSION_EXPIRED'
              ? 'CHECKOUT_EXPIRY_SESSION_MISMATCH'
              : 'CHECKOUT_FAILURE_SESSION_MISMATCH',
          entityType: 'ORDER',
          entityId: order.id,
          metadata: { stripeSessionId: session.id },
        },
      });
      return;
    }

    if (order.status !== 'PENDING') return;

    if (
      reason === 'CHECKOUT_SESSION_EXPIRED' &&
      order.leadId &&
      this.leadFollowUps
    ) {
      await this.leadFollowUps.scheduleCheckoutRecovery(
        tx,
        order.leadId,
        order.id,
      );
    }

    // Payment Links can create a fresh Checkout Session after an abandoned or
    // failed attempt. Keep the local order pending so the same link can retry.
    if (isPaymentLinkOrder) {
      await tx.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'stripe-webhook',
          action: 'PAYMENT_LINK_SESSION_RETRYABLE_FAILURE',
          entityType: 'ORDER',
          entityId: order.id,
          metadata: {
            stripeSessionId: session.id,
            paymentLinkId,
            reason,
          },
        },
      });
      return;
    }

    await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'CANCELED' },
    });

    if (this.studentRetention) {
      await this.studentRetention.cancelCheckInsForOrder(tx, order.id, reason);
    }
    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'stripe-webhook',
        action: reason,
        entityType: 'ORDER',
        entityId: order.id,
        metadata: { stripeSessionId: session.id },
      },
    });
  }
  private async revokeOrderEntitlements(
    tx: Prisma.TransactionClient,
    orderId: string,
    status: 'REFUNDED' | 'CHARGEBACK',
    reason: string,
  ): Promise<void> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        customerId: true,
        status: true,
        items: { select: { productId: true } },
      },
    });
    if (!order || order.status === 'CANCELED' || order.status === status)
      return;

    await tx.order.update({ where: { id: order.id }, data: { status } });
    await tx.journey.updateMany({
      where: { orderId: order.id, status: { in: ['PENDING', 'ACTIVE'] } },
      data: { status: 'CANCELED' },
    });

    if (this.studentRetention) {
      // The order revocation and its future check-ins must commit or roll back together.
      await this.studentRetention.cancelCheckInsForOrder(
        tx,
        order.id,
        status === 'REFUNDED' ? 'Estorno Stripe' : 'Disputa/Chargeback Stripe',
      );
    }

    const productIds = [...new Set(order.items.map((item) => item.productId))];
    if (productIds.length > 0) {
      await tx.customerProtocolAccess.updateMany({
        where: {
          customerId: order.customerId,
          productId: { in: productIds },
          status: 'ACTIVE',
          source: 'ESSENTIAL_PURCHASE',
        },
        data: { status: 'REVOKED' },
      });
    }

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'stripe-webhook',
        action:
          status === 'REFUNDED'
            ? 'ORDER_REFUNDED_ACCESS_REVOKED'
            : 'ORDER_CHARGEBACK_ACCESS_REVOKED',
        entityType: 'ORDER',
        entityId: order.id,
        metadata: { reason, productIds },
      },
    });
  }
  private async markSubscriptionRiskBlocked(
    tx: Prisma.TransactionClient,
    stripeSubscriptionId: string,
    reason: string,
  ): Promise<void> {
    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId },
      select: {
        customerId: true,
        stripePriceId: true,
        status: true,
        paidThrough: true,
      },
    });
    if (!subscription) return;

    await tx.stripeSubscription.update({
      where: { stripeSubscriptionId },
      data: { accessBlockedAt: new Date(), accessBlockReason: reason },
    });

    // No subscription -> Order/Journey foreign key exists. Preserve all check-ins
    // until the exact purchased journey can be identified without customer-wide scope.

    // Apply the risk block immediately; do not wait for a later subscription event.
    await this.syncRecurringProductEntitlements(
      tx,
      subscription.customerId,
      subscription.stripePriceId,
      stripeSubscriptionId,
      subscription.status,
      subscription.paidThrough,
    );
    await this.refreshAccess(
      tx,
      subscription.customerId,
      stripeSubscriptionId,
      subscription.status,
      subscription.paidThrough,
    );
  }
  private async revokeSubscriptionEntitlements(
    tx: Prisma.TransactionClient,
    stripeSubscriptionId: string,
    status: 'REFUNDED' | 'CHARGEBACK',
    reason: string,
  ): Promise<void> {
    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId },
      select: { customerId: true, stripePriceId: true },
    });
    if (!subscription) return;

    await tx.stripeSubscription.update({
      where: { stripeSubscriptionId },
      data: { accessBlockedAt: new Date(), accessBlockReason: reason },
    });

    // No subscription -> Order/Journey foreign key exists. Preserve all check-ins
    // until the exact purchased journey can be identified without customer-wide scope.

    if (!subscription.stripePriceId) return;

    const product = await tx.product.findFirst({
      where: {
        stripePriceId: subscription.stripePriceId,
        billingType: ProductBillingType.RECURRING,
      },
      select: { id: true, code: true },
    });
    if (!product) return;

    const source =
      product.code === 'CLUBE-TREINADOR-RUAN'
        ? ProtocolAccessSource.CLUB_TRAIL
        : product.code === 'CONSULTORIA-PREMIUM' ||
            product.code === 'CONSULTORIA-ACOMPANHADA'
          ? ProtocolAccessSource.PREMIUM_MANUAL
          : null;
    if (!source) return;

    const revoked = await tx.customerProtocolAccess.updateMany({
      where: {
        customerId: subscription.customerId,
        productId: product.id,
        source,
        status: ProtocolAccessStatus.ACTIVE,
      },
      data: { status: ProtocolAccessStatus.REVOKED },
    });
    if (revoked.count === 0) return;

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'stripe-webhook',
        action:
          status === 'REFUNDED'
            ? 'RECURRING_PRODUCT_REFUND_ACCESS_REVOKED'
            : 'RECURRING_PRODUCT_DISPUTE_ACCESS_REVOKED',
        entityType: 'CUSTOMER',
        entityId: subscription.customerId,
        metadata: {
          reason,
          stripeSubscriptionId,
          stripePriceId: subscription.stripePriceId,
          productCode: product.code,
          revokedAccessCount: revoked.count,
        },
      },
    });
  }
  private async syncRecurringProductEntitlements(
    tx: Prisma.TransactionClient,
    customerId: string,
    stripePriceId: string | null,
    stripeSubscriptionId: string,
    subscriptionStatus: string,
    paidThrough: Date | null,
  ): Promise<void> {
    if (!stripePriceId) return;

    let product = await tx.product.findFirst({
      where: { stripePriceId, billingType: ProductBillingType.RECURRING },
      select: { id: true, code: true },
    });
    if (!product) {
      const consultoriaPriceIds = ['BR', 'PT', 'DE', 'US', 'CA', null].map(
        (c) => priceForCountry('CONSULTORIA-ACOMPANHADA', c).stripePriceId,
      );
      if (consultoriaPriceIds.includes(stripePriceId)) {
        product = await tx.product.findFirst({
          where: {
            code: 'CONSULTORIA-ACOMPANHADA',
            billingType: ProductBillingType.RECURRING,
          },
          select: { id: true, code: true },
        });
      }
    }
    if (!product) return;

    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId },
      select: { accessBlockedAt: true },
    });
    const accessBlocked = Boolean(subscription?.accessBlockedAt);
    const now = new Date();
    const paidPeriodValid = Boolean(paidThrough && paidThrough > now);
    const entitled =
      !accessBlocked &&
      (subscriptionStatus === 'active' ||
        subscriptionStatus === 'trialing' ||
        paidPeriodValid) &&
      (!paidThrough || paidPeriodValid);
    const source =
      product.code === 'CLUBE-TREINADOR-RUAN'
        ? ProtocolAccessSource.CLUB_TRAIL
        : product.code === 'CONSULTORIA-PREMIUM' ||
            product.code === 'CONSULTORIA-ACOMPANHADA'
          ? ProtocolAccessSource.PREMIUM_MANUAL
          : null;
    if (!source) return;

    await tx.customerProtocolAccess.updateMany({
      where: {
        customerId,
        productId: product.id,
        source,
        status: entitled
          ? ProtocolAccessStatus.REVOKED
          : ProtocolAccessStatus.ACTIVE,
      },
      data: {
        status: entitled
          ? ProtocolAccessStatus.ACTIVE
          : ProtocolAccessStatus.REVOKED,
      },
    });

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'stripe-webhook',
        action: entitled
          ? 'RECURRING_PRODUCT_ACCESS_SYNCHRONIZED'
          : 'RECURRING_PRODUCT_ACCESS_REVOKED',
        entityType: 'CUSTOMER',
        entityId: customerId,
        metadata: {
          productCode: product.code,
          stripePriceId,
          subscriptionStatus,
          paidThrough: paidThrough?.toISOString() ?? null,
        },
      },
    });
  }
  private async refreshAccess(
    tx: Prisma.TransactionClient,
    customerId: string,
    stripeSubscriptionId: string,
    subscriptionStatus: string,
    paidThrough: Date | null,
  ): Promise<void> {
    const now = new Date();
    const subscription = await tx.stripeSubscription.findUnique({
      where: { stripeSubscriptionId },
      select: { accessBlockedAt: true },
    });
    const accessBlocked = Boolean(subscription?.accessBlockedAt);
    const isActive =
      subscriptionStatus === 'active' || subscriptionStatus === 'trialing';
    const isPaidPeriodValid = Boolean(paidThrough && paidThrough > now);
    const consent = await tx.customer.findUnique({
      where: { id: customerId },
      select: {
        whatsappMarketingConsentAt: true,
        whatsappMarketingOptOutAt: true,
      },
    });
    const hasMarketingConsent = Boolean(
      consent?.whatsappMarketingConsentAt &&
      (!consent.whatsappMarketingOptOutAt ||
        consent.whatsappMarketingOptOutAt < consent.whatsappMarketingConsentAt),
    );
    const status =
      !accessBlocked && (isActive || isPaidPeriodValid)
        ? WhatsAppAccessStatus.ACTIVE
        : !accessBlocked && hasMarketingConsent
          ? WhatsAppAccessStatus.RECOVERY
          : WhatsAppAccessStatus.BLOCKED;

    await tx.whatsAppAccess.upsert({
      where: { customerId },
      create: {
        customerId,
        status,
        supportExpiresAt: paidThrough,
        recoveryStartedAt:
          status === WhatsAppAccessStatus.RECOVERY ? now : null,
        reason: accessBlocked
          ? 'risk_block:' + subscriptionStatus
          : subscriptionStatus,
      },
      update: {
        status,
        supportExpiresAt: paidThrough,
        recoveryStartedAt:
          status === WhatsAppAccessStatus.RECOVERY ? now : null,
        reason: accessBlocked
          ? 'risk_block:' + subscriptionStatus
          : subscriptionStatus,
      },
    });
  }

  private async findCustomer(
    tx: Prisma.TransactionClient,
    stripeCustomerId: string,
    localCustomerId?: string,
  ) {
    const byStripeId = await tx.customer.findUnique({
      where: { stripeCustomerId },
    });
    if (byStripeId) return byStripeId;
    if (!localCustomerId) return null;

    const byLocalId = await tx.customer.findUnique({
      where: { id: localCustomerId },
    });
    if (!byLocalId) return null;

    if (
      byLocalId.stripeCustomerId &&
      byLocalId.stripeCustomerId !== stripeCustomerId
    ) {
      throw new ServiceUnavailableException(
        'Cadastro local já está vinculado a outro cliente Stripe. Reconciliação manual necessária.',
      );
    }

    // Compare-and-set prevents concurrent webhook events from replacing an existing link.
    await tx.customer.updateMany({
      where: {
        id: byLocalId.id,
        OR: [{ stripeCustomerId: null }, { stripeCustomerId }],
      },
      data: { stripeCustomerId },
    });

    const linkedCustomer = await tx.customer.findUnique({
      where: { id: byLocalId.id },
    });
    if (linkedCustomer?.stripeCustomerId !== stripeCustomerId) {
      throw new ServiceUnavailableException(
        'Não foi possível confirmar o vínculo do cliente Stripe. Reconciliação necessária.',
      );
    }
    return linkedCustomer;
  }

  private invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
    const object = invoice as unknown as StripeObject;
    const direct = this.readId(object.subscription);
    if (direct) return direct;
    const parent = object.parent as StripeObject | null;
    const details = parent?.subscription_details as StripeObject | null;
    return this.readId(details?.subscription);
  }

  private invoicePaidThrough(invoice: Stripe.Invoice): Date | null {
    const lineItems = invoice.lines?.data ?? [];
    const periodEnds = lineItems
      .map((line) => line.period?.end ?? 0)
      .filter((value) => value > 0);
    return periodEnds.length ? new Date(Math.max(...periodEnds) * 1000) : null;
  }

  private readNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  private readId(value: unknown): string | null {
    if (typeof value === 'string') return value;
    if (
      value &&
      typeof value === 'object' &&
      'id' in value &&
      typeof (value as { id?: unknown }).id === 'string'
    ) {
      return (value as { id: string }).id;
    }
    return null;
  }
}
