import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

interface MetaPurchaseOrder {
  id: string;
  status: string;
  currency: string;
  total: unknown;
  paidAt: Date | null;
  metaMarketingConsent: boolean;
  metaFbp: string | null;
  metaFbc: string | null;
  metaClientUserAgent: string | null;
  metaPurchaseEventId: string | null;
  metaPurchaseSentAt: Date | null;
  customer: {
    email: string | null;
    phoneE164: string;
    metaCtwaClid: string | null;
    metaMarketingConsentAt: Date | null;
    metaMarketingOptOutAt: Date | null;
  };
  items: Array<{
    productCodeSnapshot: string;
    quantity: number;
    unitPriceSnapshot: unknown;
  }>;
}

@Injectable()
export class MetaConversionsService {
  private readonly logger = new Logger(MetaConversionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async sendPurchase(orderId: string): Promise<void> {
    const pixelId = this.config.get<string>('META_PIXEL_ID')?.trim();
    const accessToken = this.config
      .get<string>('META_CONVERSIONS_API_ACCESS_TOKEN')
      ?.trim();

    if (!pixelId || !accessToken) return;

    const order = (await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, items: true },
    })) as MetaPurchaseOrder | null;

    if (
      !order ||
      order.status !== 'PAID' ||
      order.metaPurchaseSentAt ||
      order.customer.metaMarketingOptOutAt
    )
      return;

    // CTWA-origin purchases are reported through the business-messaging dataset,
    // avoiding a second Purchase event for the same order through website CAPI.
    if (
      order.customer.metaCtwaClid &&
      order.customer.metaMarketingConsentAt &&
      !order.customer.metaMarketingOptOutAt
    ) {
      return;
    }

    if (!order.metaMarketingConsent) return;

    if (!order.metaPurchaseEventId || !order.metaClientUserAgent) {
      this.logger.warn(
        'Meta Purchase skipped: missing attribution context for order ' +
          order.id,
      );
      return;
    }

    const publicSiteUrl = this.config.get<string>('PUBLIC_SITE_URL')?.trim();
    if (!publicSiteUrl) {
      this.logger.error(
        'Meta CAPI is configured but PUBLIC_SITE_URL is missing.',
      );
      return;
    }

    const eventTime = Math.floor((order.paidAt ?? new Date()).getTime() / 1000);
    const userData: Record<string, unknown> = {
      client_user_agent: order.metaClientUserAgent,
    };
    const email = order.customer.email?.trim().toLowerCase();
    if (email) userData.em = [this.sha256(email)];
    const phone = order.customer.phoneE164.replace(/\D/g, '');
    if (phone) userData.ph = [this.sha256(phone)];
    if (order.metaFbp) userData.fbp = order.metaFbp;
    if (order.metaFbc) userData.fbc = order.metaFbc;

    const payload: Record<string, unknown> = {
      data: [
        {
          event_name: 'Purchase',
          event_time: eventTime,
          event_id: order.metaPurchaseEventId,
          action_source: 'website',
          event_source_url: new URL('/', publicSiteUrl).toString(),
          user_data: userData,
          custom_data: {
            currency: order.currency,
            value: Number(order.total),
            order_id: order.id,
            content_type: 'product',
            content_ids: order.items.map((item) => item.productCodeSnapshot),
            contents: order.items.map((item) => ({
              id: item.productCodeSnapshot,
              quantity: item.quantity,
              item_price: Number(item.unitPriceSnapshot),
            })),
            num_items: order.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            ),
          },
        },
      ],
    };

    const testEventCode = this.config
      .get<string>('META_TEST_EVENT_CODE')
      ?.trim();
    if (testEventCode) payload.test_event_code = testEventCode;

    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        metaPurchaseAttempts: { increment: 1 },
        metaPurchaseLastError: null,
      },
    });

    try {
      const version =
        this.config.get<string>('META_CONVERSIONS_API_VERSION')?.trim() ||
        'v27.0';
      const endpoint = new URL(
        'https://graph.facebook.com/' +
          version +
          '/' +
          encodeURIComponent(pixelId) +
          '/events',
      );
      endpoint.searchParams.set('access_token', accessToken);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      const responseBody = await response.text();
      if (!response.ok) {
        throw new Error(
          'Meta Graph API returned HTTP ' +
            response.status +
            ': ' +
            responseBody.slice(0, 300),
        );
      }
      let result: unknown;
      try {
        result = JSON.parse(responseBody) as unknown;
      } catch {
        throw new Error('Meta Graph API returned an invalid JSON response.');
      }
      if (
        result &&
        typeof result === 'object' &&
        'events_received' in result &&
        typeof result.events_received === 'number' &&
        result.events_received < 1
      ) {
        throw new Error(
          'Meta Graph API accepted the request but received zero events.',
        );
      }

      await this.prisma.order.update({
        where: { id: order.id },
        data: { metaPurchaseSentAt: new Date(), metaPurchaseLastError: null },
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message.slice(0, 500)
          : 'Unknown Meta CAPI error';
      await this.prisma.order.update({
        where: { id: order.id },
        data: { metaPurchaseLastError: message },
      });
      this.logger.error(
        'Meta Purchase delivery failed for order ' + order.id + ': ' + message,
      );
      throw new ServiceUnavailableException(
        'Não foi possível enviar a conversão de compra à Meta.',
      );
    }
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
