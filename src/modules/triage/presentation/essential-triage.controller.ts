import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UnauthorizedException,
  Header,
  UseGuards,
} from '@nestjs/common';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../../shared/presentation/decorators/rate-limit.decorator';
import { EssentialTriageService } from '../application/essential-triage.service';
import { CheckoutConversationLinkService } from '../../checkout/application/checkout-conversation-link.service';
import {
  AssignEssentialProtocolDto,
  SubmitEssentialTriageDto,
  SubmitPublicEssentialTriageDto,
} from './essential-triage.dto';

@Controller('triage/essential')
export class EssentialTriageController {
  constructor(
    private readonly service: EssentialTriageService,
    private readonly checkoutLinks: CheckoutConversationLinkService,
  ) {}

  @Post('orders/:orderId')
  @UseGuards(InternalApiKeyGuard, DistributedRateLimitGuard)
  @RateLimit({ scope: 'triage-submit', limit: 10, windowMs: 60_000 })
  submit(
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() body: SubmitEssentialTriageDto,
  ) {
    return this.service.submitForPaidOrder(orderId, body);
  }

  @Post('public')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'triage-public-submit', limit: 5, windowMs: 600_000 })
  @Header('Cache-Control', 'no-store, private')
  async submitPublic(@Body() body: SubmitPublicEssentialTriageDto) {
    const orderId = await this.checkoutLinks.validateTriageToken(body.token);
    if (!orderId) {
      throw new UnauthorizedException('Link de triagem inválido ou expirado.');
    }
    const answers = {
      objective: body.objective,
      trainingLocation: body.trainingLocation,
      experience: body.experience,
      trainingDays: body.trainingDays,
      ...(body.preferredSplit ? { preferredSplit: body.preferredSplit } : {}),
    };
    const submission = await this.service.submitForPaidOrder(orderId, answers);
    return {
      status: submission.status,
      selectedProtocolCode: submission.selectedProtocolCode,
      createdAt: submission.createdAt,
    };
  }

  @Get('pending')
  @UseGuards(InternalApiKeyGuard, DistributedRateLimitGuard)
  @RateLimit({ scope: 'triage-pending', limit: 30, windowMs: 60_000 })
  listPending() {
    return this.service.listAwaitingProtocol();
  }

  @Patch('orders/:orderId/protocol')
  @UseGuards(InternalApiKeyGuard, DistributedRateLimitGuard)
  @RateLimit({ scope: 'triage-assign', limit: 10, windowMs: 60_000 })
  assignProtocol(
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() body: AssignEssentialProtocolDto,
  ) {
    return this.service.assignPublishedProtocol(orderId, body.protocolCode);
  }
}
