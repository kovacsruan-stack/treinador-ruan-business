import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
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
  metaPurchaseLastError?: string | null;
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
  private static readonly LEASE_PREFIX = '[META_PURCHASE_LEASE:';
  private static readonly LEASE_TTL_MS = 5 * 60 * 1000;
  private readonly logger = new Logger(MetaConversionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async sendPurchase(orderId: string): Promise<void> {
    // Gate de ambiente: fora de produção, Purchase só sai como evento de
    // teste (META_TEST_EVENT_CODE). Compra de homologação nunca vira
    // Purchase real no pixel da campanha.
    const appEnvironment = (this.config.get<string>('APP_ENVIRONMENT') ?? '')
      .trim()
      .toLowerCase();
    const testEventCodeEarly = this.config
      .get<string>('META_TEST_EVENT_CODE')
      ?.trim();
    if (appEnvironment !== 'production' && !testEventCodeEarly) {
      this.logger.warn(
        'Meta Purchase skipped: environment_not_production_without_test_event_code',
      );
      return;
    }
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

    const purchaseValue = Number(order.total);
    if (
      !order.currency ||
      !/^[A-Z]{3}$/.test(order.currency) ||
      !Number.isFinite(purchaseValue) ||
      purchaseValue <= 0
    ) {
      this.logger.warn(
        'Meta Purchase skipped: missing_value_or_currency for order ' +
          order.id,
      );
      return;
    }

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

    if (this.hasActiveLease(order.metaPurchaseLastError ?? null)) {
      this.logger.log(
        'Meta Purchase skipped: active delivery reservation already in flight for order ' +
          order.id,
      );
      return;
    }

    const leaseToken = randomUUID();
    const leaseMarker = `${MetaConversionsService.LEASE_PREFIX}${leaseToken}:${Date.now()}]`;
    const hasUpdateMany =
      typeof (this.prisma.order as { updateMany?: unknown }).updateMany ===
      'function';

    if (hasUpdateMany) {
      const existingError = order.metaPurchaseLastError ?? null;
      const isExpiredLease = existingError?.startsWith(
        MetaConversionsService.LEASE_PREFIX,
      );
      const reserved = await this.prisma.order.updateMany({
        where: {
          id: order.id,
          status: 'PAID',
          metaPurchaseSentAt: null,
          ...(isExpiredLease
            ? { metaPurchaseLastError: existingError }
            : {
                OR: [
                  { metaPurchaseLastError: null },
                  {
                    NOT: {
                      metaPurchaseLastError: {
                        startsWith: MetaConversionsService.LEASE_PREFIX,
                      },
                    },
                  },
                ],
              }),
        },
        data: {
          metaPurchaseAttempts: { increment: 1 },
          metaPurchaseLastError: leaseMarker,
        },
      });
      if (reserved.count !== 1) {
        this.logger.log(
          'Meta Purchase skipped: concurrent worker reserved order ' + order.id,
        );
        return;
      }
    } else {
      await this.prisma.order.update({
        where: { id: order.id },
        data: {
          metaPurchaseAttempts: { increment: 1 },
          metaPurchaseLastError: null,
        },
      });
    }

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
      if (!response.ok) {
        // Never log upstream response bodies: providers can echo identifiers or
        // request metadata, so retain only the HTTP status for diagnostics.
        throw new Error(
          'Meta Graph API returned HTTP ' + response.status + '.',
        );
      }
      let result: unknown;
      try {
        result = (await response.json()) as unknown;
      } catch {
        throw new Error('Meta Graph API returned an invalid JSON response.');
      }
      if (
        !result ||
        typeof result !== 'object' ||
        !('events_received' in result) ||
        typeof result.events_received !== 'number' ||
        !Number.isInteger(result.events_received) ||
        result.events_received < 1
      ) {
        throw new Error(
          'Meta Graph API response did not confirm receipt of the Purchase event.',
        );
      }

      if (hasUpdateMany) {
        await this.prisma.order.updateMany({
          where: {
            id: order.id,
            metaPurchaseSentAt: null,
            metaPurchaseLastError: leaseMarker,
          },
          data: { metaPurchaseSentAt: new Date(), metaPurchaseLastError: null },
        });
      } else {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { metaPurchaseSentAt: new Date(), metaPurchaseLastError: null },
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message.slice(0, 500)
          : 'Unknown Meta CAPI error';
      if (hasUpdateMany) {
        await this.prisma.order.updateMany({
          where: {
            id: order.id,
            metaPurchaseSentAt: null,
            metaPurchaseLastError: leaseMarker,
          },
          data: { metaPurchaseLastError: message },
        });
      } else {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { metaPurchaseLastError: message },
        });
      }
      this.logger.error(
        'Meta Purchase delivery failed for order ' + order.id + ': ' + message,
      );
      throw new ServiceUnavailableException(
        'Não foi possível enviar a conversão de compra à Meta.',
      );
    }
  }

  private hasActiveLease(lastError: string | null): boolean {
    if (
      !lastError ||
      !lastError.startsWith(MetaConversionsService.LEASE_PREFIX) ||
      !lastError.endsWith(']')
    ) {
      return false;
    }
    const content = lastError.slice(
      MetaConversionsService.LEASE_PREFIX.length,
      -1,
    );
    const separatorIndex = content.lastIndexOf(':');
    if (separatorIndex <= 0) return false;
    const timestampMs = Number(content.slice(separatorIndex + 1));
    if (!Number.isFinite(timestampMs)) return false;
    return Date.now() - timestampMs < MetaConversionsService.LEASE_TTL_MS;
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
