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
  private interval?: NodeJS.Timeout;
  private processing = false;

  constructor(
    private readonly deliveryStatuses: MetaWhatsAppDeliveryStatusService,
  ) {}

  onModuleInit(): void {
    this.interval = setInterval(() => {
      void this.runCycle('scheduled');
    }, this.intervalMs);
    this.interval.unref?.();
    void this.runCycle('startup');
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
    this.interval = undefined;
  }

  async runCycle(
    source: 'startup' | 'scheduled' = 'scheduled',
  ): Promise<number> {
    if (this.processing) return 0;
    this.processing = true;
    try {
      return await this.deliveryStatuses.processPending(100);
    } catch {
      this.logger.warn(
        `Falha no ciclo ${source} de reconciliacao dos callbacks Meta.`,
      );
      return 0;
    } finally {
      this.processing = false;
    }
  }
}
