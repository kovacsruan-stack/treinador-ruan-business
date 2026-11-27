import { BadRequestException } from '@nestjs/common';
import { CheckoutController } from './checkout.controller';

describe('CheckoutController', () => {
  it('delegates paid-session confirmation without caching', async () => {
    const checkout = {
      listAvailableProducts: jest.fn(),
      createSession: jest.fn(),
    };
    const links = {
      createConfirmation: jest.fn().mockResolvedValue({ status: 'PROCESSING' }),
    };
    const controller = new CheckoutController(
      checkout as never,
      links as never,
    );
    await expect(controller.confirmPayment('cs_test_123')).resolves.toEqual({
      status: 'PROCESSING',
    });
    expect(links.createConfirmation).toHaveBeenCalledWith('cs_test_123');
  });

  it('requires a client idempotency key for checkout session creation', async () => {
    const checkout = {
      listAvailableProducts: jest.fn(),
      createSession: jest.fn().mockResolvedValue({
        checkoutUrl: 'https://checkout.stripe.com/session',
      }),
    };
    const links = { createConfirmation: jest.fn() };
    const controller = new CheckoutController(
      checkout as never,
      links as never,
    );
    const body = {
      name: 'Cliente',
      phoneE164: '+5531999999999',
      productCode: 'TREINO-ESSENCIAL',
      whatsappConsent: true,
      marketingConsent: false,
    };
    const request = {
      get: jest.fn().mockReturnValue('test-agent'),
    };

    expect(() => controller.createSession(body, request as never)).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.createSession(
        body,
        request as never,
        ['d5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2'] as unknown as string,
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.createSession(body, request as never, 'x'.repeat(37)),
    ).toThrow(BadRequestException);
    expect(checkout.createSession).not.toHaveBeenCalled();

    await controller.createSession(
      body,
      request as never,
      'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );
    expect(checkout.createSession).toHaveBeenCalledWith(
      body,
      { clientUserAgent: 'test-agent' },
      'd5f8c28a-46e0-4a7a-9c3a-1b84aeb5f4e2',
    );
  });
});
