import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Optional,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadFollowUpService } from '../application/lead-follow-up.service';
import { PostTrialFollowUpService } from '../application/post-trial-follow-up.service';
import { calculateLeadScore } from '../domain/lead-scoring.policy';

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
] as const;

const LEAD_QUEUES = ['HUMAN_REVIEW', 'READY', 'NURTURE'] as const;

type LeadStatus = (typeof LEAD_STATUSES)[number];
type LeadQueue = (typeof LEAD_QUEUES)[number];

interface UpdateLeadStatusBody {
  status?: unknown;
}

interface PostTrialFollowUpBody {
  trialStartedAt?: unknown;
  dryRun?: unknown;
}

@UseGuards(InternalApiKeyGuard)
@Controller('internal/leads')
export class LeadAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leadFollowUps: LeadFollowUpService,
    @Optional()
    private readonly postTrialFollowUps?: PostTrialFollowUpService,
  ) {}

  @Get()
  async list(
    @Query('status') status?: string,
    @Query('queue') queue?: string,
  ) {
    if (
      status !== undefined &&
      !LEAD_STATUSES.includes(status as LeadStatus)
    ) {
      throw new BadRequestException('Status de lead inválido.');
    }
    if (queue !== undefined && !LEAD_QUEUES.includes(queue as LeadQueue)) {
      throw new BadRequestException('Fila de distribuição inválida.');
    }

    const leads = await this.prisma.lead.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        goal: true,
        experienceLevel: true,
        weeklyAvailability: true,
        preferredContactTime: true,
        marketingConsentAt: true,
        source: true,
        campaign: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const queueOrder: Record<LeadQueue, number> = {
      HUMAN_REVIEW: 0,
      READY: 1,
      NURTURE: 2,
    };

    return leads
      .map((lead) => {
        const scoring = calculateLeadScore(lead);
        return {
          ...lead,
          score: scoring.score,
          queue: scoring.queue,
          scoreReasons: scoring.reasons,
        };
      })
      .filter((lead) => !queue || lead.queue === queue)
      .sort((a, b) => {
        const byQueue =
          queueOrder[a.queue as LeadQueue] - queueOrder[b.queue as LeadQueue];
        return byQueue !== 0
          ? byQueue
          : b.createdAt.getTime() - a.createdAt.getTime();
      });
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Corpo da requisição inválido.');
    }
    const allowedFields = new Set(['trialStartedAt', 'dryRun']);
    if (Object.keys(body).some((field) => !allowedFields.has(field))) {
      throw new BadRequestException('Campo não permitido.');
    }
    const trialStartedAt =
      typeof body.trialStartedAt === 'string'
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Corpo da requisição inválido.');
    }
    const fields = Object.keys(body);
    if (fields.length !== 1 || fields[0] !== 'status') {
      throw new BadRequestException('Informe somente o status.');
    }
    if (
      typeof body.status !== 'string' ||
      !LEAD_STATUSES.includes(body.status as LeadStatus)
    ) {
      throw new BadRequestException('Status de lead inválido.');
    }
    const status = body.status as LeadStatus;

    return this.prisma.$transaction(
      async (tx) => {
        const lead = await tx.lead.update({
          where: { id },
          data: { status },
          select: { id: true, status: true, updatedAt: true },
        });
        if (status === 'CONVERTED' || status === 'LOST') {
          await this.leadFollowUps.cancelPendingForLead(id, tx);
        }
        return lead;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
