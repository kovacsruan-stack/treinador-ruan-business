import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../../shared/presentation/decorators/rate-limit.decorator';
import { EssentialTriageService } from '../application/essential-triage.service';
import {
  AssignEssentialProtocolDto,
  SubmitEssentialTriageDto,
} from './essential-triage.dto';

@Controller('triage/essential')
@UseGuards(InternalApiKeyGuard, DistributedRateLimitGuard)
export class EssentialTriageController {
  constructor(private readonly service: EssentialTriageService) {}

  @Post('orders/:orderId')
  @RateLimit({ scope: 'triage-submit', limit: 10, windowMs: 60_000 })
  submit(
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() body: SubmitEssentialTriageDto,
  ) {
    return this.service.submitForPaidOrder(orderId, body);
  }

  @Get('pending')
  @RateLimit({ scope: 'triage-pending', limit: 30, windowMs: 60_000 })
  listPending() {
    return this.service.listAwaitingProtocol();
  }

  @Patch('orders/:orderId/protocol')
  @RateLimit({ scope: 'triage-assign', limit: 10, windowMs: 60_000 })
  assignProtocol(
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() body: AssignEssentialProtocolDto,
  ) {
    return this.service.assignPublishedProtocol(orderId, body.protocolCode);
  }
}
