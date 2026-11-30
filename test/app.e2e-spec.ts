process.env.STRIPE_SECRET_KEY = 'sk_test_mocksecretkey1234567890';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_testmockwebhooksecret';

import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import { join } from 'node:path';
import helmet from 'helmet';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { RequestContextMiddleware } from '../src/shared/presentation/middleware/request-context.middleware';

describe('Health API (e2e)', () => {
  let app: NestExpressApplication;
  const databaseQuery = jest.fn().mockResolvedValue([{ value: 1 }]);
  const rateLimitQuery = jest
    .fn()
    .mockResolvedValue([
      { requestCount: 1, resetAt: new Date(Date.now() + 60_000) },
    ]);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $queryRawUnsafe: databaseQuery,
        $queryRaw: rateLimitQuery,
        $executeRaw: jest.fn().mockResolvedValue(0),
      })
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('api/v1');
    app.use(helmet());
    app.useStaticAssets(join(process.cwd(), 'public'));
    const requestContext = new RequestContextMiddleware();
    app.use(requestContext.use.bind(requestContext));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/ready verifies database readiness', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'treinador-ruan-business-api',
      dependencies: { database: 'ok' },
    });
  });

  it('GET /api/v1/health/ready returns 503 when the database is unavailable', async () => {
    databaseQuery.mockRejectedValueOnce(new Error('database unavailable'));

    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(503);

    expect(response.body).toMatchObject({
      status: 'error',
      service: 'treinador-ruan-business-api',
      dependencies: { database: 'unavailable' },
    });
  });

  it('GET /api/v1/health/live responds without database dependency', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect(200);

    expect(response.headers['x-request-id']).toEqual(expect.any(String));
    expect(response.body).toMatchObject({ status: 'ok' });
  });

  it('POST /api/v1/checkout/sessions remains fail-closed while checkout is disabled', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/checkout/sessions')
      .set('Idempotency-Key', 'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2')
      .send({
        name: 'Cliente de teste',
        email: 'cliente@example.com',
        phoneE164: '+5531999999999',
        productCode: 'TREINO-ESSENCIAL',
        whatsappConsent: true,
        marketingConsent: false,
      })
      .expect(503);

    expect(response.headers['x-request-id']).toEqual(expect.any(String));
    expect(response.status).toBe(503);
  });
  it('serves static checkout pages with security headers', async () => {
    const response = await request(app.getHttpServer())
      .get('/checkout-success.html')
      .expect(200);

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['content-security-policy']).toEqual(
      expect.any(String),
    );
    expect(response.text).toContain('id="triage-form"');
    expect(response.text).toContain('id="whatsapp-link"');
    expect(response.text).not.toContain('transactionalConsent');
    expect(response.text).not.toContain('marketingConsent');
  });

  it('GET /api/v1/health returns service status', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'treinador-ruan-business-api',
    });
  });
});
