import { RequestContextMiddleware } from './request-context.middleware';
import type { NextFunction, Request, Response } from 'express';

describe('RequestContextMiddleware', () => {
  let middleware: RequestContextMiddleware;
  let request: Partial<Request>;
  let response: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;
  let finish: (() => void) | undefined;

  beforeEach(() => {
    middleware = new RequestContextMiddleware();
    request = {
      method: 'GET',
      path: '/api/v1/health',
      header: jest.fn().mockReturnValue(undefined),
    };
    response = {
      statusCode: 200,
      setHeader: jest.fn(),
      once: jest.fn((_event: string, listener: () => void) => {
        finish = listener;
        return response as Response;
      }),
    };
    next = jest.fn();
    jest
      .spyOn(
        (
          middleware as unknown as {
            logger: { log: (message: string) => void };
          }
        ).logger,
        'log',
      )
      .mockImplementation();
    jest
      .spyOn(
        (
          middleware as unknown as {
            logger: { warn: (message: string) => void };
          }
        ).logger,
        'warn',
      )
      .mockImplementation();
    jest
      .spyOn(
        (
          middleware as unknown as {
            logger: { error: (message: string) => void };
          }
        ).logger,
        'error',
      )
      .mockImplementation();
  });

  it('generates a request id, returns it in the response and continues', () => {
    middleware.use(request as Request, response as Response, next);

    expect(response.setHeader).toHaveBeenCalledWith(
      'x-request-id',
      expect.any(String),
    );
    expect(next).toHaveBeenCalledTimes(1);
    expect(finish).toBeDefined();
  });

  it('preserves a safe caller-provided request id', () => {
    request.header = jest.fn().mockReturnValue('gateway-req_123');

    middleware.use(request as Request, response as Response, next);

    expect(response.setHeader).toHaveBeenCalledWith(
      'x-request-id',
      'gateway-req_123',
    );
  });

  it('prefers a safe correlation id and returns both correlation headers', () => {
    request.header = jest.fn((name: string) =>
      name === 'x-correlation-id' ? 'corr-2026-01' : 'request-fallback',
    ) as unknown as Request['header'];

    middleware.use(request as Request, response as Response, next);

    expect(response.setHeader).toHaveBeenCalledWith(
      'x-correlation-id',
      'corr-2026-01',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'x-request-id',
      'corr-2026-01',
    );
  });
  it('replaces unsafe request ids to prevent log injection', () => {
    request.header = jest.fn().mockReturnValue('bad\nforged-log');

    middleware.use(request as Request, response as Response, next);

    expect(response.setHeader).toHaveBeenCalledWith(
      'x-request-id',
      expect.not.stringContaining('\n'),
    );
  });

  it('logs only route metadata after the response finishes', () => {
    const log = jest.spyOn(
      (middleware as unknown as { logger: { log: (message: string) => void } })
        .logger,
      'log',
    );
    request.header = jest.fn().mockReturnValue('request-42');

    middleware.use(request as Request, response as Response, next);
    finish?.();

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('http.request.completed'),
    );
    expect(log).toHaveBeenCalledWith(expect.stringContaining('request-42'));
    expect(log).toHaveBeenCalledWith(
      expect.not.stringContaining('authorization'),
    );
  });
});
