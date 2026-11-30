import { AiProviderCircuitBreaker } from './ai-provider-circuit-breaker';

describe('AiProviderCircuitBreaker', () => {
  let now: number;
  let breaker: AiProviderCircuitBreaker;
  beforeEach(() => {
    now = 1_800_000_000_000;
    breaker = new AiProviderCircuitBreaker(3, 30_000, () => now);
  });

  it('opens after the configured consecutive failure threshold', () => {
    breaker.recordFailure('openai', 10);
    breaker.recordFailure('openai', 20);
    expect(breaker.tryAcquire('openai')).toBe(true);
    breaker.recordFailure('openai', 30);
    expect(breaker.snapshot('openai')).toMatchObject({
      state: 'OPEN',
      failures: 3,
      requests: 3,
    });
    expect(breaker.tryAcquire('openai')).toBe(false);
  });

  it('allows only one half-open probe after the reset timeout', () => {
    for (let i = 0; i < 3; i += 1) breaker.recordFailure('openai', 5);
    now += 30_001;
    expect(breaker.tryAcquire('openai')).toBe(true);
    expect(breaker.snapshot('openai').state).toBe('HALF_OPEN');
    expect(breaker.tryAcquire('openai')).toBe(false);
    breaker.recordSuccess('openai', 12);
    expect(breaker.snapshot('openai')).toMatchObject({
      state: 'CLOSED',
      failures: 0,
      successes: 1,
    });
    expect(breaker.tryAcquire('openai')).toBe(true);
  });

  it('reopens immediately when a half-open probe fails', () => {
    for (let i = 0; i < 3; i += 1) breaker.recordFailure('openai', 5);
    now += 30_001;
    expect(breaker.tryAcquire('openai')).toBe(true);
    breaker.recordFailure('openai', 8);
    expect(breaker.snapshot('openai').state).toBe('OPEN');
  });

  it('isolates state per provider and exposes latency counters', () => {
    breaker.recordSuccess('gemini', 123.4);
    expect(breaker.snapshot('gemini')).toMatchObject({
      state: 'CLOSED',
      successes: 1,
      lastLatencyMs: 123,
    });
    expect(breaker.snapshot('groq')).toMatchObject({
      state: 'CLOSED',
      requests: 0,
    });
  });
});
