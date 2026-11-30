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
export class CatalogAdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('CATALOG_ADMIN_API_KEY');
    if (!expected || expected.length < 32) {
      throw new ServiceUnavailableException(
        'A chave administrativa do catálogo não está configurada.',
      );
    }
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.header('x-catalog-admin-key') ?? '';
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException('Credencial administrativa inválida.');
    }
    return true;
  }
}
