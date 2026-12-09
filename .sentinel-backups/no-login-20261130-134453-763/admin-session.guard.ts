import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AdminSessionService } from './admin-session.service';

export type AdminAuthenticatedRequest = Request & {
  adminPrincipal?: { sub: 'admin'; role: 'SUPER_ADMIN' };
};

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(private readonly sessions: AdminSessionService) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<AdminAuthenticatedRequest>();
    const response = http.getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Pragma', 'no-cache');

    if (!this.sessions.validateRequest(request)) {
      throw new UnauthorizedException('Administrative session is invalid or expired.');
    }
    request.adminPrincipal = { sub: 'admin', role: 'SUPER_ADMIN' };
    return true;
  }
}
