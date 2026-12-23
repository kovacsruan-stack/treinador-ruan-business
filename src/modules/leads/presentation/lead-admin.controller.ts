import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Optional,
  UseGuards,
} from '@nestjs/common';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { Prisma } from '@prisma/client';
import { LeadFollowUpService } from '../application/lead-follow-up.service';
import { PostTrialFollowUpService } from '../application/post-trial-follow-up.service';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { calculateLeadScore, LeadQueue } from '../domain/lead-scoring.policy';

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
] as const;

type LeadStatus = (typeof LEAD_STATUSES)[number];

interface UpdateLeadStatusBody {
  status?: string;
}

interface PostTrialFollowUpBody {
  trialStartedAt?: string;
  dryRun?: boolean;
}

@UseGuards(InternalApiKeyGuard)
@Controller('internal/leads')
export class LeadAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly followUps: LeadFollowUpService,
@Optional()     private readonly postTrialFollowUps?: PostTrialFollowUpService,
  ) {}

  @Get()
  async list(
    @Query('status') status?: string,
    @Query('queue') queue?: string,
  ) {
    const where: Prisma.LeadWhereInput = {};
    if (status !== undefined) {
      if (!LEAD_STATUSES.includes(status as LeadStatus)) {
        throw new BadRequestException('Status de lead inválido.');
      }
      where.status = status;
    }
    if (queue !== undefined && !['HOT', 'WARM', 'COLD'].includes(queue)) {
      throw new BadRequestException('Fila de distribuição inválida.');
    }

    const leads = await this.prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      include: {
        followUps: {
          where: { status: 'PENDING' },
          orderBy: { scheduledAt: 'asc' },
          take: 1,
        },
      },
    });

    const scored = leads.map((lead) => {
      const score = calculateLeadScore(lead);
      return { ...lead, score: score.score, queue: score.queue };
    });

    return queue
      ? scored.filter((lead) => lead.queue === (queue as LeadQueue))
      : scored;
  }

  @Get('follow-ups')
  listFollowUps() {
    return this.followUps.listPending();
  }

  /**
   * Homologação pós-trial: dryRun=true (padrão) só prevê a próxima etapa.
   * dryRun=false cria uma tarefa interna idempotente; não envia mensagem.
   */
  @Post(':id/post-trial-follow-up')
  postTrialFollowUp(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PostTrialFollowUpBody,
  ) {
    const trialStartedAt = body?.trialStartedAt
      ? new Date(body.trialStartedAt)
      : new Date(Number.NaN);
    if (Number.isNaN(trialStartedAt.getTime())) {
      throw new BadRequestException('trialStartedAt inválido.');
    }
    if (body.dryRun !== undefined && typeof body.dryRun !== 'boolean') {
      throw new BadRequestException('dryRun deve ser booleano.');
    }
    return this.postTrialFollowUps!.previewOrSchedule({
      leadId: id,
      trialStartedAt,
      dryRun: body.dryRun ?? true,
    });
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateLeadStatusBody,
  ) {
    if (!body.status || !LEAD_STATUSES.includes(body.status as LeadStatus)) {
      throw new BadRequestException('Status de lead inválido.');
    }
    const lead = await this.prisma.lead.update({
      where: { id },
      data: { status: body.status },
    });
    if (body.status === 'CONVERTED' || body.status === 'LOST') {
      await this.followUps.cancelPending(id);
    }
    return lead;
  }

  @Patch('follow-ups/:id/complete')
  completeFollowUp(@Param('id', ParseUUIDPipe) id: string) {
    return this.followUps.complete(id);
  }
}
