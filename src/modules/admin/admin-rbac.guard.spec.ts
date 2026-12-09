import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRbacGuard, securityAuthMetrics } from './admin-rbac.guard';

describe('AdminRbacGuard', () => {
  let guard: AdminRbacGuard;
  let reflector: jest.Mocked<Pick<Reflector, 'getAllAndOverride'>>;

  const createContext = (
    role: string | undefined,
    method = 'GET',
  ): ExecutionContext => {
    const request = {
      method,
      header: jest.fn((name: string) =>
        name === 'x-admin-role' ? role : undefined,
      ),
    };

    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn(() => ({
        getRequest: () => request,
      })),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    };
    guard = new AdminRbacGuard(reflector as unknown as Reflector);
    securityAuthMetrics.reset();
  });

  it('rejects prototype properties instead of treating them as roles', () => {
    expect(() => guard.canActivate(createContext('__proto__'))).toThrow(
      ForbiddenException,
    );
    expect(securityAuthMetrics.countRecentFailures()).toBe(1);
  });

  it.each([
    'constructor',
    'toString',
    'valueOf',
    'hasOwnProperty',
    'prototype',
  ])('rejects inherited object key %s as a role', (role) => {
    expect(() => guard.canActivate(createContext(role))).toThrow(
      ForbiddenException,
    );
  });
  it('rejects unknown role values', () => {
    expect(() => guard.canActivate(createContext('ROOT'))).toThrow(
      ForbiddenException,
    );
  });

  it('allows a valid role when it meets the required role', () => {
    reflector.getAllAndOverride.mockReturnValue('OPERATOR');
    expect(guard.canActivate(createContext('ADMIN', 'POST'))).toBe(true);
  });

  it('rejects a role below the required permission level', () => {
    reflector.getAllAndOverride.mockReturnValue('ADMIN');
    expect(() => guard.canActivate(createContext('VIEWER', 'POST'))).toThrow(
      ForbiddenException,
    );
  });

  it('defaults read requests to VIEWER and writes to OPERATOR', () => {
    expect(guard.canActivate(createContext('VIEWER', 'GET'))).toBe(true);
    expect(guard.canActivate(createContext('OPERATOR', 'POST'))).toBe(true);
    expect(() => guard.canActivate(createContext('VIEWER', 'POST'))).toThrow(
      ForbiddenException,
    );
  });
});
