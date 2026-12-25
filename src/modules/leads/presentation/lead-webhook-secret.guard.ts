import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

@Injectable()
export class LeadWebhookSecretGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('LEAD_WEBHOOK_SECRET');
    if (!expected || expected.length < 32) {
      throw new ServiceUnavailableException(
        'O segredo do webhook de leads não está configurado.',
      );
    }
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.header('x-lead-secret') ?? '';
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException('Credencial do webhook inválida.');
    }
    return true;
  }
}
