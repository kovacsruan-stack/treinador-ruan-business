import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExecutionContext } from '@nestjs/common';
import { CatalogAdminGuard } from './catalog-admin.guard';

describe('CatalogAdminGuard', () => {
  const expectedKey = 'catalog-admin-key-for-unit-tests-123456';

  function createGuard(configuredKey?: string) {
    const config = {
      get: jest.fn(() => configuredKey),
    } as unknown as ConfigService;
    const guard = new CatalogAdminGuard(config);
    const request = {
      header: jest.fn((name: string) =>
        name === 'x-catalog-admin-key' ? expectedKey : undefined,
      ),
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return { guard, request, context };
  }

  it('allows requests with the configured catalog administrator key', () => {
    const { guard, context, request } = createGuard(expectedKey);

    expect(guard.canActivate(context)).toBe(true);
    expect(request.header).toHaveBeenCalledWith('x-catalog-admin-key');
  });

  it('rejects missing and incorrect credentials', () => {
    const { guard, context, request } = createGuard(expectedKey);
    request.header.mockReturnValue(undefined);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    request.header.mockReturnValue('incorrect-key');
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('fails closed when the administrator key is missing or too short', () => {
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
