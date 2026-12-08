import { createHmac, randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { StripeWebhookQueueWorker } from './stripe-webhook-queue.worker';

const integrationEnabled = process.env.RUN_DB_INTEGRATION_TESTS === 'true';
const integrationDescribe = integrationEnabled ? describe : describe.skip;

integrationDescribe('StripeWebhookService PostgreSQL integration', () => {
  let prisma: PrismaService;
  let service: StripeWebhookService;
  const eventIds: string[] = [];
  const customerIds: string[] = [];
  const orderIds: string[] = [];
  const leadIds: string[] = [];
  const usageRecordIds: string[] = [];
  const rateLimitBucketKeys: string[] = [];

  beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is required for PostgreSQL integration tests.',
      );
    }

    const database = new URL(databaseUrl);
    if (
      !['localhost', '127.0.0.1'].includes(database.hostname) ||
      database.port !== '5432' ||
      database.pathname.replace(/^\//, '') !== 'treinador_ruan_test'
    ) {
      throw new Error(
        'Integration tests require localhost:5432/treinador_ruan_test.',
      );
    }

    prisma = new PrismaService();
    await prisma.$connect();

    const config = {
      get: () => undefined,
    } as unknown as ConfigService;
    service = new StripeWebhookService(prisma, config);
  });

  afterAll(async () => {
    if (!prisma) return;

    if (eventIds.length > 0) {
      await prisma.webhookEvent.deleteMany({
        where: {
          provider: 'stripe',
          providerEventId: { in: eventIds },
        },
      });
    }

    if (usageRecordIds.length > 0) {
      await prisma.aiUsageRecord.deleteMany({
        where: { id: { in: usageRecordIds } },
      });
    }
    if (orderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    if (leadIds.length > 0) {
      await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    }
    if (customerIds.length > 0) {
      await prisma.customer.deleteMany({ where: { id: { in: customerIds } } });
    }
    for (const bucketKey of rateLimitBucketKeys) {
      await prisma.$executeRaw`DELETE FROM "api_rate_limit_buckets" WHERE "bucket_key" = ${bucketKey}`;
    }

    await prisma.$disconnect();
  });

  it('persists a webhook exactly once and returns duplicate on replay', async () => {
    const eventId = `evt_it_${randomUUID()}`;
    eventIds.push(eventId);

    const event = {
      id: eventId,
      type: 'integration.noop',
      data: { object: { id: 'obj_integration' } },
    } as never;

    await expect(service['processEvent'](event, null)).resolves.toEqual({
      received: true,
    });

    await expect(service['processEvent'](event, null)).resolves.toEqual({
      received: true,
      duplicate: true,
    });

    const persisted = await prisma.webhookEvent.findUnique({
      where: {
        provider_providerEventId: {
          provider: 'stripe',
          providerEventId: eventId,
        },
      },
    });

    expect(persisted).toMatchObject({
      provider: 'stripe',
      providerEventId: eventId,
      eventType: 'integration.noop',
      payload: {
        event: {
          id: eventId,
          type: 'integration.noop',
          data: { object: { id: 'obj_integration' } },
        },
      },
      status: 'PROCESSING',
      attempts: 0,
    });
    expect(persisted?.processedAt).toBeInstanceOf(Date);

    const count = await prisma.webhookEvent.count({
      where: { provider: 'stripe', providerEventId: eventId },
    });
    expect(count).toBe(1);
  });

  it('claims pending events atomically with distinct lease tokens under concurrency', async () => {
    const ids = [randomUUID(), randomUUID()];
    const workerConfig = {
      get: (key: string) =>
        key === 'STRIPE_WEBHOOK_WORKER_ENABLED' ? 'true' : undefined,
    } as unknown as ConfigService;
    const worker = new StripeWebhookQueueWorker(
      prisma,
      {} as never,
      workerConfig,
    );
    for (const id of ids) {
      const eventId = 'evt_claim_' + id;
      eventIds.push(eventId);
      await prisma.webhookEvent.create({
        data: {
          provider: 'stripe',
          providerEventId: eventId,
          eventType: 'integration.noop',
          payload: {
            event: {
              id: eventId,
              type: 'integration.noop',
              data: { object: { id: 'obj' } },
            },
          },
          status: 'PENDING',
        },
      });
    }

    const claims = await Promise.all([
      worker['claimNext'](),
      worker['claimNext'](),
    ]);

    expect(claims).toHaveLength(2);
    expect(claims.every(Boolean)).toBe(true);
    expect(new Set(claims.map((claim) => claim?.id)).size).toBe(2);
    expect(new Set(claims.map((claim) => claim?.lease_token)).size).toBe(2);
    const claimedRows = await prisma.webhookEvent.findMany({
      where: { providerEventId: { in: ids.map((id) => 'evt_claim_' + id) } },
    });
    expect(
      claimedRows.every(
        (row) =>
          row.status === 'PROCESSING' && row.attempts === 1 && row.leaseToken,
      ),
    ).toBe(true);
    await worker.onModuleDestroy();
  });

  it('recovers an expired processing lease without losing the event', async () => {
    const eventId = 'evt_stale_' + randomUUID();
    eventIds.push(eventId);
    const created = await prisma.webhookEvent.create({
      data: {
        provider: 'stripe',
        providerEventId: eventId,
        eventType: 'integration.noop',
        payload: {
          event: {
            id: eventId,
            type: 'integration.noop',
            data: { object: { id: 'obj' } },
          },
        },
        status: 'PROCESSING',
        attempts: 2,
        lockedAt: new Date(Date.now() - 5 * 60_000),
        leaseToken: randomUUID(),
      },
    });
    const workerConfig = {
      get: (key: string) =>
        key === 'STRIPE_WEBHOOK_WORKER_ENABLED' ? 'true' : undefined,
    } as unknown as ConfigService;
    const worker = new StripeWebhookQueueWorker(
      prisma,
      {} as never,
      workerConfig,
    );

    const claim = await worker['claimNext']();

    expect(claim).toMatchObject({ id: created.id, attempts: 3 });
    expect(claim?.lease_token).toBeTruthy();
    const recovered = await prisma.webhookEvent.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(recovered.status).toBe('PROCESSING');
    expect(recovered.attempts).toBe(3);
    expect(recovered.leaseToken).toBe(claim?.lease_token);
    await worker.onModuleDestroy();
  });

  it('enforces unique checkout request keys and persists the payload fingerprint', async () => {
    const customer = await prisma.customer.create({
      data: {
        phoneE164: '+5511' + Date.now().toString().slice(-8) + '123',
        name: 'Integration customer',
      },
    });
    customerIds.push(customer.id);

    const requestKey = randomUUID();
    const fingerprint = 'a'.repeat(64);
    const firstOrder = await prisma.order.create({
      data: {
        customerId: customer.id,
        provider: 'stripe',
        providerOrderId: 'pending_' + randomUUID(),
        checkoutRequestKey: requestKey,
        checkoutRequestFingerprint: fingerprint,
        total: '27.90',
      },
    });
    orderIds.push(firstOrder.id);

    expect(firstOrder.checkoutRequestKey).toBe(requestKey);
    expect(firstOrder.checkoutRequestFingerprint).toBe(fingerprint);

    await expect(
      prisma.order.create({
        data: {
          customerId: customer.id,
          provider: 'stripe',
          providerOrderId: 'pending_' + randomUUID(),
          checkoutRequestKey: requestKey,
          checkoutRequestFingerprint: fingerprint,
          total: '27.90',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    const persistedCount = await prisma.order.count({
      where: { checkoutRequestKey: requestKey },
    });
    expect(persistedCount).toBe(1);
  });

  it('persists lead attribution and AI usage records', async () => {
    const customer = await prisma.customer.create({
      data: {
        phoneE164: '+5521' + Date.now().toString().slice(-8) + '321',
        name: 'Lead integration customer',
      },
    });
    customerIds.push(customer.id);
    const lead = await prisma.lead.create({
      data: {
        submissionKey: randomUUID(),
        name: 'Paid campaign lead',
        email: 'integration-lead-' + randomUUID() + '@example.com',
        source: 'landing_page',
        utmSource: 'meta',
        campaign: 'integration-campaign',
      },
    });
    leadIds.push(lead.id);
    const order = await prisma.order.create({
      data: {
        customerId: customer.id,
        leadId: lead.id,
        provider: 'stripe',
        providerOrderId: 'pending_' + randomUUID(),
        total: '27.90',
      },
    });
    orderIds.push(order.id);
    const linked = await prisma.order.findUnique({
      where: { id: order.id },
      include: { lead: true },
    });
    expect(linked?.lead?.utmSource).toBe('meta');
    expect(linked?.lead?.campaign).toBe('integration-campaign');
    const usage = await prisma.aiUsageRecord.create({
      data: {
        provider: 'openai',
        model: 'gpt-4.1-mini',
        inputTokens: 320,
        cachedInputTokens: 32,
        outputTokens: 64,
        latencyMs: 240,
        estimatedCostUsd: '0.00015000',
      },
    });
    usageRecordIds.push(usage.id);
    const persistedUsage = await prisma.aiUsageRecord.findUnique({
      where: { id: usage.id },
    });
    expect(persistedUsage).toMatchObject({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      inputTokens: 320,
      cachedInputTokens: 32,
      outputTokens: 64,
    });
  });
  it('enforces checkout rate limits atomically across requests using PostgreSQL', async () => {
    const secret = 'integration-rate-limit-secret-which-is-long-enough';
    const scope = 'it-' + randomUUID().replace(/-/g, '').slice(0, 16);
    const remoteAddress = '203.0.113.19';
    const bucketKey = createHmac('sha256', secret)
      .update('rate-limit:v1:' + scope + ':' + remoteAddress)
      .digest('hex');
    rateLimitBucketKeys.push(bucketKey);

    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        scope,
        limit: 1,
        windowMs: 60_000,
      }),
    };
    const config = {
      get: jest.fn((key: string) =>
        key === 'INTERNAL_API_KEY'
          ? secret
          : key === 'NODE_ENV'
            ? 'production'
            : undefined,
      ),
    };
    const guard = new DistributedRateLimitGuard(
      reflector as never,
      prisma,
      config as never,
    );
    const response = { setHeader: jest.fn() };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({
          ip: remoteAddress,
          socket: { remoteAddress },
        }),
        getResponse: jest.fn().mockReturnValue(response),
      }),
    };

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    await expect(guard.canActivate(context as never)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    const bucket = await prisma.$queryRaw<Array<{ request_count: number }>>`
      SELECT "request_count"
      FROM "api_rate_limit_buckets"
      WHERE "bucket_key" = ${bucketKey}
    `;
    expect(bucket[0]?.request_count).toBe(2);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
  });

  it('rolls back webhook persistence when subscription synchronization fails', async () => {
    const eventId = `evt_it_rollback_${randomUUID()}`;
    eventIds.push(eventId);

    const event = {
      id: eventId,
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: `sub_missing_customer_${randomUUID()}`,
          customer: `cus_missing_${randomUUID()}`,
          status: 'active',
          metadata: {},
          items: { data: [{ price: { id: 'price_test' } }] },
        },
      },
    } as never;

    await expect(service['processEvent'](event, null)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    const persisted = await prisma.webhookEvent.findUnique({
      where: {
        provider_providerEventId: {
          provider: 'stripe',
          providerEventId: eventId,
        },
      },
    });

    expect(persisted).toBeNull();
  });
});
