import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  buildPostTrialCadence,
  evaluatePostTrialEligibility,
  postTrialIdempotencyKey,
} from '../domain/post-trial-cadence';

/**
 * Homologação da cadência pós-trial MFIT.
 * Cria apenas tarefa interna (LeadFollowUp); nunca envia mensagem nem usa WhatsAppOutbox.
 * dryRun é o padrão para validar a próxima etapa sem persistir nada.
 */
@Injectable()
export class PostTrialFollowUpService {
  constructor(private readonly prisma: PrismaService) {}

  async previewOrSchedule(input: {
    leadId: string;
    trialStartedAt: Date;
    dryRun?: boolean;
    now?: Date;
  }) {
    const dryRun = input.dryRun ?? true;
    const now = input.now ?? new Date();
    const lead = await this.prisma.lead.findUnique({
      where: { id: input.leadId },
      select: {
        id: true,
        status: true,
        marketingConsentAt: true,
        contactChannel: true,
      },
    });
    if (!lead) throw new NotFoundException('Lead não encontrado');

    const latestMarketingConsent =
      await this.prisma.leadConsentEvent.findFirst({
        where: { leadId: lead.id, purpose: 'MARKETING_COMMUNICATION' },
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        select: { action: true },
      });
    const eligibility = evaluatePostTrialEligibility({
      status: lead.status,
      marketingConsentAt: lead.marketingConsentAt,
      marketingRevoked: latestMarketingConsent?.action === 'REVOKED',
    });
    const cadence = buildPostTrialCadence(input.trialStartedAt).map(
      (step) => ({
        ...step,
        idempotencyKey: postTrialIdempotencyKey(
          lead.id,
          input.trialStartedAt,
          step.code,
        ),
      }),
    );
    const publicCadence = cadence.map((step) => ({
      code: step.code,
      scheduledAt: step.scheduledAt.toISOString(),
      idempotencyKey: step.idempotencyKey,
    }));

    if (!eligibility.eligible) {
      return {
        dryRun,
        eligible: false,
        reason: eligibility.reason,
        cadence: publicCadence,
        nextStep: null,
        created: false,
        followUp: null,
      };
    }

    const existing = await this.prisma.leadFollowUp.findMany({
      where: {
        idempotencyKey: { in: cadence.map((step) => step.idempotencyKey) },
      },
      select: {
        id: true,
        idempotencyKey: true,
        status: true,
        scheduledAt: true,
      },
    });
    const existingKeys = new Set(existing.map((item) => item.idempotencyKey));
    const nextStep = cadence.find(
      (step) =>
        !existingKeys.has(step.idempotencyKey) &&
        step.scheduledAt.getTime() >= now.getTime(),
    );
    if (!nextStep) {
      return {
        dryRun,
        eligible: true,
        reason: 'CADENCE_COMPLETED_OR_EXPIRED',
        cadence: publicCadence,
        nextStep: null,
        created: false,
        followUp: null,
      };
    }

    const pending = await this.prisma.leadFollowUp.findFirst({
      where: { leadId: lead.id, status: 'PENDING' },
      select: { id: true, idempotencyKey: true, scheduledAt: true },
    });
    const nextPublicStep = {
      code: nextStep.code,
      scheduledAt: nextStep.scheduledAt.toISOString(),
      idempotencyKey: nextStep.idempotencyKey,
      note: nextStep.note,
    };
    if (pending) {
      return {
        dryRun,
        eligible: true,
        reason: 'PENDING_FOLLOW_UP_EXISTS',
        cadence: publicCadence,
        nextStep: nextPublicStep,
        created: false,
        followUp: pending,
      };
    }
    if (dryRun) {
      return {
        dryRun,
        eligible: true,
        reason: null,
        cadence: publicCadence,
        nextStep: nextPublicStep,
        created: false,
        followUp: null,
      };
    }

    const followUp = await this.prisma.$transaction(async (tx) => {
      const alreadyCreated = await tx.leadFollowUp.findUnique({
        where: { idempotencyKey: nextStep.idempotencyKey },
      });
      if (alreadyCreated) return alreadyCreated;
      const last = await tx.leadFollowUp.findFirst({
        where: { leadId: lead.id },
        orderBy: { sequence: 'desc' },
        select: { sequence: true },
      });
      return tx.leadFollowUp.create({
        data: {
          leadId: lead.id,
          sequence: (last?.sequence ?? 0) + 1,
          channel: lead.contactChannel,
          scheduledAt: nextStep.scheduledAt,
          status: 'PENDING',
          note: `[${nextStep.code}] ${nextStep.note}`,
          idempotencyKey: nextStep.idempotencyKey,
        },
      });
    });
    return {
      dryRun,
      eligible: true,
      reason: null,
      cadence: publicCadence,
      nextStep: nextPublicStep,
      created: true,
      followUp,
    };
  }
}
