import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'node:crypto';
import {
  ConsentAction,
  ConsentChannel,
  ConsentPurpose,
  Prisma,
  ProductBillingType,
  ProductStatus,
} from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  assertStripeKeyMatchesEnvironment,
  resolveStripeEnvironment,
} from '../../../shared/stripe-environment';
import { CreateCheckoutDto } from '../presentation/dto/create-checkout.dto';
import { signCheckoutAccessToken } from './checkout-access-token';
import {
  marketLanguage,
  priceForCountry,
  resolveMarket,
} from '../../catalog/domain/market-pricing';
import { IntegrationConfigService } from '../../integrations/application/integration-config.service';

const PROVIDER = 'stripe';
const CHECKOUT_SESSION_TTL_SECONDS = 24 * 60 * 60;
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STRIPE_IDEMPOTENCY_RECOVERY_WINDOW_MS = 25 * 60 * 60 * 1000;
const CONSULTORIA_CAPACITY = 20;
const CONSULTORIA_PENDING_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface CheckoutTrackingContext {
  clientUserAgent: string | null;
}

interface CheckoutOrderReference {
  id: string;
  customerId: string;
  providerOrderId: string;
  status: string;
  checkoutRequestFingerprint: string | null;
  createdAt: Date;
}

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Optional() private readonly integrationConfigs?: IntegrationConfigService,
  ) {
    const secretKey = config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = secretKey ? new Stripe(secretKey) : null;
  }

  private async getStripeClient(): Promise<Stripe> {
    if (this.integrationConfigs) {
      try {
        const resolved =
          await this.integrationConfigs.resolveRuntimeIntegration(
            'default',
            'STRIPE',
            'stripe',
          );
        const secretKey = resolved.decryptedSecrets.secretKey?.trim();
        if (secretKey) {
          assertStripeKeyMatchesEnvironment(
            secretKey,
            resolveStripeEnvironment((key) => this.config.get<string>(key)),
          );
          return new Stripe(secretKey);
        }
      } catch {
        // Fall back to environment configuration
      }
    }
    if (this.stripe) {
      const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
      if (secretKey) {
        assertStripeKeyMatchesEnvironment(
          secretKey,
          resolveStripeEnvironment((key) => this.config.get<string>(key)),
        );
      }
      return this.stripe;
    }
    throw new ServiceUnavailableException('Checkout ainda não configurado.');
  }

  private async assertWebhookProcessingReady(): Promise<void> {
    if (this.config.get<string>('STRIPE_WEBHOOK_WORKER_ENABLED') !== 'true') {
      throw new ServiceUnavailableException(
        'Checkout indisponível: processamento automático de pagamentos está desativado.',
      );
    }

    let webhookSecretConfigured = Boolean(
      this.config.get<string>('STRIPE_WEBHOOK_SECRET')?.trim(),
    );
    if (!webhookSecretConfigured && this.integrationConfigs) {
      try {
        const resolved =
          await this.integrationConfigs.resolveRuntimeIntegration(
            'default',
            'STRIPE',
            'stripe',
          );
        webhookSecretConfigured = Boolean(
          resolved.decryptedSecrets.webhookSecret?.trim(),
        );
      } catch {
        webhookSecretConfigured = false;
      }
    }

    if (!webhookSecretConfigured) {
      throw new ServiceUnavailableException(
        'Checkout indisponível: segredo de assinatura do webhook Stripe não configurado.',
      );
    }
  }

  async listAvailableProducts() {
    const products = await this.prisma.product.findMany({
      where: {
        status: ProductStatus.ACTIVE,
        code: 'TREINO-ESSENCIAL',
      },
      select: {
        code: true,
        name: true,
        description: true,
        price: true,
        currency: true,
        billingType: true,
        billingInterval: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    return products.map((product) => ({
      ...product,
      price: product.price.toFixed(2),
    }));
  }

  async createSession(
    input: CreateCheckoutDto,
    tracking: CheckoutTrackingContext = { clientUserAgent: null },
    requestIdempotencyKey: string = randomUUID(),
  ) {
    if (this.config.get<string>('CHECKOUT_ENABLED') !== 'true') {
      throw new ServiceUnavailableException(
        'As vendas ainda não foram liberadas.',
      );
    }
    await this.assertWebhookProcessingReady();
    const stripe = await this.getStripeClient();
    if (
      input.productCode !== 'TREINO-ESSENCIAL' &&
      input.productCode !== 'CONSULTORIA-ACOMPANHADA'
    ) {
      throw new BadRequestException(
        'Produto indisponível para esta etapa do lançamento.',
      );
    }
    const isConsultoria = input.productCode === 'CONSULTORIA-ACOMPANHADA';
    const applyUpgradeCoupon =
      isConsultoria && input.applyUpgradeCoupon === true;

    const idempotencyKey = requestIdempotencyKey.trim().toLowerCase();
    if (!UUID_V4_PATTERN.test(idempotencyKey)) {
      throw new BadRequestException(
        'Cabeçalho Idempotency-Key ausente ou inválido.',
      );
    }

    const checkoutMode =
      this.config.get<string>('STRIPE_CHECKOUT_MODE') ?? 'session';
    if (!['session', 'payment_link'].includes(checkoutMode)) {
      throw new ServiceUnavailableException(
        'Modo de checkout Stripe não configurado corretamente.',
      );
    }
    const successUrl =
      checkoutMode === 'session'
        ? this.requireUrl('CHECKOUT_SUCCESS_URL')
        : null;
    const cancelUrl =
      checkoutMode === 'session'
        ? this.requireUrl('CHECKOUT_CANCEL_URL')
        : null;
    const name = input.name.trim();
    const phone = input.phoneE164.trim();
    const email = input.email?.trim().toLowerCase() || null;
    const fingerprint = this.createRequestFingerprint({
      name,
      email,
      phone,
      productCode: input.productCode,
      whatsappConsent: input.whatsappConsent,
      marketingConsent: input.marketingConsent === true,
      leadId: input.leadId ?? null,
      countryCode: input.countryCode?.toUpperCase() ?? null,
      ...(applyUpgradeCoupon ? { applyUpgradeCoupon } : {}),
    });

    const product = await this.prisma.product.findFirst({
      where: { code: input.productCode, status: ProductStatus.ACTIVE },
    });
    if (!product) throw new BadRequestException('Plano indisponível.');
    const expectedBilling = isConsultoria
      ? ProductBillingType.RECURRING
      : ProductBillingType.ONE_TIME;
    if (product.billingType !== expectedBilling) {
      throw new BadRequestException('Produto indisponível para esta etapa.');
    }
    if (isConsultoria && checkoutMode === 'payment_link') {
      throw new ServiceUnavailableException(
        'Consultoria exige checkout em modo sessão.',
      );
    }
    const marketPrice = priceForCountry(
      isConsultoria ? 'CONSULTORIA-ACOMPANHADA' : 'TREINO-ESSENCIAL',
      input.countryCode,
    );
    const market = resolveMarket(input.countryCode);
    const language = marketLanguage(input.countryCode);
    const pricedProduct = {
      ...product,
      price: marketPrice.amount as never,
      currency: marketPrice.currency,
      stripePriceId: marketPrice.stripePriceId,
    };
    const listAmount = Number(marketPrice.amount);
    const discountAmount = applyUpgradeCoupon
      ? Number(priceForCountry('TREINO-ESSENCIAL', input.countryCode).amount)
      : 0;
    const firstMonthTotal = (listAmount - discountAmount).toFixed(2);
    if (applyUpgradeCoupon && !marketPrice.upgradeCouponId) {
      throw new ServiceUnavailableException(
        'Cupom de upgrade não configurado.',
      );
    }
    let order = await this.findCheckoutOrder(idempotencyKey);
    if (order) this.assertSameCheckoutRequest(order, fingerprint);

    if (!order && isConsultoria) {
      await this.assertConsultoriaCapacity();
      if (applyUpgradeCoupon) {
        await this.assertUpgradeCouponEligible(phone, market);
      }
    }
    if (!order) {
      const orderId = randomUUID();
      try {
        const customer = await this.prisma.$transaction(async (tx) => {
          const savedCustomer = await tx.customer.upsert({
            where: { phoneE164: phone },
            create: {
              name,
              email,
              phoneE164: phone,
              whatsappOptInAt: input.whatsappConsent ? new Date() : null,
              whatsappMarketingConsentAt: input.marketingConsent
                ? new Date()
                : null,
              consentEvents: {
                create: [
                  ...(input.whatsappConsent
                    ? [
                        {
                          purpose: ConsentPurpose.TRANSACTIONAL_WHATSAPP,
                          channel: ConsentChannel.WHATSAPP,
                          action: ConsentAction.GRANTED,
                          source: 'checkout',
                          policyVersion: 'checkout-v1',
                          consentText:
                            'Autorizo mensagens transacionais sobre minha compra, entrega e atendimento pelo WhatsApp.',
                          idempotencyKey:
                            'checkout:' +
                            idempotencyKey +
                            ':transactional-whatsapp',
                        },
                      ]
                    : []),
                  ...(input.marketingConsent
                    ? [
                        {
                          purpose: ConsentPurpose.MARKETING_COMMUNICATION,
                          channel: ConsentChannel.WHATSAPP,
                          action: ConsentAction.GRANTED,
                          source: 'checkout',
                          policyVersion: 'checkout-v1',
                          consentText:
                            'Quero receber novidades e ofertas do Treinador Ruan por WhatsApp.',
                          idempotencyKey:
                            'checkout:' +
                            idempotencyKey +
                            ':marketing-whatsapp',
                        },
                      ]
                    : []),
                ],
              },
            },
            // An unauthenticated checkout cannot mutate an existing customer's
            // profile or consent. Ownership is only checked in WhatsApp later.
            update: {},
          });

          let attributedLeadId: string | null = null;
          if (input.leadId) {
            const lead = await tx.lead.findUnique({
              where: { id: input.leadId },
              select: { id: true, email: true, phoneE164: true },
            });
            const contactMatches = Boolean(
              lead &&
              ((lead.phoneE164 && lead.phoneE164 === phone) ||
                (lead.email && email && lead.email.toLowerCase() === email)),
            );
            if (!lead || !contactMatches) {
              throw new BadRequestException(
                'O contato informado n?o corresponde ao lead registrado.',
              );
            }
            attributedLeadId = lead.id;
          }

          await tx.order.create({
            data: {
              id: orderId,
              leadId: attributedLeadId,
              customerId: savedCustomer.id,
              provider: PROVIDER,
              providerOrderId: `pending_${orderId}`,
              checkoutRequestKey: idempotencyKey,
              checkoutRequestFingerprint: fingerprint,
              currency: pricedProduct.currency,
              market,
              countryCode: input.countryCode?.toUpperCase() ?? null,
              language,
              total: firstMonthTotal,
              listAmount: listAmount.toFixed(2),
              discountAmount: discountAmount.toFixed(2),
              couponId: applyUpgradeCoupon ? marketPrice.upgradeCouponId : null,
              metaMarketingConsent: input.marketingTrackingConsent === true,
              metaFbp:
                input.marketingTrackingConsent === true
                  ? (input.metaFbp ?? null)
                  : null,
              metaFbc:
                input.marketingTrackingConsent === true
                  ? (input.metaFbc ?? null)
                  : null,
              metaClientUserAgent:
                input.marketingTrackingConsent === true
                  ? tracking.clientUserAgent
                  : null,
              metaPurchaseEventId: randomUUID(),
              items: {
                create: {
                  productId: product.id,
                  productCodeSnapshot: product.code,
                  productNameSnapshot: product.name,
                  unitPriceSnapshot: firstMonthTotal,
                  quantity: 1,
                },
              },
            },
          });

          return savedCustomer;
        });

        order = {
          id: orderId,
          customerId: customer.id,
          providerOrderId: `pending_${orderId}`,
          status: 'PENDING',
          checkoutRequestFingerprint: fingerprint,
          createdAt: new Date(),
        };
      } catch (error) {
        if (!this.isUniqueConstraintError(error)) throw error;

        // Concurrent requests with the same idempotency key converge on the
        // first committed order instead of creating a second payment attempt.
        order = await this.findCheckoutOrder(idempotencyKey);
        if (!order) throw error;
        this.assertSameCheckoutRequest(order, fingerprint);
      }
    }

    if (order.status !== 'PENDING') {
      throw new ConflictException(
        'Esta solicitação de checkout já foi processada. Inicie uma nova tentativa se necessário.',
      );
    }

    if (
      order.providerOrderId.startsWith('pending_') &&
      Date.now() - order.createdAt.getTime() >
        STRIPE_IDEMPOTENCY_RECOVERY_WINDOW_MS
    ) {
      throw new ConflictException(
        'Esta tentativa antiga precisa de reconciliação antes de um novo pagamento.',
      );
    }

    if (order.providerOrderId.startsWith('plink_')) {
      try {
        const existingLink = await stripe.paymentLinks.retrieve(
          order.providerOrderId,
        );
        if (existingLink.active && existingLink.url) {
          return {
            checkoutUrl: existingLink.url,
            orderReference: order.id,
          };
        }
        throw new ConflictException(
          'Este link de pagamento já foi utilizado ou desativado.',
        );
      } catch (error) {
        if (error instanceof ConflictException) throw error;
        this.logger.warn('Unable to retrieve an existing Stripe payment link.');
        throw new ServiceUnavailableException(
          'Não foi possível recuperar o link de pagamento. Tente novamente.',
        );
      }
    }

    if (!order.providerOrderId.startsWith('pending_')) {
      try {
        const existingSession = await stripe.checkout.sessions.retrieve(
          order.providerOrderId,
        );
        if (existingSession.status === 'open' && existingSession.url) {
          return {
            checkoutUrl: existingSession.url,
            orderReference: order.id,
          };
        }
        if (existingSession.status === 'expired') {
          throw new GoneException(
            'Esta sessão de pagamento expirou. Inicie uma nova tentativa.',
          );
        }
        throw new ConflictException(
          'Esta sessão de pagamento já foi concluída ou está sendo processada.',
        );
      } catch (error) {
        if (
          error instanceof ConflictException ||
          error instanceof GoneException
        ) {
          throw error;
        }
        this.logger.warn(
          'Unable to retrieve an existing Stripe checkout session.',
        );
        throw new ServiceUnavailableException(
          'Não foi possível recuperar a tentativa de pagamento. Tente novamente.',
        );
      }
    }

    if (checkoutMode === 'payment_link') {
      return this.createPaymentLink(
        order,
        pricedProduct,
        idempotencyKey,
        stripe,
      );
    }

    const metadata = {
      orderId: order.id,
      localCustomerId: order.customerId,
      productCode: product.code,
      market,
      countryCode: input.countryCode?.toUpperCase() ?? '',
      language,
    };

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create(
        {
          mode: isConsultoria ? 'subscription' : 'payment',
          ...(applyUpgradeCoupon
            ? { discounts: [{ coupon: marketPrice.upgradeCouponId! }] }
            : {}),
          expires_at:
            Math.floor(Date.now() / 1000) + CHECKOUT_SESSION_TTL_SECONDS,
          success_url: `${successUrl!}${successUrl!.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: cancelUrl!,
          customer_email: email ?? undefined,
          client_reference_id: order.customerId,
          phone_number_collection: { enabled: true },
          line_items: [
            {
              quantity: 1,
              price: pricedProduct.stripePriceId,
            },
          ],
          ...(isConsultoria
            ? { subscription_data: { trial_period_days: 1, metadata } }
            : { payment_intent_data: { metadata } }),
          metadata,
        },
        { idempotencyKey: `checkout-session:${idempotencyKey}` },
      );
    } catch (error) {
      this.logger.warn(
        'Stripe checkout creation failed: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      // Keep the local order PENDING. A retry with the same request key uses
      // the same Stripe idempotency key and can recover the original session.
      throw new ServiceUnavailableException(
        'Não foi possível iniciar o pagamento. Tente novamente.',
      );
    }

    if (!session.url) {
      this.logger.warn('Stripe returned a checkout session without a URL.');
      throw new ServiceUnavailableException(
        'O provedor não retornou um checkout disponível. Tente novamente.',
      );
    }

    try {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { providerOrderId: session.id },
      });
    } catch (error) {
      this.logger.error(
        'Stripe session was created but its local reference could not be saved: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      // Do not cancel the order or create a new session. The same
      // Idempotency-Key lets a retry recover the Stripe session safely.
      throw new ServiceUnavailableException(
        'O pagamento foi preparado, mas a confirmação local está pendente. Tente novamente.',
      );
    }

    return { checkoutUrl: session.url, orderReference: order.id };
  }

  async createDirectSession(
    input: {
      productCode: string;
      countryCode?: string;
      marketingTrackingConsent?: boolean;
      metaFbp?: string;
      metaFbc?: string;
    },
    tracking: CheckoutTrackingContext = { clientUserAgent: null },
    requestIdempotencyKey: string = randomUUID(),
  ): Promise<{ checkoutUrl: string }> {
    if (this.config.get<string>('CHECKOUT_ENABLED') !== 'true') {
      throw new ServiceUnavailableException(
        'As vendas ainda não foram liberadas.',
      );
    }

    await this.assertWebhookProcessingReady();

    const idempotencyKey = requestIdempotencyKey.trim().toLowerCase();
    if (!UUID_V4_PATTERN.test(idempotencyKey)) {
      throw new BadRequestException(
        'Cabeçalho Idempotency-Key ausente ou inválido.',
      );
    }

    const orderIdSecret = this.config.get<string>(
      'CHECKOUT_ACCESS_TOKEN_SECRET',
    );
    if (!orderIdSecret || orderIdSecret.length < 32) {
      throw new ServiceUnavailableException(
        'Segredo de idempotência do checkout não configurado.',
      );
    }
    const orderIdDigest = createHmac('sha256', orderIdSecret)
      .update('direct-checkout-order:v1:' + idempotencyKey)
      .digest();
    const orderIdBytes = Buffer.from(orderIdDigest.subarray(0, 16));
    orderIdBytes[6] = (orderIdBytes[6] & 0x0f) | 0x40;
    orderIdBytes[8] = (orderIdBytes[8] & 0x3f) | 0x80;
    const orderIdHex = orderIdBytes.toString('hex');
    const orderId =
      orderIdHex.slice(0, 8) +
      '-' +
      orderIdHex.slice(8, 12) +
      '-' +
      orderIdHex.slice(12, 16) +
      '-' +
      orderIdHex.slice(16, 20) +
      '-' +
      orderIdHex.slice(20);

    const stripe = await this.getStripeClient();
    const product = await this.prisma.product.findFirst({
      where: { code: input.productCode, status: ProductStatus.ACTIVE },
      select: {
        code: true,
        billingType: true,
      },
    });

    if (
      !product ||
      product.code !== 'TREINO-ESSENCIAL' ||
      product.billingType !== ProductBillingType.ONE_TIME
    ) {
      throw new BadRequestException('Produto indisponível para esta etapa.');
    }
    const directPrice = priceForCountry('TREINO-ESSENCIAL', input.countryCode);

    const successUrl = this.requireUrl('CHECKOUT_SUCCESS_URL');
    const cancelUrl = new URL(this.requireUrl('CHECKOUT_CANCEL_URL'));
    cancelUrl.searchParams.set('checkout', 'cancelled');

    const trackingConsent = input.marketingTrackingConsent === true;
    const metadata = {
      flow: 'direct_v1',
      orderId,
      productCode: product.code,
      marketingTrackingConsent: trackingConsent ? 'true' : 'false',
      metaFbp: trackingConsent ? (input.metaFbp ?? '') : '',
      metaFbc: trackingConsent ? (input.metaFbc ?? '') : '',
      metaClientUserAgent:
        trackingConsent && tracking.clientUserAgent
          ? tracking.clientUserAgent.slice(0, 500)
          : '',
    };

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create(
        {
          mode: 'payment',
          customer_creation: 'always',
          phone_number_collection: { enabled: true },
          name_collection: { individual: { enabled: true } },
          line_items: [{ quantity: 1, price: directPrice.stripePriceId }],
          success_url: `${successUrl}${successUrl.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: cancelUrl.toString(),
          metadata,
          payment_intent_data: { metadata },
        },
        { idempotencyKey: `direct-checkout:${idempotencyKey}` },
      );
    } catch (error) {
      this.logger.warn(
        'Stripe direct checkout creation failed: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      throw new ServiceUnavailableException(
        'Não foi possível iniciar o pagamento. Tente novamente.',
      );
    }

    if (!session.url || !session.url.startsWith('https://')) {
      throw new ServiceUnavailableException(
        'O provedor não retornou um checkout seguro disponível.',
      );
    }

    return { checkoutUrl: session.url };
  }

  private async createPaymentLink(
    order: CheckoutOrderReference,
    product: { code: string; stripePriceId: string | null },
    idempotencyKey: string,
    stripe: Stripe,
  ): Promise<{ checkoutUrl: string; orderReference: string }> {
    const businessPhone = this.config
      .get<string>('WHATSAPP_PUBLIC_NUMBER')
      ?.replace(/\D/g, '');
    const tokenSecret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!businessPhone || !/^[1-9]\d{7,14}$/.test(businessPhone)) {
      throw new ServiceUnavailableException(
        'Número de WhatsApp do atendimento não configurado.',
      );
    }
    if (!tokenSecret || tokenSecret.length < 32) {
      throw new ServiceUnavailableException(
        'Segredo de acesso do checkout não configurado.',
      );
    }
    if (!product.stripePriceId) {
      throw new ServiceUnavailableException(
        'Preço Stripe do produto não configurado.',
      );
    }

    const publicBaseUrl = this.config
      .get<string>('CHECKOUT_PUBLIC_URL')
      ?.trim();
    let postPaymentUrl: string;
    if (publicBaseUrl) {
      try {
        const parsedUrl = new URL(publicBaseUrl);
        if (
          parsedUrl.protocol !== 'https:' ||
          !parsedUrl.hostname ||
          parsedUrl.username ||
          parsedUrl.password ||
          parsedUrl.search ||
          parsedUrl.hash
        ) {
          throw new Error('Invalid checkout public URL');
        }
        const publicPath = parsedUrl.pathname.replace(/\/+$/, '');
        postPaymentUrl =
          parsedUrl.origin +
          publicPath +
          '/checkout-success?session_id={CHECKOUT_SESSION_ID}';
      } catch {
        throw new ServiceUnavailableException(
          'URL pública do checkout deve ser HTTPS e válida.',
        );
      }
    } else {
      const expiresAt = Math.floor(Date.now() / 1000) + 48 * 60 * 60;
      const accessToken = signCheckoutAccessToken(
        { version: 1, orderId: order.id, expiresAt },
        tokenSecret,
      );
      const message =
        'Olá! Quero iniciar meu atendimento do Treinador Ruan. [TR-ACCESS:' +
        accessToken +
        ']';
      postPaymentUrl =
        'https://wa.me/' +
        businessPhone +
        '?text=' +
        encodeURIComponent(message);
    }
    const metadata = {
      app: 'treinador-ruan-business',
      orderId: order.id,
      localCustomerId: order.customerId,
      productCode: product.code,
      environment: resolveStripeEnvironment((key) =>
        this.config.get<string>(key),
      ).appEnvironment,
    };

    let paymentLink: Stripe.PaymentLink;
    try {
      paymentLink = await stripe.paymentLinks.create(
        {
          line_items: [{ price: product.stripePriceId, quantity: 1 }],
          metadata,
          payment_intent_data: { metadata },
          restrictions: { completed_sessions: { limit: 1 } },
          after_completion: {
            type: 'redirect',
            redirect: { url: postPaymentUrl },
          },
        },
        { idempotencyKey: 'payment-link:' + idempotencyKey },
      );
    } catch (error) {
      this.logger.warn(
        'Stripe payment link creation failed: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      throw new ServiceUnavailableException(
        'Não foi possível preparar o link de pagamento. Tente novamente.',
      );
    }

    if (!paymentLink.url) {
      throw new ServiceUnavailableException(
        'A Stripe não retornou um link de pagamento disponível.',
      );
    }

    try {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { providerOrderId: paymentLink.id },
      });
    } catch (error) {
      this.logger.error(
        'Stripe payment link was created but its local reference could not be saved: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      throw new ServiceUnavailableException(
        'O link foi preparado, mas a confirmação local está pendente. Tente novamente.',
      );
    }

    return { checkoutUrl: paymentLink.url, orderReference: order.id };
  }

  private async assertConsultoriaCapacity(): Promise<void> {
    const priceIds = ['BR', 'PT', 'DE', 'US', 'CA', null].map(
      (c) => priceForCountry('CONSULTORIA-ACOMPANHADA', c).stripePriceId,
    );
    const [active, pending] = await Promise.all([
      this.prisma.stripeSubscription.count({
        where: {
          stripePriceId: { in: [...new Set(priceIds)] },
          status: { in: ['active', 'trialing', 'past_due'] },
        },
      }),
      this.prisma.order.count({
        where: {
          status: 'PENDING',
          createdAt: {
            gt: new Date(Date.now() - CONSULTORIA_PENDING_WINDOW_MS),
          },
          items: { some: { productCodeSnapshot: 'CONSULTORIA-ACOMPANHADA' } },
        },
      }),
    ]);
    if (active + pending >= CONSULTORIA_CAPACITY) {
      throw new ConflictException(
        'Capacidade da Consultoria lotada no momento. Entre para a lista de espera.',
      );
    }
  }

  private async assertUpgradeCouponEligible(
    phone: string,
    market: string,
  ): Promise<void> {
    const windowDays = Number(
      this.config.get<string>('CONSULTORIA_UPGRADE_WINDOW_DAYS') ?? '30',
    );
    const since = new Date(
      Date.now() -
        (Number.isFinite(windowDays) && windowDays > 0 ? windowDays : 30) *
          86400000,
    );
    const customer = await this.prisma.customer.findUnique({
      where: { phoneE164: phone },
      select: { id: true },
    });
    const eligible = customer
      ? await this.prisma.order.findFirst({
          where: {
            customerId: customer.id,
            status: 'PAID',
            market,
            paidAt: { gte: since },
            items: { some: { productCodeSnapshot: 'TREINO-ESSENCIAL' } },
          },
          select: { id: true },
        })
      : null;
    const alreadyUsed = customer
      ? await this.prisma.order.findFirst({
          where: {
            customerId: customer.id,
            status: 'PAID',
            couponId: { not: null },
            items: { some: { productCodeSnapshot: 'CONSULTORIA-ACOMPANHADA' } },
          },
          select: { id: true },
        })
      : null;
    if (!eligible || alreadyUsed) {
      throw new BadRequestException(
        'Cupom de upgrade válido somente para quem pagou o Protocolo Essencial neste mercado dentro da janela de upgrade, uma única vez.',
      );
    }
  }

  private async findCheckoutOrder(
    idempotencyKey: string,
  ): Promise<CheckoutOrderReference | null> {
    return await this.prisma.order.findUnique({
      where: { checkoutRequestKey: idempotencyKey },
      select: {
        id: true,
        customerId: true,
        providerOrderId: true,
        status: true,
        checkoutRequestFingerprint: true,
        createdAt: true,
      },
    });
  }

  private assertSameCheckoutRequest(
    order: CheckoutOrderReference,
    fingerprint: string,
  ): void {
    if (order.checkoutRequestFingerprint !== fingerprint) {
      throw new ConflictException(
        'A mesma chave de idempotência não pode ser reutilizada com dados diferentes.',
      );
    }
  }

  private createRequestFingerprint(input: {
    name: string;
    email: string | null;
    phone: string;
    productCode: string;
    whatsappConsent: boolean;
    marketingConsent: boolean;
    leadId: string | null;
    countryCode: string | null;
    applyUpgradeCoupon?: boolean;
  }): string {
    const secret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!secret || secret.length < 32) {
      throw new ServiceUnavailableException(
        'Segredo de idempotência do checkout não configurado.',
      );
    }

    const fingerprintKey = createHmac('sha256', secret)
      .update('checkout-request-fingerprint:v1')
      .digest();
    return createHmac('sha256', fingerprintKey)
      .update(JSON.stringify(input))
      .digest('hex');
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  private requireUrl(key: string): string {
    const value = this.config.get<string>(key);
    if (!value)
      throw new ServiceUnavailableException(`Configuração ${key} ausente.`);
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol))
        throw new Error('invalid protocol');
      return url.toString();
    } catch {
      throw new ServiceUnavailableException(`Configuração ${key} inválida.`);
    }
  }
}
