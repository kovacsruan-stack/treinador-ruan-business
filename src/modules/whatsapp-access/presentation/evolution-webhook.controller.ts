import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { EvolutionWebhookService } from '../application/evolution-webhook.service';

@Controller('webhooks/evolution')
export class EvolutionWebhookController {
  constructor(private readonly service: EvolutionWebhookService) {}

  @Post()
  @HttpCode(200)
  receive(
    @Headers('x-evolution-webhook-secret') secret: string,
    @Body() payload: unknown,
  ): Promise<{ processed: number; ignored: number }> {
    return this.service.receive(secret, payload);
  }
}
