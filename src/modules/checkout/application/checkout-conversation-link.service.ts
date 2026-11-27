import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import Stripe from 'stripe';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

const TOKEN_TTL_SECONDS = 48 * 60 * 60;
const TOKEN_PREFIX = '[TR-ACCESS:';

interface AccessTokenPayload {
  version: 1;
  orderId: string;
  expiresAt: number;
}

export interface CheckoutConfirmationResult {
  status: 'PROCESSING' | 'PAID';
  channelStatus?: 'AVAILABLE' | 'NOT_CONFIGURED';
  whatsappUrl?: string;
  expiresAt?: string;
}

@Injectable()
export class CheckoutConversationLinkService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const secretKey = config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = secretKey ? new Stripe(secretKey) : null;
  }

  async createConfirmation(
    sessionId: string,
  ): Promise<CheckoutConfirmationResult> {
    if (
      !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId) ||
      sessionId.length > 255
    ) {
      throw new ConflictException('Sessão de pagamento inválida.');
    }
    if (!this.stripe) {
      throw new ServiceUnavailableException(
        'Confirmação de pagamento indisponível.',
      );
    }

    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe.checkout.sessions.retrieve(sessionId);
    } catch {
      throw new ConflictException(
        'Não foi possível confirmar esta sessão de pagamento.',
      );
    }

    if (
      session.payment_status !== 'paid' &&
      session.payment_status !== 'no_payment_required'
    ) {
      return { status: 'PROCESSING' };
    }

    const orderId = session.metadata?.orderId;
    if (!orderId)
      throw new ConflictException(
        'Pedido não associado à sessão de pagamento.',
      );

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        provider: true,
        providerOrderId: true,
        status: true,
        customer: { select: { phoneE164: true } },
      },
    });
    if (
      !order ||
      order.provider !== 'stripe' ||
      order.providerOrderId !== session.id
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

    // Payment confirmation must remain independent from optional delivery-channel setup.
    if (
      !businessPhone ||
      !/^\d{8,15}$/.test(businessPhone) ||
      !tokenSecret ||
      tokenSecret.length < 32
    ) {
      return { status: 'PAID', channelStatus: 'NOT_CONFIGURED' };
    }

    const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
    const token = this.signToken({ version: 1, orderId: order.id, expiresAt });
    const message = `Olá! Quero iniciar meu atendimento do Treinador Ruan. ${TOKEN_PREFIX}${token}]`;
    return {
      status: 'PAID',
      channelStatus: 'AVAILABLE',
      whatsappUrl: `https://wa.me/${businessPhone}?text=${encodeURIComponent(message)}`,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    };
  }

  async validateInboundToken(
    token: string,
    senderPhoneE164: string,
  ): Promise<boolean> {
    const payload = this.verifyToken(token);
    if (!payload || !/^\+[1-9]\d{7,14}$/.test(senderPhoneE164)) return false;
    if (payload.expiresAt <= Math.floor(Date.now() / 1000)) return false;

    const order = await this.prisma.order.findUnique({
      where: { id: payload.orderId },
      select: {
        status: true,
        customer: { select: { phoneE164: true } },
      },
    });
    return (
      order?.status === 'PAID' && order.customer.phoneE164 === senderPhoneE164
    );
  }

  private signToken(payload: AccessTokenPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = this.signature(encoded);
    return `${encoded}.${signature}`;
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
    return createHmac('sha256', secret).update(value).digest('base64url');
  }
}
