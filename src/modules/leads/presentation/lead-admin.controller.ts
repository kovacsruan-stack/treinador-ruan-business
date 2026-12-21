import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { Prisma } from '@prisma/client';
import { LeadFollowUpService } from '../application/lead-follow-up.service';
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

@Controller('internal/leads')
@UseGuards(InternalApiKeyGuard)
export class LeadAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leadFollowUps: LeadFollowUpService,
  ) {}

  @Get()
  async list(@Query('status') status?: string, @Query('queue') queue?: string) {
    if (status && !LEAD_STATUSES.includes(status as LeadStatus)) {
      throw new BadRequestException('Filtro de status inválido.');
    }
    const queues: LeadQueue[] = ['HUMAN_REVIEW', 'READY', 'NURTURE'];
    if (queue && !queues.includes(queue as LeadQueue))
      throw new BadRequestException('Fila de distribui??o inv?lida.');
    const leads = await this.prisma.lead.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        phoneE164: true,
        source: true,
        utmSource: true,
        campaign: true,
        medium: true,
        content: true,
        term: true,
        landingPath: true,
        marketingConsentAt: true,
        status: true,
        qualificationData: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    const scored = leads.map((lead) => ({
      ...lead,
      scoring: calculateLeadScore({
        status: lead.status,
        source: lead.source,
        qualificationData: lead.qualificationData,
      }),
    }));
    const filtered = queue
      ? scored.filter((lead) => lead.scoring.queue === queue)
      : scored;
    return filtered.sort(
      (left, right) =>
        right.scoring.score - left.scoring.score ||
        right.createdAt.getTime() - left.createdAt.getTime(),
    );
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { status?: string },
  ) {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== 'status') ||
      !LEAD_STATUSES.includes(body.status as LeadStatus)
    ) {
      throw new BadRequestException('Status de lead inválido.');
    }
    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.lead.findUnique({
          where: { id },
          select: { id: true, status: true },
        });
        if (!current) throw new BadRequestException('Lead não encontrado.');
        if (current.status === body.status) return current;

        const updated = await tx.lead.update({
          where: { id },
          data: { status: body.status },
          select: { id: true, status: true, updatedAt: true },
        });
        if (body.status === 'CONVERTED' || body.status === 'LOST') {
          await this.leadFollowUps.cancelPendingForLead(tx, id);
        }
        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
