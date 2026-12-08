import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHmac } from 'node:crypto';
import type { Request, Response } from 'express';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import {
  RATE_LIMIT_POLICY,
  RateLimitPolicy,
} from '../decorators/rate-limit.decorator';

interface RateLimitBucketResult {
  requestCount: number;
  resetAt: Date;
}

@Injectable()
export class DistributedRateLimitGuard implements CanActivate {
  private readonly logger = new Logger(DistributedRateLimitGuard.name);
  private lastCleanupAt = 0;

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<RateLimitPolicy>(
      RATE_LIMIT_POLICY,
      [context.getHandler(), context.getClass()],
    );
    if (!policy) return true;

    this.validatePolicy(policy);

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const remoteAddress = (
      request.ip ||
      request.socket.remoteAddress ||
      'unknown'
    ).slice(0, 128);
    const configuredSecret =
      this.config.get<string>('INTERNAL_API_KEY') ??
      this.config.get<string>('CHECKOUT_ACCESS_TOKEN_SECRET');
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    const localDevelopmentSecret =
      nodeEnv === 'development' || nodeEnv === 'test'
        ? 'local-development-rate-limit-key-v1'
        : undefined;
    const secret = configuredSecret ?? localDevelopmentSecret;

    if (!secret || secret.length < 32) {
      throw new ServiceUnavailableException(
        'Proteção contra abuso não está configurada.',
      );
    }

    const bucketKey = createHmac('sha256', secret)
      .update('rate-limit:v1:' + policy.scope + ':' + remoteAddress)
      .digest('hex');

    let bucket: RateLimitBucketResult | undefined;
    try {
      const rows = await this.prisma.$queryRaw<RateLimitBucketResult[]>(
        Prisma.sql`
          INSERT INTO "api_rate_limit_buckets" (
            "bucket_key",
            "window_started_at",
            "request_count",
            "expires_at"
          )
          VALUES (
            ${bucketKey},
            NOW(),
            1,
            NOW() + (${policy.windowMs} * INTERVAL '1 millisecond')
          )
          ON CONFLICT ("bucket_key") DO UPDATE
          SET
            "request_count" = CASE
              WHEN "api_rate_limit_buckets"."window_started_at"
                + (${policy.windowMs} * INTERVAL '1 millisecond') <= NOW()
              THEN 1
              ELSE "api_rate_limit_buckets"."request_count" + 1
            END,
            "window_started_at" = CASE
              WHEN "api_rate_limit_buckets"."window_started_at"
                + (${policy.windowMs} * INTERVAL '1 millisecond') <= NOW()
              THEN NOW()
              ELSE "api_rate_limit_buckets"."window_started_at"
            END,
            "expires_at" = NOW() + (${policy.windowMs} * INTERVAL '1 millisecond')
          RETURNING
            "request_count" AS "requestCount",
            (
              "window_started_at"
              + (${policy.windowMs} * INTERVAL '1 millisecond')
            ) AS "resetAt"
        `,
      );
      bucket = rows[0];
    } catch (error) {
      this.logger.error(
        'Distributed rate-limit persistence failed: ' +
          (error instanceof Error ? error.name : 'UnknownError'),
      );
      throw new ServiceUnavailableException(
        'Proteção contra abuso temporariamente indisponível.',
      );
    }

    if (!bucket) {
      throw new ServiceUnavailableException(
        'Proteção contra abuso não retornou um resultado válido.',
      );
    }

    const retryAfter = Math.max(
      1,
      Math.ceil((bucket.resetAt.getTime() - Date.now()) / 1000),
    );
    const remaining = Math.max(0, policy.limit - bucket.requestCount);

    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('RateLimit-Limit', String(policy.limit));
    response.setHeader('RateLimit-Remaining', String(remaining));
    response.setHeader('RateLimit-Reset', String(retryAfter));

    this.scheduleExpiredBucketCleanup();

    if (bucket.requestCount > policy.limit) {
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        'Muitas tentativas. Aguarde antes de tentar novamente.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private validatePolicy(policy: RateLimitPolicy): void {
    if (
      !policy ||
      typeof policy.scope !== 'string' ||
      !/^[a-z0-9-]{3,64}$/.test(policy.scope) ||
      !Number.isInteger(policy.limit) ||
      policy.limit < 1 ||
      policy.limit > 10000 ||
      !Number.isInteger(policy.windowMs) ||
      policy.windowMs < 1000 ||
      policy.windowMs > 24 * 60 * 60 * 1000
    ) {
      throw new ServiceUnavailableException(
        'Política de rate limiting inválida.',
      );
    }
  }

  private scheduleExpiredBucketCleanup(): void {
    const now = Date.now();
    if (now - this.lastCleanupAt < 5 * 60 * 1000) return;
    this.lastCleanupAt = now;

    void this.prisma
      .$executeRaw(
        Prisma.sql`DELETE FROM "api_rate_limit_buckets" WHERE "expires_at" < ${new Date(now)}`,
      )
      .catch((error: unknown) => {
        this.logger.warn(
          'Expired rate-limit bucket cleanup failed: ' +
            (error instanceof Error ? error.name : 'UnknownError'),
        );
      });
  }
}
