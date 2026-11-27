import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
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
import { MetaConversionsService } from '../../meta-marketing/application/meta-conversions.service';
import { WhatsAppAccessStatus } from '../../whatsapp-access/domain/whatsapp-access.policy';

type StripeObject = Record<string, unknown>;

@Injectable()
export class StripeWebhookService {
  private readonly stripe: Stripe | null;
  private readonly webhookSecret: string | null;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    @Optional() private readonly metaConversions?: MetaConversionsService,
  ) {
    const apiKey = config.get<string>('STRIPE_SECRET_KEY');
    this.webhookSecret = config.get<string>('STRIPE_WEBHOOK_SECRET') ?? null;
    this.stripe = apiKey ? new Stripe(apiKey) : null;
  }

  async handle(
    rawBody: Buffer,
    signature: string,
  ): Promise<{ received: true; duplicate?: true }> {
    if (!this.stripe || !this.webhookSecret) {
      throw new ServiceUnavailableException(
        'IntegraÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o Stripe ainda nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o configurada.',
      );
    }
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        this.webhookSecret,
      );
    } catch {
      throw new BadRequestException(
        'Assinatura do webhook Stripe invÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lida.',
      );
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

  private async resolveRiskContext(event: Stripe.Event): Promise<{
    customerId: string | null;
    subscriptionId: string | null;
    orderId: string | null;
    shouldBlock: boolean;
  } | null> {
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

    const charge =
      event.type === 'charge.refunded'
        ? event.data.object
        : await this.stripe!.charges.retrieve(chargeId);
    const chargeObject = charge as unknown as StripeObject;
    const paymentIntentId = this.readId(chargeObject.payment_intent);
    const paymentIntent = paymentIntentId
      ? await this.stripe!.paymentIntents.retrieve(paymentIntentId)
      : null;
    const orderId = paymentIntent?.metadata?.orderId ?? null;
    const invoiceId = this.readId(chargeObject.invoice);
    let subscriptionId: string | null = null;
    if (invoiceId) {
      const invoice = await this.stripe!.invoices.retrieve(invoiceId);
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
      charge.amount_refunded >= charge.amount;
    return {
      customerId: this.readId(chargeObject.customer),
      subscriptionId,
      orderId,
      shouldBlock: event.type !== 'charge.refunded' || isFullRefund,
    };
  }

  private async processEvent(
    event: Stripe.Event,
    riskContext: {
      customerId: string | null;
      subscriptionId: string | null;
      orderId: string | null;
      shouldBlock: boolean;
    } | null,
  ): Promise<{ received: true; duplicate?: true }> {
    try {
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
              await this.linkCheckoutCustomer(tx, event.data.object);
              await this.completeCheckout(tx, event.data.object);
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

  private async completeCheckout(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
  ): Promise<void> {
    if (
      session.payment_status !== 'paid' &&
      session.payment_status !== 'no_payment_required'
    )
      return;
    const orderId = session.metadata?.orderId;
    if (!orderId) return;

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order)
      throw new ServiceUnavailableException(
        'Pedido local do checkout nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o encontrado.',
      );
    if (order.provider !== 'stripe' || order.providerOrderId !== session.id) {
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

    const paidAt = new Date();
    await tx.order.update({
      where: { id: order.id },
      data: { status: 'PAID', paidAt },
    });

    if (order.leadId) {
      await tx.lead.update({
        where: { id: order.leadId },
        data: { status: 'CONVERTED' },
      });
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

    await tx.journey.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        customerId: order.customerId,
        status: 'PENDING',
      },
      update: {},
    });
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
      select: { id: true, provider: true, providerOrderId: true, status: true },
    });
    if (!order) return;

    if (order.provider !== 'stripe' || order.providerOrderId !== session.id) {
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

    await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'CANCELED' },
    });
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
    if (!order || order.status === 'CANCELED') return;

    await tx.order.update({ where: { id: order.id }, data: { status } });
    await tx.journey.updateMany({
      where: { orderId: order.id, status: { in: ['PENDING', 'ACTIVE'] } },
      data: { status: 'CANCELED' },
    });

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
        : product.code === 'CONSULTORIA-PREMIUM'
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

    const product = await tx.product.findFirst({
      where: { stripePriceId, billingType: ProductBillingType.RECURRING },
      select: { id: true, code: true },
    });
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
        : product.code === 'CONSULTORIA-PREMIUM'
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
