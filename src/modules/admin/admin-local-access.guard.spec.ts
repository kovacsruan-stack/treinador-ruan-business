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

  it.each([
    ['x-real-ip', '127.0.0.1'],
    ['x-forwarded-host', '127.0.0.1'],
    ['x-forwarded-port', '3000'],
    ['x-forwarded-prefix', '/admin'],
    ['x-forwarded-proto', 'https'],
  ])('rejects requests with untrusted %s headers', (header, value) => {
    expect(() =>
      guard.canActivate(
        createContext({
          headers: { [header]: value },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects cross-site fetch metadata', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          headers: { 'sec-fetch-site': 'cross-site' },
          get: jest.fn((name: string) =>
            name === 'host'
              ? '127.0.0.1:3000'
              : name === 'origin'
                ? 'http://127.0.0.1:3000'
                : name === 'sec-fetch-site'
                  ? 'cross-site'
                  : undefined,
          ),
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects a same-host request with a mismatched origin scheme', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          get: jest.fn((name: string) =>
            name === 'host'
              ? '127.0.0.1:3000'
              : name === 'origin'
                ? 'https://127.0.0.1:3000'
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
