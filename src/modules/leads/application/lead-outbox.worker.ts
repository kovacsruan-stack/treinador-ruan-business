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

  onModuleInit() {
    const url = process.env.LEAD_OUTBOX_CONSUMER_URL || '';
    const secret = process.env.LEAD_OUTBOX_CRON_SECRET || '';
    if (!url || !secret) return;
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
        if (!res.ok)
          this.logger.warn('Lead outbox consumer returned ' + res.status);
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      this.logger.warn('Lead outbox consumer unreachable');
    } finally {
      this.running = false;
    }
  }
}
