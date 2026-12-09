import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

const SESSION_COOKIE = 'tr_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

interface SessionPayload {
  sub: 'admin';
  exp: number;
}

interface LoginBucket {
  attempts: number;
  resetAt: number;
}

@Injectable()
export class AdminSessionService {
  private readonly loginBuckets = new Map<string, LoginBucket>();

  constructor(private readonly config: ConfigService) {}

  login(password: unknown, request: Request, response: Response): void {
    this.assertSameOrigin(request);
    this.assertLoginRateLimit(request);

    const expectedPassword = this.config.get<string>('ADMIN_PASSWORD');
    const secret = this.config.get<string>('ADMIN_SESSION_SECRET');
    if (
      !expectedPassword ||
      expectedPassword.length < 16 ||
      !secret ||
      secret.length < 32
    ) {
      throw new ServiceUnavailableException(
        'A autenticaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o administrativa nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ configurada.',
      );
    }

    const provided = typeof password === 'string' ? password : '';
    const expectedBuffer = Buffer.from(expectedPassword);
    const providedBuffer = Buffer.from(provided);
    const valid =
      expectedBuffer.length === providedBuffer.length &&
      timingSafeEqual(expectedBuffer, providedBuffer);

    if (!valid)
      throw new UnauthorizedException(
        'Credenciais invÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lidas.',
      );

    const payload: SessionPayload = {
      sub: 'admin',
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = this.sign(encoded, secret);
    response.cookie(SESSION_COOKIE, encoded + '.' + signature, {
      httpOnly: true,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: '/api/v1/admin',
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
    response.setHeader('Cache-Control', 'no-store');
    this.loginBuckets.delete(this.getClientKey(request));
  }

  validateRequest(request: Request): boolean {
    const secret = this.config.get<string>('ADMIN_SESSION_SECRET');
    if (!secret || secret.length < 32) return false;

    const token = this.readCookie(request, SESSION_COOKIE);
    if (!token) return false;
    const separator = token.lastIndexOf('.');
    if (separator <= 0) return false;

    const encoded = token.slice(0, separator);
    const signature = token.slice(separator + 1);
    const expected = this.sign(encoded, secret);
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(signature);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    )
      return false;

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<SessionPayload>;
      return (
        payload.sub === 'admin' &&
        Number.isInteger(payload.exp) &&
        (payload.exp ?? 0) > Math.floor(Date.now() / 1000)
      );
    } catch {
      return false;
    }
  }

  logout(request: Request, response: Response): void {
    this.assertSameOrigin(request);
    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: '/api/v1/admin',
    });
    response.setHeader('Cache-Control', 'no-store');
  }

  assertSameOrigin(request: Request): void {
    const origin = request.header('origin');
    if (!origin) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        throw new UnauthorizedException(
          'Origem da requisiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o validada.',
        );
      }
      return;
    }
    const expectedOrigin = request.protocol + '://' + request.get('host');
    if (origin !== expectedOrigin) {
      throw new UnauthorizedException(
        'Origem da requisiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o invÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lida.',
      );
    }
  }

  private assertLoginRateLimit(request: Request): void {
    const key = this.getClientKey(request);
    const now = Date.now();
    const current = this.loginBuckets.get(key);
    if (!current || current.resetAt <= now) {
      if (this.loginBuckets.size >= 10000) {
        for (const [bucketKey, bucket] of this.loginBuckets) {
          if (bucket.resetAt <= now) this.loginBuckets.delete(bucketKey);
        }
        if (this.loginBuckets.size >= 10000) {
          throw new HttpException(
            'Authentication capacity reached.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }
      this.loginBuckets.set(key, {
        attempts: 1,
        resetAt: now + LOGIN_WINDOW_MS,
      });
      return;
    }
    if (current.attempts >= LOGIN_MAX_ATTEMPTS) {
      throw new HttpException(
        'Too many login attempts. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    current.attempts += 1;
  }

  private getClientKey(request: Request): string {
    return (request.ip || request.socket.remoteAddress || 'unknown').slice(
      0,
      128,
    );
  }

  private readCookie(request: Request, name: string): string | undefined {
    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) return undefined;
    for (const entry of cookieHeader.split(';')) {
      const separator = entry.indexOf('=');
      if (separator < 0) continue;
      if (entry.slice(0, separator).trim() === name) {
        try {
          return decodeURIComponent(entry.slice(separator + 1).trim());
        } catch {
          return undefined;
        }
      }
    }
    return undefined;
  }

  private sign(value: string, secret: string): string {
    return createHmac('sha256', secret).update(value).digest('base64url');
  }
}
