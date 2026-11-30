interface MinuteBucket {
  minute: number;
  requests: number;
  clientErrors: number;
  serverErrors: number;
  totalDurationMs: number;
  maxDurationMs: number;
}

export interface HttpMetricsSnapshot {
  windowMinutes: number;
  requests: number;
  clientErrors: number;
  serverErrors: number;
  errorRate: number;
  averageLatencyMs: number;
  maxLatencyMs: number;
  sampledAt: string;
}

const WINDOW_MINUTES = 5;

export class HttpMetricsRegistry {
  private readonly buckets = new Map<number, MinuteBucket>();

  record(statusCode: number, durationMs: number, now = Date.now()): void {
    const minute = Math.floor(now / 60_000);
    let bucket = this.buckets.get(minute);
    if (!bucket) {
      bucket = {
        minute,
        requests: 0,
        clientErrors: 0,
        serverErrors: 0,
        totalDurationMs: 0,
        maxDurationMs: 0,
      };
      this.buckets.set(minute, bucket);
    }
    bucket.requests += 1;
    if (statusCode >= 500) bucket.serverErrors += 1;
    else if (statusCode >= 400) bucket.clientErrors += 1;
    const safeDuration = Number.isFinite(durationMs)
      ? Math.max(0, durationMs)
      : 0;
    bucket.totalDurationMs += safeDuration;
    bucket.maxDurationMs = Math.max(bucket.maxDurationMs, safeDuration);
    this.prune(minute);
  }

  snapshot(now = Date.now()): HttpMetricsSnapshot {
    const currentMinute = Math.floor(now / 60_000);
    this.prune(currentMinute);
    const buckets = Array.from(this.buckets.values()).filter(
      (bucket) => bucket.minute > currentMinute - WINDOW_MINUTES,
    );
    const totals = buckets.reduce(
      (result, bucket) => ({
        requests: result.requests + bucket.requests,
        clientErrors: result.clientErrors + bucket.clientErrors,
        serverErrors: result.serverErrors + bucket.serverErrors,
        totalDurationMs: result.totalDurationMs + bucket.totalDurationMs,
        maxDurationMs: Math.max(result.maxDurationMs, bucket.maxDurationMs),
      }),
      {
        requests: 0,
        clientErrors: 0,
        serverErrors: 0,
        totalDurationMs: 0,
        maxDurationMs: 0,
      },
    );
    const errors = totals.clientErrors + totals.serverErrors;
    return {
      windowMinutes: WINDOW_MINUTES,
      requests: totals.requests,
      clientErrors: totals.clientErrors,
      serverErrors: totals.serverErrors,
      errorRate: totals.requests
        ? Number((errors / totals.requests).toFixed(4))
        : 0,
      averageLatencyMs: totals.requests
        ? Number((totals.totalDurationMs / totals.requests).toFixed(2))
        : 0,
      maxLatencyMs: Number(totals.maxDurationMs.toFixed(2)),
      sampledAt: new Date(now).toISOString(),
    };
  }

  private prune(currentMinute: number): void {
    for (const minute of this.buckets.keys()) {
      if (minute <= currentMinute - WINDOW_MINUTES) this.buckets.delete(minute);
    }
  }
}

export const httpMetricsRegistry = new HttpMetricsRegistry();
