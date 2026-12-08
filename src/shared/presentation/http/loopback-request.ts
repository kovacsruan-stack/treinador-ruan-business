import type { NextFunction, Request, Response } from 'express';

/** Headers that indicate a reverse proxy could be hiding the real client. */
export const FORWARDING_HEADERS = [
  'forwarded',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-port',
  'x-forwarded-prefix',
  'x-forwarded-proto',
  'x-real-ip',
] as const;

export function normalizeAddress(
  address: string | undefined,
): string | undefined {
  if (!address) return undefined;
  const normalized = address.toLowerCase().replace(/^::ffff:/, '');
  return normalized === '::1' ? '127.0.0.1' : normalized;
}

export function isLoopbackAddress(address: string | undefined): boolean {
  return normalizeAddress(address) === '127.0.0.1';
}

export function isLoopbackHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  try {
    const hostname = new URL('http://' + hostHeader).hostname.toLowerCase();
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

export function hasForwardingHeaders(request: Request): boolean {
  return FORWARDING_HEADERS.some((header) => request.headers[header]);
}

/**
 * True only for direct (non-proxied) connections from the local machine that
 * also address the server through a loopback host name.
 */
export function isLoopbackRequest(request: Request): boolean {
  return (
    isLoopbackAddress(request.socket?.remoteAddress) &&
    isLoopbackAddress(request.ip) &&
    isLoopbackHost(request.get('host')) &&
    !hasForwardingHeaders(request)
  );
}

/** Express middleware that restricts a route tree to direct local access. */
export function createLoopbackOnlyMiddleware(message: string) {
  return (request: Request, response: Response, next: NextFunction): void => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (!isLoopbackRequest(request)) {
      response
        .status(403)
        .json({ statusCode: 403, error: 'Forbidden', message });
      return;
    }
    next();
  };
}
