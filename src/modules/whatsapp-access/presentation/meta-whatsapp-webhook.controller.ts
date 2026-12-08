import { Controller, Get, Headers, Post, Query, Req } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { MetaWhatsAppWebhookService } from '../application/meta-whatsapp-webhook.service';

@Controller('webhooks/whatsapp')
export class MetaWhatsAppWebhookController {
  constructor(private readonly service: MetaWhatsAppWebhookService) {}

  @Get('meta')
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ): string {
    return this.service.verifyChallenge(mode, token, challenge);
  }

  @Post('meta')
  receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature?: string,
  ): Promise<{
    processed: number;
    ignored: number;
    deliveryStatusesUpdated: number;
  }> {
    return this.service.processWebhook(request.rawBody, signature);
  }
}
