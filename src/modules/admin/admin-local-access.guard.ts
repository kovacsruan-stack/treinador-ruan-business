import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  hasForwardingHeaders,
  isLoopbackAddress,
  isLoopbackHost,
  normalizeAddress,
} from '../../shared/presentation/http/loopback-request';

@Injectable()
export class AdminLocalAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Pragma', 'no-cache');
    response.setHeader('Vary', 'Origin');

    const remoteAddress = normalizeAddress(request.socket.remoteAddress);
    const clientAddress = normalizeAddress(request.ip);
    const hostHeader = request.get('host');

    if (
      !isLoopbackAddress(remoteAddress) ||
      !isLoopbackAddress(clientAddress) ||
      !isLoopbackHost(hostHeader)
    ) {
      throw new ForbiddenException(
        'O painel administrativo aceita somente conexões locais.',
      );
    }

    // A local reverse proxy could hide the original client address.
    // Forwarded requests are rejected rather than trusted.
    if (hasForwardingHeaders(request)) {
      throw new ForbiddenException(
        'O painel administrativo não pode ser publicado por proxy.',
      );
    }

    if (request.get('sec-fetch-site') === 'cross-site') {
      throw new ForbiddenException('Origem de navegação não permitida.');
    }

    const origin = request.get('origin');
    if (origin) {
      const expectedOrigin = request.protocol + '://' + hostHeader;
      if (origin !== expectedOrigin) {
        throw new ForbiddenException('Origem da requisição não permitida.');
      }
    }

    return true;
  }
}
