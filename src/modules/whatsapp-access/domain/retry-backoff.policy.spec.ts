import { calculateWhatsAppRetryDelayMs } from './retry-backoff.policy';

describe('calculateWhatsAppRetryDelayMs', () => {
  it('uses exponential backoff with bounded positive jitter', () => {
    const delay = calculateWhatsAppRetryDelayMs(1, 'outbox-a');

    expect(delay).toBeGreaterThanOrEqual(60_000);
    expect(delay).toBeLessThanOrEqual(72_000);
  });

  it('returns a stable delay for the same attempt and message', () => {
    expect(calculateWhatsAppRetryDelayMs(3, 'outbox-stable')).toBe(
      calculateWhatsAppRetryDelayMs(3, 'outbox-stable'),
    );
  });

  it('caps the delay at one hour', () => {
    expect(calculateWhatsAppRetryDelayMs(7, 'outbox-cap')).toBe(3_600_000);
    expect(calculateWhatsAppRetryDelayMs(100, 'outbox-cap')).toBe(3_600_000);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid attempt number: %s',
    (attempt) => {
      expect(() => calculateWhatsAppRetryDelayMs(attempt, 'outbox')).toThrow(
        RangeError,
      );
    },
  );

  it.each(['', '   '])('rejects an empty message seed: %j', (seed) => {
    expect(() => calculateWhatsAppRetryDelayMs(1, seed)).toThrow(TypeError);
  });
});
