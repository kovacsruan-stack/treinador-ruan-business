import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AdminLocalAccessGuard } from './admin-local-access.guard';

interface TestContext extends ExecutionContext {
  setHeaderMock: jest.Mock;
}

function createContext(overrides: Partial<Request> = {}): TestContext {
  const request = {
    socket: { remoteAddress: '127.0.0.1' },
    ip: '127.0.0.1',
    protocol: 'http',
    headers: {},
    get: jest.fn((name: string) => {
      if (name === 'host') return '127.0.0.1:3000';
      if (name === 'origin') return 'http://127.0.0.1:3000';
      return undefined;
    }),
    ...overrides,
  } as unknown as Request;
  const setHeaderMock = jest.fn();
  const response = { setHeader: setHeaderMock } as unknown as Response;
  return {
    setHeaderMock,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as TestContext;
}

describe('AdminLocalAccessGuard', () => {
  const guard = new AdminLocalAccessGuard();

  it('allows requests originating from localhost', () => {
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('rejects connections from a remote address', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          socket: { remoteAddress: '192.0.2.10' } as Request['socket'],
          ip: '192.0.2.10',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects proxy-forwarded requests', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          headers: { 'x-forwarded-for': '203.0.113.10' },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects non-loopback hosts to prevent DNS rebinding', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          get: jest.fn((name: string) =>
            name === 'host'
              ? 'attacker.example'
              : name === 'origin'
                ? 'http://attacker.example'
                : undefined,
          ),
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects cross-origin requests', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          get: jest.fn((name: string) =>
            name === 'host'
              ? '127.0.0.1:3000'
              : name === 'origin'
                ? 'https://attacker.example'
                : undefined,
          ),
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('sets no-store response headers', () => {
    const context = createContext();
    guard.canActivate(context);
    expect(context.setHeaderMock).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
    expect(context.setHeaderMock).toHaveBeenCalledWith('Pragma', 'no-cache');
  });
});
