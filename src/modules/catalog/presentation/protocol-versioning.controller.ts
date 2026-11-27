import {
  Body,
  Controller,
  Get,
  UseGuards,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  IsUUID,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
} from 'class-validator';
import { ProtocolReviewStatus } from '@prisma/client';
import { ProtocolVersioningService } from '../application/protocol-versioning.service';
import { CatalogAdminGuard } from './catalog-admin.guard';

class CreateProtocolVersionDto {
  @IsString()
  @Length(3, 160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  mfitAccessUrl!: string;
}

class PreviewEssentialPublicationDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  versionIds!: string[];
}
class ReviewProtocolVersionDto {
  @IsEnum(ProtocolReviewStatus)
  reviewStatus!: ProtocolReviewStatus;
}

@Controller('admin/catalog')
@UseGuards(CatalogAdminGuard)
export class ProtocolVersioningController {
  constructor(private readonly service: ProtocolVersioningService) {}

  @Get('protocol-series')
  listSeries() {
    return this.service.listSeries();
  }

  @Post('protocol-series/:seriesId/versions')
  createVersion(
    @Param('seriesId', new ParseUUIDPipe()) seriesId: string,
    @Body() body: CreateProtocolVersionDto,
  ) {
    return this.service.createVersion(seriesId, body);
  }

  @Patch('protocol-versions/:versionId/review')
  reviewVersion(
    @Param('versionId', new ParseUUIDPipe()) versionId: string,
    @Body() body: ReviewProtocolVersionDto,
  ) {
    return this.service.reviewVersion(versionId, body.reviewStatus);
  }

  @Post('protocol-versions/publication-preview')
  previewEssentialPublication(@Body() body: PreviewEssentialPublicationDto) {
    return this.service.previewEssentialPublication(body.versionIds);
  }
  @Post('protocol-versions/:versionId/publish')
  publishVersion(@Param('versionId', new ParseUUIDPipe()) versionId: string) {
    return this.service.publishVersion(versionId);
  }

  @Post('customers/:customerId/club-tracks/:trackKey/start')
  startClubTrack(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
    @Param('trackKey') trackKey: string,
  ) {
    return this.service.startClubTrack(customerId, trackKey);
  }

  @Post('club-access/:accessId/complete')
  completeClubStage(@Param('accessId', new ParseUUIDPipe()) accessId: string) {
    return this.service.completeClubStage(accessId);
  }

  @Post('customers/:customerId/premium-access/:versionId')
  assignPremiumProtocol(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
    @Param('versionId', new ParseUUIDPipe()) versionId: string,
  ) {
    return this.service.assignPremiumProtocol(customerId, versionId);
  }

  @Get('customers/:customerId/protocol-access')
  listCustomerAccess(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
  ) {
    return this.service.listCustomerAccess(customerId);
  }
}
