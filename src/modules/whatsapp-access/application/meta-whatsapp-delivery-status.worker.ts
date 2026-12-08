import { ConfigService } from '@nestjs/config';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';

@Injectable()
export class MetaWhatsAppDeliveryStatusWorker
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(MetaWhatsAppDeliveryStatusWorker.name);
  private readonly intervalMs = 15_000;
  private interval: NodeJS.Timeout | null = null;
  private activeCycle: Promise<number> | null = null;
  private shuttingDown = false;

  constructor(
    private readonly deliveryStatuses: MetaWhatsAppDeliveryStatusService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (
      this.config.get<string>('WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED') !==
      'true'
    ) {
      return;
    }

    this.interval = setInterval(() => {
      void this.runCycle('scheduled');
    }, this.intervalMs);
    this.interval.unref?.();
    void this.runCycle('startup');
  }

  async onModuleDestroy(): Promise<void> {
    this.shuttingDown = true;
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    await this.activeCycle?.then(() => undefined);
  }

  async runCycle(
    source: 'startup' | 'scheduled' = 'scheduled',
  ): Promise<number> {
    if (this.shuttingDown || this.activeCycle) return 0;

    const cycle = (async (): Promise<number> => {
      try {
        return await this.deliveryStatuses.processPending(100);
      } catch {
        this.logger.warn(
          `Falha no ciclo ${source} de reconciliacao dos callbacks Meta.`,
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
