import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { httpMetricsRegistry } from '../../infrastructure/observability/http-metrics.registry';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestContextMiddleware.name);

  use(request: Request, response: Response, next: NextFunction): void {
    const suppliedCorrelationId =
      request.header('x-correlation-id') ?? request.header('x-request-id');
    const correlationId =
      suppliedCorrelationId && SAFE_REQUEST_ID.test(suppliedCorrelationId)
        ? suppliedCorrelationId
        : randomUUID();
    const startedAt = process.hrtime.bigint();

    response.setHeader('x-request-id', correlationId);
    response.setHeader('x-correlation-id', correlationId);
    response.once('finish', () => {
      const durationMs =
        Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      httpMetricsRegistry.record(response.statusCode, durationMs);
      const record = {
        event: 'http.request.completed',
        correlationId,
        requestId: correlationId,
        method: request.method,
        routePrefix: request.baseUrl || '/',
        statusCode: response.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      };
      const serialized = JSON.stringify(record);
      if (response.statusCode >= 500) this.logger.error(serialized);
      else if (response.statusCode >= 400) this.logger.warn(serialized);
      else this.logger.log(serialized);
    });
    next();
  }
}
