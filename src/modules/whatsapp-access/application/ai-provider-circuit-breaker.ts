export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitSnapshot {
  state: CircuitState;
  failures: number;
  successes: number;
  requests: number;
  openedAt: string | null;
  nextAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastLatencyMs: number | null;
}

interface CircuitRecord {
  state: CircuitState;
  consecutiveFailures: number;
  successes: number;
  requests: number;
  openedAt: number | null;
  nextAttemptAt: number | null;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastLatencyMs: number | null;
  probeInFlight: boolean;
}

export class AiProviderCircuitBreaker {
  private readonly records = new Map<string, CircuitRecord>();

  constructor(
    private readonly failureThreshold = 3,
    private readonly resetTimeoutMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {
    if (!Number.isInteger(failureThreshold) || failureThreshold < 1) {
      throw new RangeError('Circuit failure threshold must be positive.');
    }
    if (!Number.isFinite(resetTimeoutMs) || resetTimeoutMs < 1) {
      throw new RangeError('Circuit reset timeout must be positive.');
    }
  }

  tryAcquire(provider: string): boolean {
    const record = this.getRecord(provider);
    if (record.state === 'CLOSED') return true;
    if (record.state === 'OPEN') {
      if (record.nextAttemptAt === null || this.now() < record.nextAttemptAt) {
        return false;
      }
      record.state = 'HALF_OPEN';
    }
    if (record.probeInFlight) return false;
    record.probeInFlight = true;
    return true;
  }

  recordSuccess(provider: string, latencyMs: number): void {
    const record = this.getRecord(provider);
    record.requests += 1;
    record.successes += 1;
    record.consecutiveFailures = 0;
    record.state = 'CLOSED';
    record.openedAt = null;
    record.nextAttemptAt = null;
    record.probeInFlight = false;
    record.lastSuccessAt = this.now();
    record.lastLatencyMs = Math.max(0, Math.round(latencyMs));
  }

  recordFailure(provider: string, latencyMs: number): void {
    const record = this.getRecord(provider);
    record.requests += 1;
    record.consecutiveFailures += 1;
    record.probeInFlight = false;
    record.lastFailureAt = this.now();
    record.lastLatencyMs = Math.max(0, Math.round(latencyMs));
    if (
      record.state === 'HALF_OPEN' ||
      record.consecutiveFailures >= this.failureThreshold
    ) {
      record.state = 'OPEN';
      record.openedAt = this.now();
      record.nextAttemptAt = this.now() + this.resetTimeoutMs;
    }
  }

  snapshot(provider: string): CircuitSnapshot {
    const record = this.getRecord(provider);
    const iso = (value: number | null): string | null =>
      value === null ? null : new Date(value).toISOString();
    return {
      state: record.state,
      failures: record.consecutiveFailures,
      successes: record.successes,
      requests: record.requests,
      openedAt: iso(record.openedAt),
      nextAttemptAt: iso(record.nextAttemptAt),
      lastSuccessAt: iso(record.lastSuccessAt),
      lastFailureAt: iso(record.lastFailureAt),
      lastLatencyMs: record.lastLatencyMs,
    };
  }

  private getRecord(provider: string): CircuitRecord {
    const existing = this.records.get(provider);
    if (existing) return existing;
    const created: CircuitRecord = {
      state: 'CLOSED',
      consecutiveFailures: 0,
      successes: 0,
      requests: 0,
      openedAt: null,
      nextAttemptAt: null,
      lastSuccessAt: null,
      lastFailureAt: null,
      lastLatencyMs: null,
      probeInFlight: false,
    };
    this.records.set(provider, created);
    return created;
  }
}
