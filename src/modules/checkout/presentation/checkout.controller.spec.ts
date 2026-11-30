import { BadRequestException } from '@nestjs/common';
import { CheckoutController } from './checkout.controller';

describe('CheckoutController', () => {
  it('returns a WhatsApp contact URL only for a valid configured number', () => {
    const checkout = {
      listAvailableProducts: jest.fn(),
      createSession: jest.fn(),
    };
    const links = { createConfirmation: jest.fn() };
    const config = { get: jest.fn().mockReturnValue('+55 (31) 99999-9999') };
    const controller = new CheckoutController(
      checkout as never,
      links as never,
      config as never,
    );

    expect(controller.getContactOptions()).toEqual({
      whatsapp: { enabled: true, url: 'https://wa.me/5531999999999' },
    });
  });

  it('keeps WhatsApp contact disabled when no valid public number is configured', () => {
    const checkout = {
      listAvailableProducts: jest.fn(),
      createSession: jest.fn(),
    };
    const links = { createConfirmation: jest.fn() };
    const config = { get: jest.fn().mockReturnValue(undefined) };
    const controller = new CheckoutController(
      checkout as never,
      links as never,
      config as never,
    );

    expect(controller.getContactOptions()).toEqual({
      whatsapp: { enabled: false, url: null },
    });
  });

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
      { get: jest.fn().mockReturnValue(undefined) } as never,
    );
    await expect(controller.confirmPayment('cs_test_123')).resolves.toEqual({
      status: 'PROCESSING',
    });
    expect(links.createConfirmation).toHaveBeenCalledWith('cs_test_123');
  });

  it('requires transactional WhatsApp consent and records the optional marketing choice', async () => {
    const checkout = {
      listAvailableProducts: jest.fn(),
      createSession: jest.fn(),
    };
    const links = {
      createConfirmation: jest.fn(),
      recordWhatsAppConsent: jest.fn().mockResolvedValue({
        status: 'PAID',
        channelStatus: 'AVAILABLE',
      }),
    };
    const controller = new CheckoutController(
      checkout as never,
      links as never,
      { get: jest.fn().mockReturnValue(undefined) } as never,
    );

    expect(() =>
      controller.recordWhatsAppConsent({
        sessionId: 'cs_test_123',
        transactionalConsent: false,
      }),
    ).toThrow(BadRequestException);
    expect(links.recordWhatsAppConsent).not.toHaveBeenCalled();

    await expect(
      controller.recordWhatsAppConsent({
        sessionId: 'cs_test_123',
        transactionalConsent: true,
        marketingConsent: true,
      }),
    ).resolves.toEqual({ status: 'PAID', channelStatus: 'AVAILABLE' });
    expect(links.recordWhatsAppConsent).toHaveBeenCalledWith(
      'cs_test_123',
      true,
    );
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
      { get: jest.fn().mockReturnValue(undefined) } as never,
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
