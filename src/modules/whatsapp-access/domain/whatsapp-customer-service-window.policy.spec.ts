import { isWithinWhatsAppCustomerServiceWindow } from './whatsapp-customer-service-window.policy';

describe('isWithinWhatsAppCustomerServiceWindow', () => {
  const now = new Date('2026-11-27T12:00:00.000Z').getTime();

  it.each([0, 1, 60_000, 23 * 60 * 60 * 1000, 24 * 60 * 60 * 1000])(
    'accepts valid elapsed time of %i milliseconds',
    (elapsed) => {
      expect(
        isWithinWhatsAppCustomerServiceWindow(new Date(now - elapsed), now),
      ).toBe(true);
    },
  );

  it.each([
    null,
    undefined,
    new Date(Number.NaN),
    new Date(now + 1),
    new Date(now - 24 * 60 * 60 * 1000 - 1),
  ])('rejects missing, invalid, future or expired timestamps: %s', (date) => {
    expect(isWithinWhatsAppCustomerServiceWindow(date, now)).toBe(false);
  });

  it('rejects a non-finite reference clock', () => {
    expect(
      isWithinWhatsAppCustomerServiceWindow(new Date(now), Number.NaN),
    ).toBe(false);
  });
});
