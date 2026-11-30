import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExecutionContext } from '@nestjs/common';
import { InternalApiKeyGuard } from './internal-api-key.guard';

describe('InternalApiKeyGuard', () => {
  const expectedKey = 'internal-api-key-for-unit-tests-123456';

  function createGuard(configuredKey?: string) {
    const config = {
      get: jest.fn(() => configuredKey),
    } as unknown as ConfigService;
    const guard = new InternalApiKeyGuard(config);
    const request = {
      header: jest.fn((name: string) =>
        name === 'x-internal-api-key' ? expectedKey : undefined,
      ),
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return { guard, request, context };
  }

  it('allows requests with the configured internal API key', () => {
    const { guard, context, request } = createGuard(expectedKey);

    expect(guard.canActivate(context)).toBe(true);
    expect(request.header).toHaveBeenCalledWith('x-internal-api-key');
  });

  it('rejects missing credentials', () => {
    const { guard, context, request } = createGuard(expectedKey);
    request.header.mockReturnValue(undefined);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rejects credentials with a different length or value', () => {
    const { guard, context, request } = createGuard(expectedKey);
    request.header.mockReturnValue('wrong-key');

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    request.header.mockReturnValue('x'.repeat(expectedKey.length));
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('fails closed when the server key is missing or too short', () => {
    const missing = createGuard(undefined);
    expect(() => missing.guard.canActivate(missing.context)).toThrow(
      ServiceUnavailableException,
    );

    const short = createGuard('short');
    expect(() => short.guard.canActivate(short.context)).toThrow(
      ServiceUnavailableException,
    );
  });
});
