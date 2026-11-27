import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { Server } from 'node:http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { RequestContextMiddleware } from '../src/shared/presentation/middleware/request-context.middleware';

describe('Health API (e2e)', () => {
  let app: INestApplication;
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

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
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
    const response = await request(app.getHttpServer() as Server)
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

    const response = await request(app.getHttpServer() as Server)
      .get('/api/v1/health/ready')
      .expect(503);

    expect(response.body).toMatchObject({
      status: 'error',
      service: 'treinador-ruan-business-api',
      dependencies: { database: 'unavailable' },
    });
  });

  it('GET /api/v1/health/live responds without database dependency', async () => {
    const response = await request(app.getHttpServer() as Server)
      .get('/api/v1/health/live')
      .expect(200);

    expect(response.headers['x-request-id']).toEqual(expect.any(String));
    expect(response.body).toMatchObject({ status: 'ok' });
  });

  it('POST /api/v1/checkout/sessions remains fail-closed while checkout is disabled', async () => {
    const response = await request(app.getHttpServer() as Server)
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
  it('GET /api/v1/health returns service status', async () => {
    const response = await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'treinador-ruan-business-api',
    });
  });
});
