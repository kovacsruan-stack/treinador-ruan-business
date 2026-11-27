import { ExecutionContext, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { DistributedRateLimitGuard } from './distributed-rate-limit.guard';

const databaseUrl = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
const databaseName = databaseUrl?.pathname.replace(/^\//, '');
const integrationEnabled =
  process.env.RUN_DB_INTEGRATION_TESTS === 'true' &&
  ['localhost', '127.0.0.1'].includes(databaseUrl?.hostname ?? '') &&
  databaseUrl?.port === '5432' &&
  databaseName === 'treinador_ruan_test';

(integrationEnabled ? describe : describe.skip)(
  'DistributedRateLimitGuard PostgreSQL integration',
  () => {
    const secret = 'integration-rate-limit-secret-at-least-32-characters';
    const scope = 'postgres-integration';
    const limit = 1;
    const windowMs = 60_000;
    const requestIp = '127.0.0.1';
    const bucketKey = createHmac('sha256', secret)
      .update('rate-limit:v1:' + scope + ':' + requestIp)
      .digest('hex');
    const prisma = new PrismaService();
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        scope,
        limit,
        windowMs,
      }),
    };
    const config = {
      get: jest.fn((key: string) =>
        key === 'INTERNAL_API_KEY' ? secret : undefined,
      ),
    };
    const response = { setHeader: jest.fn() };
    const handler = jest.fn();
    const controller = jest.fn();
    const context = {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({
          ip: requestIp,
          socket: { remoteAddress: requestIp },
        }),
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    const guard = new DistributedRateLimitGuard(
      reflector as never,
      prisma,
      config as never,
    );

    beforeAll(async () => {
      await prisma.$connect();
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "api_rate_limit_buckets" WHERE "bucket_key" = ${bucketKey}`,
      );
      (guard as unknown as { lastCleanupAt: number }).lastCleanupAt =
        Date.now();
    });

    afterAll(async () => {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "api_rate_limit_buckets" WHERE "bucket_key" = ${bucketKey}`,
      );
      await prisma.$disconnect();
    });

    it('atomically enforces a shared request window across guard executions', async () => {
      await expect(guard.canActivate(context)).resolves.toBe(true);

      await expect(guard.canActivate(context)).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      const rows = await prisma.$queryRaw<
        Array<{ requestCount: number; bucketKey: string }>
      >(
        Prisma.sql`
          SELECT
            "request_count" AS "requestCount",
            "bucket_key" AS "bucketKey"
          FROM "api_rate_limit_buckets"
          WHERE "bucket_key" = ${bucketKey}
        `,
      );

      expect(rows).toHaveLength(1);
      expect(rows[0].requestCount).toBe(2);
      expect(rows[0].bucketKey).toBe(bucketKey);
      expect(response.setHeader).toHaveBeenCalledWith(
        'Retry-After',
        expect.any(String),
      );
    });
  },
);
