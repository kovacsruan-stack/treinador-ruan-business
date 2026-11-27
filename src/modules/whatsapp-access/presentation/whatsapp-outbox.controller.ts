import { Controller, Post, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { WhatsAppOutboxService } from '../application/whatsapp-outbox.service';

@Controller('internal/whatsapp/outbox')
@UseGuards(InternalApiKeyGuard)
export class WhatsAppOutboxController {
  constructor(private readonly outbox: WhatsAppOutboxService) {}

  @Post('process')
  process(): Promise<{
    claimed: number;
    sent: number;
    retrying: number;
    failed: number;
    dead: number;
  }> {
    return this.outbox.processBatch(20);
  }
}
