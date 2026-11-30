import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { IsBoolean, IsIn, IsString, Length } from 'class-validator';
import { MetaLeadEventsService } from '../application/meta-lead-events.service';

class MetaConsentDto {
  @IsBoolean()
  consent!: boolean;

  @IsIn(['WHATSAPP_CHAT', 'WEBSITE', 'CRM'])
  source!: 'WHATSAPP_CHAT' | 'WEBSITE' | 'CRM';

  @IsString()
  @Length(1, 40)
  policyVersion!: string;
}

@Controller('marketing/meta')
export class MetaMarketingController {
  constructor(
    private readonly config: ConfigService,
    private readonly leadEvents: MetaLeadEventsService,
  ) {}

  @Get('config')
  getPublicConfig(): { pixelId: string | null } {
    const pixelId = this.config.get<string>('META_PIXEL_ID')?.trim() ?? null;
    return { pixelId: pixelId || null };
  }

  @Patch('customers/:customerId/consent')
  @UseGuards(InternalApiKeyGuard)
  async updateConsent(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
    @Body() body: MetaConsentDto,
  ): Promise<{ updated: true }> {
    if (typeof body?.consent !== 'boolean')
      throw new BadRequestException('consent must be boolean');
    await this.leadEvents.setCustomerConsent(
      customerId,
      body.consent,
      body.source,
      body.policyVersion,
    );
    return { updated: true };
  }

  @Post('customers/:customerId/qualified-lead')
  @UseGuards(InternalApiKeyGuard)
  async qualifyLead(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
  ): Promise<{ accepted: true }> {
    await this.leadEvents.markQualifiedLead(customerId);
    return { accepted: true };
  }
}
