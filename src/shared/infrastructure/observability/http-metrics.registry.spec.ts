import { HttpMetricsRegistry } from './http-metrics.registry';

describe('HttpMetricsRegistry', () => {
  it('aggregates request volume, errors and latency in a bounded five-minute window', () => {
    const registry = new HttpMetricsRegistry();
    const now = Date.UTC(2026, 10, 26, 12, 0, 0);
    registry.record(200, 20, now);
    registry.record(404, 30, now + 1_000);
    registry.record(503, 50, now + 2_000);

    expect(registry.snapshot(now + 3_000)).toMatchObject({
      windowMinutes: 5,
      requests: 3,
      clientErrors: 1,
      serverErrors: 1,
      errorRate: 0.6667,
      averageLatencyMs: 33.33,
      maxLatencyMs: 50,
    });
  });

  it('expires buckets outside the rolling window', () => {
    const registry = new HttpMetricsRegistry();
    const now = Date.UTC(2026, 10, 26, 12, 0, 0);
    registry.record(200, 10, now);

    expect(registry.snapshot(now + 5 * 60_000)).toMatchObject({
      requests: 0,
      errorRate: 0,
      averageLatencyMs: 0,
    });
  });

  it('normalizes invalid duration values without poisoning metrics', () => {
    const registry = new HttpMetricsRegistry();
    const now = Date.UTC(2026, 10, 26, 12, 0, 0);
    registry.record(200, Number.NaN, now);
    registry.record(200, -10, now);

    expect(registry.snapshot(now).averageLatencyMs).toBe(0);
  });
});
