import {
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { DistributedRateLimitGuard } from './distributed-rate-limit.guard';

describe('DistributedRateLimitGuard', () => {
  const policy = {
    scope: 'checkout-session',
    limit: 10,
    windowMs: 60_000,
  };

  function createHarness(options?: {
    requestCount?: number;
    secret?: string;
    nodeEnv?: string;
    queryError?: Error;
    policy?: { scope: string; limit: number; windowMs: number } | null;
  }) {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(
          options?.policy === undefined ? policy : options.policy,
        ),
    };
    const request = {
      ip: '192.0.2.10',
      socket: { remoteAddress: '192.0.2.10' },
    };
    const response = { setHeader: jest.fn() };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue(request),
        getResponse: jest.fn().mockReturnValue(response),
      }),
    };
    const prisma = {
      $queryRaw: jest.fn().mockImplementation(() => {
        if (options?.queryError) return Promise.reject(options.queryError);
        return Promise.resolve([
          {
            requestCount: options?.requestCount ?? 1,
            resetAt: new Date(Date.now() + 30_000),
          },
        ]);
      }),
      $executeRaw: jest.fn().mockResolvedValue(0),
    };
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'INTERNAL_API_KEY') return options?.secret;
        if (key === 'CHECKOUT_ACCESS_TOKEN_SECRET') return undefined;
        if (key === 'NODE_ENV') return options?.nodeEnv ?? 'production';
        return undefined;
      }),
    };
    const guard = new DistributedRateLimitGuard(
      reflector as unknown as Reflector,
      prisma as never,
      config as unknown as ConfigService,
    );

    return { guard, context, response, prisma, reflector };
  }

  it('allows requests under the distributed limit and returns standard headers', async () => {
    const { guard, context, response, prisma } = createHarness({
      secret: 's'.repeat(40),
      requestCount: 4,
    });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(response.setHeader).toHaveBeenCalledWith('RateLimit-Limit', '10');
    expect(response.setHeader).toHaveBeenCalledWith('RateLimit-Remaining', '6');
    expect(response.setHeader).toHaveBeenCalledWith(
      'RateLimit-Reset',
      expect.any(String),
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
  });

  it('returns HTTP 429 and Retry-After when the limit is exceeded', async () => {
    const { guard, context, response } = createHarness({
      secret: 's'.repeat(40),
      requestCount: 11,
    });

    await expect(guard.canActivate(context as never)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(response.setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
  });

  it('fails closed in production when no HMAC secret is configured', async () => {
    const { guard, context, prisma } = createHarness({
      nodeEnv: 'production',
    });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('uses an explicitly local-only key for development without production secrets', async () => {
    const { guard, context, prisma } = createHarness({
      nodeEnv: 'development',
    });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('fails closed when the persistent counter cannot be updated', async () => {
    const { guard, context } = createHarness({
      secret: 's'.repeat(40),
      queryError: new Error('database unavailable'),
    });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects invalid rate-limit policies', async () => {
    const { guard, context, prisma } = createHarness({
      secret: 's'.repeat(40),
      policy: {
        scope: 'INVALID SCOPE',
        limit: 10,
        windowMs: 60_000,
      },
    });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('returns a Nest HTTP exception rather than relying on a nonexistent shortcut class', async () => {
    const { guard, context } = createHarness({
      secret: 's'.repeat(40),
      requestCount: 11,
    });

    try {
      await guard.canActivate(context as never);
      throw new Error('Expected the request to be throttled.');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });
});
