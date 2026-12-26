import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../../shared/presentation/decorators/rate-limit.decorator';
import {
  LeadService,
  type CaptureLeadInput,
  type CaptureSiteLeadInput,
} from '../application/lead.service';
import { LeadWebhookSecretGuard } from './lead-webhook-secret.guard';

@Controller('leads')
export class LeadController {
  constructor(private readonly leads: LeadService) {}

  @Post()
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'public-lead-capture', limit: 6, windowMs: 60_000 })
  capture(@Body() body: CaptureLeadInput) {
    return this.leads.capture(body);
  }

  // Webhook do site Essencial (Vercel /api/lead): payload completo com
  // questionário, consentimento e origem. Autenticado por X-Lead-Secret.
  @Post('site')
  @UseGuards(LeadWebhookSecretGuard, DistributedRateLimitGuard)
  @RateLimit({ scope: 'site-lead-webhook', limit: 30, windowMs: 60_000 })
  captureSite(@Body() body: CaptureSiteLeadInput) {
    return this.leads.captureSite(body);
  }
}
