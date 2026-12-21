import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeadFollowUpStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

const TERMINAL_LEAD_STATUSES = new Set(['CONVERTED', 'LOST']);
const FOLLOW_UP_STATUSES = Object.values(LeadFollowUpStatus);

export interface ScheduleLeadFollowUpInput {
  scheduledAt: string;
  note?: string;
}

export interface UpdateLeadFollowUpInput {
  status?: 'COMPLETED' | 'CANCELED' | 'PENDING';
  scheduledAt?: string;
  note?: string;
}

@Injectable()
export class LeadFollowUpService {
  constructor(private readonly prisma: PrismaService) {}

  async list(status = 'PENDING') {
    if (!FOLLOW_UP_STATUSES.includes(status as LeadFollowUpStatus)) {
      throw new BadRequestException('Filtro de follow-up inválido.');
    }

    return await this.prisma.leadFollowUp.findMany({
      where: { status: status as LeadFollowUpStatus },
      orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
      take: 100,
      select: {
        id: true,
        leadId: true,
        sequence: true,
        channel: true,
        status: true,
        scheduledAt: true,
        completedAt: true,
        canceledAt: true,
        note: true,
        createdAt: true,
        lead: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneE164: true,
            status: true,
          },
        },
      },
    });
  }

  async schedule(leadId: string, input: ScheduleLeadFollowUpInput) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('Dados do follow-up inválidos.');
    }
    if (
      Object.keys(input).some((key) => !['scheduledAt', 'note'].includes(key))
    ) {
      throw new BadRequestException(
        'A solicitação contém campos não permitidos.',
      );
    }
    const scheduledAt = this.parseFutureDate(input.scheduledAt);
    const note = this.normalizeNote(input.note);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const lead = await tx.lead.findUnique({
            where: { id: leadId },
            select: { id: true, status: true, contactChannel: true },
          });
          if (!lead) throw new NotFoundException('Lead não encontrado.');
          if (TERMINAL_LEAD_STATUSES.has(lead.status)) {
            throw new ConflictException(
              'Leads convertidos ou encerrados não recebem novos follow-ups.',
            );
          }
          if (!lead.contactChannel) {
            throw new ConflictException(
              'O lead não escolheu um canal para receber o retorno.',
            );
          }

          const pending = await tx.leadFollowUp.findFirst({
            where: { leadId, status: LeadFollowUpStatus.PENDING },
            select: { id: true },
          });
          if (pending) {
            throw new ConflictException(
              'Este lead já possui um follow-up pendente.',
            );
          }

          const latest = await tx.leadFollowUp.aggregate({
            where: { leadId },
            _max: { sequence: true },
          });
          const sequence = (latest._max.sequence ?? 0) + 1;
          const followUp = await tx.leadFollowUp.create({
            data: {
              leadId,
              sequence,
              channel: lead.contactChannel,
              status: LeadFollowUpStatus.PENDING,
              scheduledAt,
              note,
              idempotencyKey:
                'lead:' + leadId + ':follow-up:' + String(sequence),
            },
          });

          await tx.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'lead-follow-up-service',
              action: 'LEAD_FOLLOW_UP_SCHEDULED',
              entityType: 'LeadFollowUp',
              entityId: followUp.id,
              metadata: { leadId, sequence, channel: lead.contactChannel },
            },
          });

          return followUp;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isConcurrencyConflict(error)) {
        throw new ConflictException(
          'O follow-up foi alterado em paralelo. Atualize a fila e tente novamente.',
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateLeadFollowUpInput) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('Dados da alteração inválidos.');
    }
    if (
      Object.keys(input).some(
        (key) => !['status', 'scheduledAt', 'note'].includes(key),
      )
    ) {
      throw new BadRequestException(
        'A solicitação contém campos não permitidos.',
      );
    }
    if (
      input.status !== undefined &&
      !['COMPLETED', 'CANCELED', 'PENDING'].includes(input.status)
    ) {
      throw new BadRequestException('Status de follow-up inválido.');
    }
    if (!input.status && !input.scheduledAt && input.note === undefined) {
      throw new BadRequestException('Informe uma alteração para o follow-up.');
    }
    if (input.status === 'PENDING' && !input.scheduledAt) {
      throw new BadRequestException(
        'Informe uma nova data para reagendar o follow-up.',
      );
    }

    const scheduledAt = input.scheduledAt
      ? this.parseFutureDate(input.scheduledAt)
      : undefined;
    const note = this.normalizeNote(input.note);

    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.leadFollowUp.findUnique({
          where: { id },
          select: {
            id: true,
            leadId: true,
            status: true,
            lead: { select: { status: true } },
          },
        });
        if (!current) {
          throw new NotFoundException('Follow-up não encontrado.');
        }
        if (current.status !== LeadFollowUpStatus.PENDING) {
          throw new ConflictException(
            'Somente follow-ups pendentes podem ser alterados.',
          );
        }

        const terminalLead = TERMINAL_LEAD_STATUSES.has(current.lead.status);
        const nextStatus: LeadFollowUpStatus = terminalLead
          ? LeadFollowUpStatus.CANCELED
          : (input.status ?? LeadFollowUpStatus.PENDING);
        const updated = await tx.leadFollowUp.update({
          where: { id },
          data: {
            status: nextStatus,
            ...(scheduledAt ? { scheduledAt } : {}),
            ...(input.note !== undefined ? { note } : {}),
            completedAt:
              nextStatus === LeadFollowUpStatus.COMPLETED ? new Date() : null,
            canceledAt:
              nextStatus === LeadFollowUpStatus.CANCELED ? new Date() : null,
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: 'SYSTEM',
            actorId: 'lead-follow-up-service',
            action:
              nextStatus === LeadFollowUpStatus.COMPLETED
                ? 'LEAD_FOLLOW_UP_COMPLETED'
                : nextStatus === LeadFollowUpStatus.CANCELED
                  ? 'LEAD_FOLLOW_UP_CANCELED'
                  : 'LEAD_FOLLOW_UP_RESCHEDULED',
            entityType: 'LeadFollowUp',
            entityId: id,
            metadata: {
              leadId: current.leadId,
              status: nextStatus,
              scheduledAt: scheduledAt?.toISOString(),
            },
          },
        });

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async scheduleCheckoutRecovery(
    tx: Prisma.TransactionClient,
    leadId: string,
    orderId: string,
  ): Promise<{ id: string; scheduled: boolean } | null> {
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      select: { id: true, status: true, contactChannel: true },
    });

    if (
      !lead ||
      !lead.contactChannel ||
      TERMINAL_LEAD_STATUSES.has(lead.status)
    ) {
      return null;
    }

    const idempotencyKey = 'checkout:' + orderId + ':lead-recovery';
    const existing = await tx.leadFollowUp.findFirst({
      where: { idempotencyKey },
      select: { id: true },
    });
    if (existing) return { id: existing.id, scheduled: false };

    // Preserve the one-pending-task-per-lead contract. An existing callback
    // request already gives the team a task to review this lead.
    const pending = await tx.leadFollowUp.findFirst({
      where: { leadId, status: LeadFollowUpStatus.PENDING },
      select: { id: true },
    });
    if (pending) return { id: pending.id, scheduled: false };

    const latest = await tx.leadFollowUp.aggregate({
      where: { leadId },
      _max: { sequence: true },
    });
    const sequence = (latest._max.sequence ?? 0) + 1;
    const followUp = await tx.leadFollowUp.create({
      data: {
        leadId,
        sequence,
        channel: lead.contactChannel,
        status: LeadFollowUpStatus.PENDING,
        scheduledAt: new Date(Date.now() + 30 * 60 * 1000),
        note:
          'Checkout não concluído. Pedido ' +
          orderId +
          '. Revisão humana; nenhum envio automático foi realizado.',
        idempotencyKey,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'checkout-recovery',
        action: 'CHECKOUT_RECOVERY_TASK_SCHEDULED',
        entityType: 'LeadFollowUp',
        entityId: followUp.id,
        metadata: { leadId, orderId, channel: lead.contactChannel },
      },
    });

    return { id: followUp.id, scheduled: true };
  }

  async cancelPendingForLead(
    tx: Prisma.TransactionClient,
    leadId: string,
  ): Promise<number> {
    const result = await tx.leadFollowUp.updateMany({
      where: { leadId, status: LeadFollowUpStatus.PENDING },
      data: {
        status: LeadFollowUpStatus.CANCELED,
        canceledAt: new Date(),
      },
    });
    return result.count;
  }

  private parseFutureDate(value: string): Date {
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException('Informe uma data válida para o retorno.');
    }
    const normalized = value.trim();
    const isIso8601WithTimezone =
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.test(
        normalized,
      );
    const parsed = new Date(normalized);
    if (
      !isIso8601WithTimezone ||
      Number.isNaN(parsed.getTime()) ||
      parsed.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'A data do follow-up deve estar no futuro.',
      );
    }
    return parsed;
  }

  private normalizeNote(value?: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || value.trim().length > 500) {
      throw new BadRequestException(
        'A observação deve conter no máximo 500 caracteres.',
      );
    }
    return value.trim() || undefined;
  }

  private isConcurrencyConflict(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    );
  }
}
