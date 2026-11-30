import { Body, Controller, Post, UseGuards } from '@nestjs/common';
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
}
