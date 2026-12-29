import {
  Body,
  Controller,
  Headers,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../../shared/presentation/decorators/rate-limit.decorator';
import {
  LeadService,
  type CaptureLeadInput,
} from '../application/lead.service';

@Controller('leads')
export class LeadController {
  constructor(private readonly leads: LeadService) {}

  @Post()
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'public-lead-capture', limit: 6, windowMs: 60_000 })
  capture(@Body() body: CaptureLeadInput) {
    return this.leads.capture(body);
  }

  @Post('site')
  claimSite(
    @Headers('x-lead-secret') secret: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    this.assertSecret(secret);
    return this.leads.claimSiteSubmission(body);
  }

  @Post('site/complete')
  completeSite(
    @Headers('x-lead-secret') secret: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    this.assertSecret(secret);
    return this.leads.finishSiteSubmission(body, true);
  }

  @Post('site/fail')
  failSite(
    @Headers('x-lead-secret') secret: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    this.assertSecret(secret);
    return this.leads.finishSiteSubmission(body, false);
  }

  private assertSecret(secret: string | undefined) {
    const expected = process.env.LEAD_WEBHOOK_SECRET || '';
    if (!expected)
      throw new ServiceUnavailableException(
        'Webhook de leads não configurado.',
      );
    const a = Buffer.from(secret || '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b))
      throw new UnauthorizedException('Segredo de webhook inválido.');
  }
}
