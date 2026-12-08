import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import type { NextFunction, Request, Response } from 'express';

/**
 * CORS policy for the public API.
 *
 * Topology (verified 2026-11-28): the landing page, checkout pages and the
 * admin panel are served by this same Nest application (`public/`) and call
 * the API with relative URLs, i.e. same-origin. No browser client on another
 * origin consumes the API today, so the default allowlist is EMPTY and every
 * cross-origin request is denied. Additional origins must be listed
 * explicitly in CORS_ALLOWED_ORIGINS (exact `scheme://host[:port]`).
 *
 * Privileged headers (x-internal-api-key, x-catalog-admin-key, x-admin-role)
 * are intentionally NOT allowed cross-origin: they are meant for server-to-
 * server integrations (n8n) and the loopback-only admin panel.
 */
export const CORS_ALLOWED_METHODS = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
] as const;

export const CORS_ALLOWED_HEADERS = [
  'Accept',
  'Content-Type',
  'Idempotency-Key',
  'X-Request-Id',
] as const;

export const CORS_EXPOSED_HEADERS = [
  'X-Request-Id',
  'RateLimit-Limit',
  'RateLimit-Remaining',
  'RateLimit-Reset',
  'Retry-After',
] as const;

export const CORS_PREFLIGHT_MAX_AGE_SECONDS = 600;
const MAX_ALLOWED_ORIGINS = 20;
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

function invalid(reason: string): Error {
  return new Error(
    'Invalid environment configuration: CORS_ALLOWED_ORIGINS ' + reason,
  );
}

export function parseCorsAllowedOrigins(
  raw: string | undefined,
  nodeEnv: string = 'development',
): string[] {
  if (raw === undefined || raw.trim() === '') return [];

  const origins = new Set<string>();
  for (const entry of raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)) {
    if (entry.includes('*')) throw invalid('must not contain wildcards.');

    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      throw invalid('contains an invalid origin.');
    }
    if (url.username || url.password || url.origin !== entry) {
      throw invalid(
        'must list exact origins (scheme://host[:port]) without path, query, credentials or trailing slash.',
      );
    }

    const isLocal = LOCAL_HOSTNAMES.has(url.hostname);
    if (url.protocol === 'https:') {
      if (isLocal && nodeEnv === 'production') {
        throw invalid('must not allow loopback origins in production.');
      }
    } else if (url.protocol === 'http:') {
      if (!isLocal || nodeEnv === 'production') {
        throw invalid(
          'accepts plain HTTP only for localhost outside production.',
        );
      }
    } else {
      throw invalid('accepts only http(s) origins.');
    }
    origins.add(url.origin);
  }

  if (origins.size > MAX_ALLOWED_ORIGINS) {
    throw invalid(`must not exceed ${MAX_ALLOWED_ORIGINS} origins.`);
  }
  return Array.from(origins);
}

export function buildCorsOptions(
  allowedOrigins: readonly string[],
  allowCredentials: boolean,
): CorsOptions {
  if (allowCredentials && allowedOrigins.length === 0) {
    throw new Error(
      'Invalid environment configuration: CORS_ALLOW_CREDENTIALS=true requires an explicit CORS_ALLOWED_ORIGINS allowlist.',
    );
  }
  const allowlist = new Set(allowedOrigins);

  return {
    // Reflect only allowlisted origins; never '*', so credentials can never be
    // combined with a wildcard.
    origin: (requestOrigin, callback) => {
      callback(
        null,
        requestOrigin !== undefined && allowlist.has(requestOrigin)
          ? requestOrigin
          : false,
      );
    },
    methods: [...CORS_ALLOWED_METHODS],
    allowedHeaders: [...CORS_ALLOWED_HEADERS],
    exposedHeaders: [...CORS_EXPOSED_HEADERS],
    credentials: allowCredentials,
    maxAge: CORS_PREFLIGHT_MAX_AGE_SECONDS,
    preflightContinue: false,
    optionsSuccessStatus: 204,
  };
}

/**
 * Explicitly rejects CORS preflights from origins outside the allowlist with
 * HTTP 403 (instead of falling through to a 404), and marks every response to
 * a request carrying `Origin` as varying by origin for shared caches.
 * Same-origin pages never send preflights, so they are unaffected.
 */
export function createCorsPreflightGuard(allowedOrigins: readonly string[]) {
  const allowlist = new Set(allowedOrigins);
  return (request: Request, response: Response, next: NextFunction): void => {
    const origin = request.headers.origin;
    if (typeof origin === 'string') response.vary('Origin');

    if (
      request.method === 'OPTIONS' &&
      typeof origin === 'string' &&
      request.headers['access-control-request-method'] !== undefined &&
      !allowlist.has(origin)
    ) {
      response.status(403).json({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Origem não autorizada pela política CORS.',
      });
      return;
    }
    next();
  };
}
