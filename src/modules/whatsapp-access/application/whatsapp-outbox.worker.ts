import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';

@Injectable()
export class WhatsAppOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsAppOutboxWorker.name);
  private readonly enabled: boolean;
  private readonly intervalMs: number;
  private timer: NodeJS.Timeout | null = null;
  private activeCycle: Promise<number> | null = null;
  private shuttingDown = false;

  constructor(
    private readonly outbox: WhatsAppOutboxService,
    config: ConfigService,
  ) {
    this.enabled =
      config.get<string>('WHATSAPP_OUTBOX_WORKER_ENABLED') === 'true';
    const configuredInterval = Number(
      config.get<string>('WHATSAPP_OUTBOX_WORKER_INTERVAL_MS'),
    );
    this.intervalMs = Number.isInteger(configuredInterval)
      ? Math.min(Math.max(configuredInterval, 5_000), 60_000)
      : 10_000;
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.warn(
        'WhatsApp outbox worker disabled; queued messages remain pending.',
      );
      return;
    }

    this.timer = setInterval(
      () => void this.runCycle('scheduled'),
      this.intervalMs,
    );
    this.timer.unref?.();
    void this.runCycle('startup');
  }

  async onModuleDestroy(): Promise<void> {
    this.shuttingDown = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;

    // Let an in-flight batch persist its final delivery state before shutdown.
    await this.activeCycle?.then(() => undefined);
  }

  async runCycle(
    source: 'startup' | 'scheduled' = 'scheduled',
  ): Promise<number> {
    if (!this.enabled || this.shuttingDown || this.activeCycle) return 0;

    const cycle = (async (): Promise<number> => {
      try {
        const result = await this.outbox.processBatch(20);
        return result.sent;
      } catch (error) {
        const errorName = error instanceof Error ? error.name : 'UnknownError';
        this.logger.warn(
          `WhatsApp outbox ${source} cycle failed (${errorName}).`,
        );
        return 0;
      }
    })();

    this.activeCycle = cycle;
    try {
      return await cycle;
    } finally {
      if (this.activeCycle === cycle) this.activeCycle = null;
    }
  }
}
