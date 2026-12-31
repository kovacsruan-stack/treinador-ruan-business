import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

/**
 * Triggers the Vercel outbox consumer, which owns the e-mail provider keys.
 * Disabled unless both env vars are set; the consumer itself claims stale
 * submissions atomically in the backend, so overlapping ticks are safe.
 */
@Injectable()
export class LeadOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LeadOutboxWorker.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private failures = 0;
  private nextAttemptAt = 0;

  onModuleInit() {
    const url = process.env.LEAD_OUTBOX_CONSUMER_URL || '';
    const secret = process.env.LEAD_OUTBOX_CRON_SECRET || '';
    if (!url || !secret) return;
    try {
      const parsed = new URL(url);
      const local =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (parsed.protocol !== 'https:' && !local) {
        this.logger.error('Lead outbox consumer URL must be https');
        return;
      }
    } catch {
      this.logger.error('Lead outbox consumer URL is invalid');
      return;
    }
    const tick = () => void this.run(url, secret);
    this.timer = setInterval(tick, 60_000);
    this.timer.unref?.();
    tick();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(url: string, secret: string): Promise<void> {
    if (this.running) return;
    if (Date.now() < this.nextAttemptAt) return;
    this.running = true;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 50_000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + secret },
          signal: controller.signal,
        });
        if (!res.ok) {
          this.failures += 1;
          this.logger.warn(
            'Lead outbox consumer returned ' +
              res.status +
              ' (failure ' +
              this.failures +
              ')',
          );
        } else this.failures = 0;
      } finally {
        clearTimeout(timeout);
        if (this.failures > 0)
          this.nextAttemptAt =
            Date.now() + Math.min(60_000 * 2 ** this.failures, 600_000);
      }
    } catch {
      this.failures += 1;
      this.logger.warn(
        'Lead outbox consumer unreachable (failure ' + this.failures + ')',
      );
    } finally {
      this.running = false;
    }
  }
}
