import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export type AdminRole =
  'SUPER_ADMIN' | 'ADMIN' | 'OPERATOR' | 'AUDITOR' | 'VIEWER';

export const ADMIN_ROLE_LEVELS: Readonly<Record<AdminRole, number>> = {
  VIEWER: 10,
  AUDITOR: 20,
  OPERATOR: 30,
  ADMIN: 40,
  SUPER_ADMIN: 50,
};

export const REQUIRED_ADMIN_ROLE_KEY = 'required_admin_role';

export const RequireAdminRole = (role: AdminRole) =>
  SetMetadata(REQUIRED_ADMIN_ROLE_KEY, role);

class SecurityAuthMetrics {
  private failures: number[] = [];

  recordFailure(now = Date.now()): void {
    this.failures.push(now);
    this.prune(now);
  }

  countRecentFailures(windowMs = 15 * 60_000, now = Date.now()): number {
    this.prune(now, windowMs);
    return this.failures.length;
  }

  reset(): void {
    this.failures = [];
  }

  private prune(now: number, windowMs = 15 * 60_000): void {
    const cutoff = now - windowMs;
    this.failures = this.failures.filter((t) => t >= cutoff);
  }
}

export const securityAuthMetrics = new SecurityAuthMetrics();

@Injectable()
export class AdminRbacGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRole = this.reflector.getAllAndOverride<
      AdminRole | undefined
    >(REQUIRED_ADMIN_ROLE_KEY, [context.getHandler(), context.getClass()]);

    const request = context.switchToHttp().getRequest<
      Request & { adminPrincipal?: { role: AdminRole } }
    >();
    const effectiveRole = request.adminPrincipal?.role;
    if (!effectiveRole || !Object.hasOwn(ADMIN_ROLE_LEVELS, effectiveRole)) {
      securityAuthMetrics.recordFailure();
      throw new ForbiddenException('Authenticated administrator session required.');
    }

    const minimumRole: AdminRole =
      requiredRole ??
      (request.method === 'GET' || request.method === 'HEAD'
        ? 'VIEWER'
        : 'OPERATOR');

    if (ADMIN_ROLE_LEVELS[effectiveRole] < ADMIN_ROLE_LEVELS[minimumRole]) {
      securityAuthMetrics.recordFailure();
      throw new ForbiddenException(
        `Acesso negado por polÃƒÂ­tica RBAC: o perfil '${effectiveRole}' nÃƒÂ£o possui permissÃƒÂ£o para esta operaÃƒÂ§ÃƒÂ£o (requer '${minimumRole}' ou superior).`,
      );
    }

    return true;
  }
}
