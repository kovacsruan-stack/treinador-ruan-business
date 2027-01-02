import {
  ConflictException,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import Stripe from 'stripe';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { isStripeSessionPaid } from '../../../shared/stripe-environment';
import {
  createCheckoutAccessTokenSignature,
  signCheckoutAccessToken,
} from './checkout-access-token';
import { IntegrationConfigService } from '../../integrations/application/integration-config.service';

const TOKEN_TTL_SECONDS = 48 * 60 * 60;
const TOKEN_PREFIX = '[TR-ACCESS:';

interface AccessTokenPayload {
  version: 1;
  orderId: string;
  expiresAt: number;
}

interface TriageTokenPayload {
  version: 1;
  purpose: 'essential-triage';
  orderId: string;
  expiresAt: number;
}

export interface CheckoutConfirmationResult {
  status: 'PROCESSING' | 'PAID';
  channelStatus?: 'AVAILABLE' | 'CONSENT_REQUIRED' | 'NOT_CONFIGURED';
  whatsappUrl?: string;
  expiresAt?: string;
  triageToken?: string;
  /** Mesmo event_id do Purchase CAPI (dedupe browser x servidor). */
  purchaseEventId?: string;
  value?: number;
  currency?: string;
}

@Injectable()
export class CheckoutConversationLinkService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Optional() private readonly integrationConfigs?: IntegrationConfigService,
  ) {
    const secretKey = config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = secretKey
      ? new Stripe(secretKey, { timeout: 5000, maxNetworkRetries: 0 })
      : null;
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
          return new Stripe(secretKey, { timeout: 5000, maxNetworkRetries: 0 });
        }
      } catch {
        // Fall back to environment configuration
      }
    }
    if (this.stripe) {
      return this.stripe;
    }
    throw new ServiceUnavailableException(
      'Confirmação de pagamento indisponível.',
    );
  }

  async createConfirmation(
    sessionId: string,
    includeWhatsAppLink = true,
  ): Promise<CheckoutConfirmationResult> {
    if (
      !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId) ||
      sessionId.length > 255
    ) {
      throw new ConflictException('Sessão de pagamento inválida.');
    }
    const stripe = await this.getStripeClient();

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch {
      throw new ConflictException(
        'Não foi possível confirmar esta sessão de pagamento.',
      );
    }

    if (!isStripeSessionPaid(session.payment_status)) {
      return { status: 'PROCESSING' };
    }

    const orderId = session.metadata?.orderId;
    const paymentLinkId = typeof session.payment_link === 'string' ? session.payment_link : session.payment_link?.id;
    if (!orderId && !paymentLinkId)
      throw new ConflictException(
        'Pedido não associado à sessão de pagamento.',
      );

    const order = await this.prisma.order.findFirst({
      where: {
          OR: [
            { id: orderId ?? '' },
            { providerOrderId: session.id },
            ...(paymentLinkId ? [{ providerOrderId: paymentLinkId }] : []),
          ],
        }, orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        provider: true,
        providerOrderId: true,
        status: true,
        total: true,
        currency: true,
        metaMarketingConsent: true,
        metaPurchaseEventId: true,
        customer: { select: { phoneE164: true } },
        items: { select: { productCodeSnapshot: true } },
      },
    });
    if (
      !order ||
      order.provider !== 'stripe' ||
      (order.providerOrderId !== session.id && order.providerOrderId !== paymentLinkId)
    ) {
      throw new ConflictException('Sessão não corresponde a um pedido válido.');
    }
    if (
      order.status === 'REFUNDED' ||
      order.status === 'CHARGEBACK' ||
      order.status === 'CANCELED'
    ) {
      throw new ConflictException('Este pedido não possui acesso ativo.');
    }
    // The signed link is issued only after the Stripe webhook has persisted PAID.
    if (order.status !== 'PAID') return { status: 'PROCESSING' };

    const businessPhone = this.config
      .get<string>('WHATSAPP_PUBLIC_NUMBER')
      ?.replace(/\D/g, '');
    const tokenSecret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
    const purchaseValue = Number(order.total);
    const purchaseTracking =
      order.metaMarketingConsent &&
      order.metaPurchaseEventId &&
      order.currency &&
      Number.isFinite(purchaseValue) &&
      purchaseValue > 0
        ? {
            purchaseEventId: order.metaPurchaseEventId,
            value: purchaseValue,
            currency: order.currency,
          }
        : {};
    const hasEssentialProduct = order.items.some(
      (item) => item.productCodeSnapshot === 'TREINO-ESSENCIAL',
    );
    const triageToken =
      hasEssentialProduct && tokenSecret && tokenSecret.length >= 32
        ? this.signTriageToken({
            version: 1,
            purpose: 'essential-triage',
            orderId: order.id,
            expiresAt,
          })
        : undefined;

    // Payment confirmation and public triage remain independent from WhatsApp setup.
    if (
      !businessPhone ||
      !/^\d{8,15}$/.test(businessPhone) ||
      !tokenSecret ||
      tokenSecret.length < 32
    ) {
      return {
        status: 'PAID',
        channelStatus: 'NOT_CONFIGURED',
        ...purchaseTracking,
        ...(triageToken ? { triageToken } : {}),
      };
    }

    if (!includeWhatsAppLink) {
      return {
        status: 'PAID',
        channelStatus: 'CONSENT_REQUIRED',
        ...purchaseTracking,
        ...(triageToken ? { triageToken } : {}),
      };
    }

    const token = this.signToken({ version: 1, orderId: order.id, expiresAt });
    const shortOrderId = order.id.slice(0, 8).toUpperCase();
    const message = `Olá! Acabei de finalizar minha compra do Treino Essencial. Meu pedido: #${shortOrderId}. Gostaria de receber as orientações para começar e continuar meu atendimento por aqui. ${TOKEN_PREFIX}${token}]`;
    return {
      status: 'PAID',
      channelStatus: 'AVAILABLE',
      whatsappUrl: `https://wa.me/${businessPhone}?text=${encodeURIComponent(message)}`,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
      ...purchaseTracking,
      ...(triageToken ? { triageToken } : {}),
    };
  }

  async recordWhatsAppConsent(
    sessionId: string,
    marketingConsent: boolean,
  ): Promise<CheckoutConfirmationResult> {
    const confirmation = await this.createConfirmation(sessionId, true);
    if (
      confirmation.status !== 'PAID' ||
      confirmation.channelStatus !== 'AVAILABLE'
    ) {
      return confirmation;
    }

    const stripe = await this.getStripeClient();
    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch {
      throw new ConflictException(
        'Não foi possível validar a compra para registrar o consentimento.',
      );
    }

    const orderId = session.metadata?.orderId;
    const paymentLinkId = typeof session.payment_link === 'string' ? session.payment_link : session.payment_link?.id;
    if ((!orderId && !paymentLinkId) || session.payment_status !== 'paid') {
      throw new ConflictException('A compra ainda não está confirmada.');
    }

    const order = await this.prisma.order.findFirst({
      where: {
          OR: [
            { id: orderId ?? '' },
            { providerOrderId: session.id },
            ...(paymentLinkId ? [{ providerOrderId: paymentLinkId }] : []),
          ],
        }, orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        customerId: true,
        provider: true,
        providerOrderId: true,
        status: true,
      },
    });
    if (
      !order ||
      order.provider !== 'stripe' ||
      (order.providerOrderId !== session.id && order.providerOrderId !== paymentLinkId) ||
      order.status !== 'PAID'
    ) {
      throw new ConflictException(
        'Pedido não está elegível para iniciar o atendimento.',
      );
    }

    const occurredAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          whatsappOptInAt: occurredAt,
          ...(marketingConsent
            ? {
                whatsappMarketingConsentAt: occurredAt,
                whatsappMarketingOptOutAt: null,
              }
            : {}),
        },
        select: { id: true },
      });

      await tx.customerConsentEvent.upsert({
        where: {
          idempotencyKey: `checkout:${order.id}:whatsapp:transactional:v1`,
        },
        create: {
          customerId: order.customerId,
          purpose: 'TRANSACTIONAL_WHATSAPP',
          channel: 'WHATSAPP',
          action: 'GRANTED',
          source: 'checkout_success_page',
          policyVersion: 'whatsapp-transactional-v1',
          consentText:
            'Autorizo receber pelo WhatsApp mensagens relacionadas a esta compra, incluindo orientações de acesso, início do treino e suporte. Posso cancelar a qualquer momento.',
          idempotencyKey: `checkout:${order.id}:whatsapp:transactional:v1`,
          occurredAt,
        },
        update: {},
      });

      if (marketingConsent) {
        await tx.customerConsentEvent.upsert({
          where: {
            idempotencyKey: `checkout:${order.id}:whatsapp:marketing:v1`,
          },
          create: {
            customerId: order.customerId,
            purpose: 'MARKETING_COMMUNICATION',
            channel: 'WHATSAPP',
            action: 'GRANTED',
            source: 'checkout_success_page',
            policyVersion: 'whatsapp-marketing-v1',
            consentText:
              'Quero receber novidades, conteúdos e ofertas do Treinador Ruan pelo WhatsApp. Posso cancelar a qualquer momento.',
            idempotencyKey: `checkout:${order.id}:whatsapp:marketing:v1`,
            occurredAt,
          },
          update: {},
        });
      }
    });

    return confirmation;
  }

  async validateTriageToken(token: string): Promise<string | null> {
    const payload = this.verifyTriageToken(token);
    if (!payload || payload.expiresAt <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    const order = await this.prisma.order.findFirst({
      where: { id: payload.orderId },
      select: {
        id: true,
        status: true,
        items: { select: { productCodeSnapshot: true } },
      },
    });

    if (
      order?.status !== 'PAID' ||
      !order.items.some(
        (item) => item.productCodeSnapshot === 'TREINO-ESSENCIAL',
      )
    ) {
      return null;
    }

    return order.id;
  }

  async validateInboundToken(
    token: string,
    senderPhoneE164: string,
  ): Promise<boolean> {
    const payload = this.verifyToken(token);
    if (!payload || !/^\+[1-9]\d{7,14}$/.test(senderPhoneE164)) return false;
    if (payload.expiresAt <= Math.floor(Date.now() / 1000)) return false;

    const order = await this.prisma.order.findFirst({
      where: { id: payload.orderId },
      select: {
        id: true,
        provider: true,
        providerOrderId: true,
        status: true,
        total: true,
        currency: true,
        customer: { select: { phoneE164: true } },
      },
    });
    if (!order || order.customer.phoneE164 !== senderPhoneE164) return false;
    if (order.status === 'PAID') return true;

    // A successful Payment Link redirect can reach WhatsApp before the durable
    // webhook worker has persisted PAID. Verify the settled Checkout Session
    // directly with Stripe rather than trusting the redirect alone.
    if (
      order.status !== 'PENDING' ||
      order.provider !== 'stripe' ||
      !order.providerOrderId.startsWith('plink_')
    ) {
      return false;
    }
    return this.hasPaidPaymentLinkSession(
      order.id,
      order.providerOrderId,
      Number(order.total),
      order.currency,
    );
  }

  private async hasPaidPaymentLinkSession(
    orderId: string,
    paymentLinkId: string,
    total: number,
    currency: string,
  ): Promise<boolean> {
    if (!this.stripe) return false;
    const expectedAmount = Math.round(total * 100);
    if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0) {
      return false;
    }
    try {
      const sessions = await this.stripe.checkout.sessions.list({
        payment_link: paymentLinkId,
        limit: 10,
      });
      return sessions.data.some((session) => {
        const sessionPaymentLinkId =
          typeof session.payment_link === 'string'
            ? session.payment_link
            : session.payment_link?.id;
        return (
          session.payment_status === 'paid' &&
          session.metadata?.orderId === orderId &&
          sessionPaymentLinkId === paymentLinkId &&
          session.amount_total === expectedAmount &&
          session.currency?.toUpperCase() === currency
        );
      });
    } catch {
      return false;
    }
  }

  private signTriageToken(payload: TriageTokenPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${encoded}.${this.signature(encoded)}`;
  }

  private verifyTriageToken(token: string): TriageTokenPayload | null {
    const secret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!secret || secret.length < 32 || token.length > 1024) return null;
    const parts = token.split('.');
    if (
      parts.length !== 2 ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
    )
      return null;

    const [encoded, providedSignature] = parts;
    const expected = Buffer.from(this.signature(encoded));
    const provided = Buffer.from(providedSignature);
    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    )
      return null;

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<TriageTokenPayload>;
      if (
        payload.version !== 1 ||
        payload.purpose !== 'essential-triage' ||
        typeof payload.orderId !== 'string' ||
        !/^[0-9a-f-]{36}$/i.test(payload.orderId) ||
        typeof payload.expiresAt !== 'number' ||
        !Number.isInteger(payload.expiresAt)
      )
        return null;
      return payload as TriageTokenPayload;
    } catch {
      return null;
    }
  }

  private signToken(payload: AccessTokenPayload): string {
    const secret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!secret || secret.length < 32) {
      throw new ServiceUnavailableException(
        'A segurança do link de atendimento ainda não está configurada.',
      );
    }
    return signCheckoutAccessToken(payload, secret);
  }

  private verifyToken(token: string): AccessTokenPayload | null {
    const secret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!secret || secret.length < 32 || token.length > 1024) return null;
    const parts = token.split('.');
    if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0])) return null;
    const [encoded, providedSignature] = parts;
    const expectedSignature = this.signature(encoded);
    const expected = Buffer.from(expectedSignature);
    const provided = Buffer.from(providedSignature);
    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    )
      return null;
    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<AccessTokenPayload>;
      if (
        payload.version !== 1 ||
        typeof payload.orderId !== 'string' ||
        !/^[0-9a-f-]{36}$/i.test(payload.orderId) ||
        typeof payload.expiresAt !== 'number' ||
        !Number.isInteger(payload.expiresAt)
      )
        return null;
      return payload as AccessTokenPayload;
    } catch {
      return null;
    }
  }

  private signature(value: string): string {
    const secret = this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    if (!secret || secret.length < 32) {
      throw new ServiceUnavailableException(
        'A segurança do link de atendimento ainda não está configurada.',
      );
    }
    return createCheckoutAccessTokenSignature(value, secret);
  }
}
