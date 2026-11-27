import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CatalogService } from '../application/catalog.service';
import { UseGuards } from '@nestjs/common';
import { CatalogAdminGuard } from './catalog-admin.guard';
import { CreateProtocolDto, UpdateProtocolDto } from './dto/protocol.dto';
import {
  CreateMfitChallengeDto,
  UpdateMfitChallengeDto,
} from './dto/mfit-challenge.dto';

@Controller('protocols')
@UseGuards(CatalogAdminGuard)
export class ProtocolController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post()
  create(@Body() body: CreateProtocolDto) {
    return this.catalogService.createProtocol(body);
  }

  @Get()
  list() {
    return this.catalogService.listProtocols();
  }

  @Get(':id')
  getById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalogService.getProtocol(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProtocolDto,
  ) {
    return this.catalogService.updateProtocol(id, body);
  }

  @Post(':protocolId/challenges')
  createChallenge(
    @Param('protocolId', new ParseUUIDPipe()) protocolId: string,
    @Body() body: CreateMfitChallengeDto,
  ) {
    return this.catalogService.createChallenge(protocolId, {
      ...body,
      startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
      endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
    });
  }

  @Get(':protocolId/challenges')
  listChallenges(@Param('protocolId', new ParseUUIDPipe()) protocolId: string) {
    return this.catalogService.listChallenges(protocolId);
  }

  @Patch(':protocolId/challenges/:challengeId')
  @HttpCode(HttpStatus.OK)
  updateChallenge(
    @Param('protocolId', new ParseUUIDPipe()) protocolId: string,
    @Param('challengeId', new ParseUUIDPipe()) challengeId: string,
    @Body() body: UpdateMfitChallengeDto,
  ) {
    return this.catalogService.updateChallenge(protocolId, challengeId, {
      ...body,
      startsAt:
        body.startsAt === undefined
          ? undefined
          : body.startsAt === null
            ? null
            : new Date(body.startsAt),
      endsAt:
        body.endsAt === undefined
          ? undefined
          : body.endsAt === null
            ? null
            : new Date(body.endsAt),
    });
  }
}
