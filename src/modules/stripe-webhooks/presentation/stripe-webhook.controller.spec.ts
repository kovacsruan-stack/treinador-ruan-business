import { BadRequestException } from '@nestjs/common';
import { StripeWebhookService } from '../application/stripe-webhook.service';
import { StripeWebhookController } from './stripe-webhook.controller';

describe('StripeWebhookController', () => {
  const handle = jest.fn();
  const controller = new StripeWebhookController({
    handle,
  } as unknown as StripeWebhookService);

  beforeEach(() => jest.clearAllMocks());

  it('rejects requests without a signature or raw body', () => {
    const request = { rawBody: Buffer.from('{}') };

    expect(() => controller.handle(undefined, request as never)).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.handle('sig_test', { rawBody: undefined } as never),
    ).toThrow(BadRequestException);
    expect(handle).not.toHaveBeenCalled();
  });

  it('passes the raw body and signature to the webhook service', () => {
    const rawBody = Buffer.from('{"id":"evt_1"}');
    handle.mockResolvedValue({ received: true });

    expect(controller.handle('sig_test', { rawBody } as never)).toBe(
      handle.mock.results[0]?.value,
    );
    expect(handle).toHaveBeenCalledWith(rawBody, 'sig_test');
  });
});
