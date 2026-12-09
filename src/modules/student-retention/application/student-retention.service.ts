import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  calculateCheckInDate,
  canTransitionCheckInStatus,
  classifyCheckInFeedback,
  DEFAULT_CHECKIN_CONFIGS,
  generateCheckInIdempotencyKey,
  type CheckInConfig,
  type CheckInFeedbackCategory,
  type CheckInStatus,
  type CheckInType,
  type FeedbackClassificationResult,
} from '../domain/student-checkin.policy';

export interface SchedulePostPurchaseInput {
  orderId: string;
  customerId: string;
  journeyId: string;
  paidAt: Date;
  timelineConfigs?: readonly CheckInConfig[];
}

export interface StudentCheckInView {
  id: string;
  customerId: string;
  orderId: string;
  journeyId: string;
  type: CheckInType;
  status: CheckInStatus;
  channel: string;
  scheduledFor: Date;
  attempts: number;
  lastAttemptAt: Date | null;
  sentAt: Date | null;
  respondedAt: Date | null;
  completedAt: Date | null;
  feedbackCategory: CheckInFeedbackCategory | null;
  feedbackSummary: string | null;
  internalNotes: string | null;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
  customer?: {
    id: string;
    name: string | null;
    phoneE164: string;
    email: string | null;
  } | null;
  order?: {
    id: string;
    total: number | string | Prisma.Decimal;
    currency: string;
    paidAt: Date | null;
  } | null;
  journey?: {
    id: string;
    status: string;
    startedAt: Date | null;
  } | null;
}

export interface ListCheckInsQuery {
  status?: CheckInStatus;
  type?: CheckInType;
  feedbackCategory?: CheckInFeedbackCategory;
  customerId?: string;
  orderId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
  offset?: number;
}

export interface UpdateCheckInInput {
  status?: CheckInStatus;
  scheduledFor?: string;
  internalNotes?: string;
  takeover?: boolean;
}

export interface RetentionMetricsView {
  totalCheckIns: number;
  byStatus: Record<CheckInStatus, number>;
  byType: Record<
    CheckInType,
    {
      scheduled: number;
      sent: number;
      responded: number;
      responseRatePercent: number;
    }
  >;
  byCategory: Record<CheckInFeedbackCategory, number>;
  attentionRequiredCount: number;
  retentionOpportunitiesCount: number;
  overallResponseRatePercent: number;
}

@Injectable()
export class StudentRetentionService {
  private readonly logger = new Logger(StudentRetentionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Schedules post-purchase check-ins (7, 15, 30 days) with strict idempotency.
   * Can be safely executed inside a Prisma transaction client during Stripe webhook checkout completion.
   * Uses exclusively durable transactions in PostgreSQL (no in-memory fallback).
   */
  async schedulePostPurchaseCheckIns(
    client: Prisma.TransactionClient | PrismaService,
    input: SchedulePostPurchaseInput,
  ): Promise<StudentCheckInView[]> {
    if (!input.orderId || !input.customerId || !input.journeyId) {
      throw new BadRequestException(
        'Parâmetros obrigatórios de agendamento ausentes.',
      );
    }
    if (
      !(input.paidAt instanceof Date) ||
      Number.isNaN(input.paidAt.getTime())
    ) {
      throw new BadRequestException('Data de pagamento inválida.');
    }

    const configs =
      input.timelineConfigs ??
      DEFAULT_CHECKIN_CONFIGS.filter((c) => c.enabledByDefault);

    const createdOrExisting: StudentCheckInView[] = [];

    for (const config of configs) {
      const idempotencyKey = generateCheckInIdempotencyKey(
        input.journeyId,
        config.type,
      );
      const scheduledFor = calculateCheckInDate(
        input.paidAt,
        config.offsetDays,
      );

      const checkIn = await client.studentCheckIn.upsert({
        where: { idempotencyKey },
        create: {
          id: randomUUID(),
          customerId: input.customerId,
          orderId: input.orderId,
          journeyId: input.journeyId,
          type: config.type,
          status: 'SCHEDULED',
          channel: 'WHATSAPP',
          scheduledFor,
          idempotencyKey,
        },
        update: {},
      });

      createdOrExisting.push(checkIn);
    }

    await client.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'student-retention-service',
        action: 'STUDENT_CHECKINS_SCHEDULED',
        entityType: 'JOURNEY',
        entityId: input.journeyId,
        metadata: {
          orderId: input.orderId,
          customerId: input.customerId,
          count: createdOrExisting.length,
          types: configs.map((c) => c.type),
        },
      },
    });

    return createdOrExisting;
  }

  /**
   * Cancels scheduled or pending check-ins when an order is canceled, refunded or charged back.
   * Strictly durable database operation.
   */
  async cancelCheckInsForOrder(
    client: Prisma.TransactionClient | PrismaService,
    orderId: string,
    reason: string,
  ): Promise<number> {
    const result = await client.studentCheckIn.updateMany({
      where: {
        orderId,
        status: { in: ['SCHEDULED', 'READY'] },
      },
      data: {
        status: 'CANCELED',
        internalNotes: `Cancelado automaticamente: ${reason}`,
      },
    });

    const canceledCount = Number(result?.count ?? 0);

    if (canceledCount > 0) {
      await client.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'student-retention-service',
          action: 'STUDENT_CHECKINS_CANCELED',
          entityType: 'ORDER',
          entityId: orderId,
          metadata: { reason, canceledCount },
        },
      });
    }

    return canceledCount;
  }

  /**
   * Lists check-ins with filters and pagination directly from PostgreSQL.
   */
  async listCheckIns(query: ListCheckInsQuery): Promise<{
    items: StudentCheckInView[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 50)));
    const offset = Math.max(0, Number(query.offset ?? 0));

    const where: Prisma.StudentCheckInWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.feedbackCategory) {
      where.feedbackCategory = query.feedbackCategory;
    }
    if (query.customerId) where.customerId = query.customerId;
    if (query.orderId) where.orderId = query.orderId;
    if (query.fromDate || query.toDate) {
      where.scheduledFor = {
        ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
        ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.studentCheckIn.findMany({
        where,
        orderBy: [{ scheduledFor: 'asc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
        include: {
          customer: {
            select: { id: true, name: true, phoneE164: true, email: true },
          },
          order: {
            select: { id: true, total: true, currency: true, paidAt: true },
          },
          journey: {
            select: { id: true, status: true, startedAt: true },
          },
        },
      }),
      this.prisma.studentCheckIn.count({ where }),
    ]);

    return {
      items,
      total,
      limit,
      offset,
    };
  }

  /**
   * Retrieves a single check-in by ID directly from PostgreSQL.
   */
  async getCheckInById(id: string): Promise<StudentCheckInView> {
    const cleanId = id.trim();

    const item = await this.prisma.studentCheckIn.findUnique({
      where: { id: cleanId },
      include: {
        customer: {
          select: { id: true, name: true, phoneE164: true, email: true },
        },
        order: {
          select: { id: true, total: true, currency: true, paidAt: true },
        },
        journey: {
          select: { id: true, status: true, startedAt: true },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Check-in de acompanhamento não encontrado.');
    }

    return item;
  }

  /**
   * Updates check-in status, rescheduling, internal notes, or triggers human takeover.
   * Persisted durably in PostgreSQL with audit log.
   */
  async updateCheckIn(
    id: string,
    input: UpdateCheckInInput,
    actor: { actorType: string; actorId?: string },
  ): Promise<StudentCheckInView> {
    const existing = await this.getCheckInById(id);

    if (
      input.status &&
      !canTransitionCheckInStatus(existing.status, input.status)
    ) {
      throw new BadRequestException(
        `Transição de estado inválida: de ${existing.status} para ${input.status}.`,
      );
    }

    let newScheduledFor = existing.scheduledFor;
    if (input.scheduledFor) {
      const parsed = new Date(input.scheduledFor);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('Data de reagendamento inválida.');
      }
      newScheduledFor = parsed;
    }

    const nextStatus = input.status ?? existing.status;
    const completedAt =
      nextStatus === 'COMPLETED' ? new Date() : existing.completedAt;

    // If human takeover is requested, pause bot and set conversation to HUMAN_PENDING
    if (input.takeover && existing.customerId) {
      await this.prisma.whatsAppConversation.updateMany({
        where: { customerId: existing.customerId },
        data: {
          status: 'HUMAN_PENDING',
          automationEnabled: false,
          humanAssignedTo: actor.actorId ?? 'admin',
        },
      });
    }

    const updated = await this.prisma.studentCheckIn.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        scheduledFor: newScheduledFor,
        completedAt,
        internalNotes: input.internalNotes ?? existing.internalNotes,
      },
      include: {
        customer: {
          select: { id: true, name: true, phoneE164: true, email: true },
        },
        order: {
          select: { id: true, total: true, currency: true, paidAt: true },
        },
        journey: {
          select: { id: true, status: true, startedAt: true },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorType: actor.actorType,
        actorId: actor.actorId ?? 'system',
        action: 'STUDENT_CHECKIN_UPDATED',
        entityType: 'STUDENT_CHECKIN',
        entityId: existing.id,
        metadata: {
          previousStatus: existing.status,
          newStatus: nextStatus,
          takeover: Boolean(input.takeover),
        },
      },
    });

    return updated;
  }

  /**
   * Associates feedback only when exactly one sent check-in is awaiting a response.
   * Ambiguous messages remain in the normal conversation flow without mutation.
   */
  async processStudentInboundFeedback(input: {
    customerId: string;
    messageBody: string;
    occurredAt?: Date;
  }): Promise<{
    processed: boolean;
    checkInId: string | null;
    classification: FeedbackClassificationResult;
  }> {
    const classification = classifyCheckInFeedback(input.messageBody);
    const candidates = await this.prisma.studentCheckIn.findMany({
      where: {
        customerId: input.customerId,
        status: 'SENT',
        respondedAt: null,
      },
      orderBy: { sentAt: 'asc' },
      take: 2,
    });

    if (candidates.length !== 1) {
      return {
        processed: false,
        checkInId: null,
        classification,
      };
    }

    const candidate = candidates[0];
    if (!candidate) {
      return {
        processed: false,
        checkInId: null,
        classification,
      };
    }

    const respondedAt = input.occurredAt ?? new Date();
    const responseUpdate = await this.prisma.studentCheckIn.updateMany({
      where: {
        id: candidate.id,
        status: 'SENT',
        respondedAt: null,
      },
      data: {
        status: 'RESPONDED',
        respondedAt,
        feedbackCategory: classification.category,
        feedbackSummary: classification.summary,
      },
    });

    // A concurrent inbound handler may have consumed the same check-in first.
    if (responseUpdate.count !== 1) {
      return {
        processed: false,
        checkInId: null,
        classification,
      };
    }

    if (classification.requiresHumanReview) {
      await this.prisma.whatsAppConversation.updateMany({
        where: { customerId: input.customerId },
        data: {
          status: 'HUMAN_PENDING',
          automationEnabled: false,
        },
      });

      await this.prisma.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          actorId: 'student-retention-classifier',
          action: 'CHECKIN_HUMAN_ATTENTION_TRIGGERED',
          entityType: 'STUDENT_CHECKIN',
          entityId: candidate.id,
          metadata: {
            category: classification.category,
            urgency: classification.urgency,
            summary: classification.summary,
          },
        },
      });
    }

    return {
      processed: true,
      checkInId: candidate.id,
      classification,
    };
  }

  /**
   * Aggregates real operational retention and satisfaction metrics directly from PostgreSQL.
   */
  async getRetentionMetrics(): Promise<RetentionMetricsView> {
    const all = await this.prisma.studentCheckIn.findMany({
      select: {
        status: true,
        type: true,
        feedbackCategory: true,
        respondedAt: true,
      },
    });

    const byStatus: Record<CheckInStatus, number> = {
      SCHEDULED: 0,
      READY: 0,
      SENT: 0,
      RESPONDED: 0,
      COMPLETED: 0,
      CANCELED: 0,
      SKIPPED: 0,
      FAILED: 0,
    };

    const byType: Record<
      CheckInType,
      {
        scheduled: number;
        sent: number;
        responded: number;
        responseRatePercent: number;
      }
    > = {
      DAY_7_ONBOARDING: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
      DAY_15_SATISFACTION: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
      DAY_30_RETENTION: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
      DAY_45_PROGRESS: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
      DAY_60_PROGRESS: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
      DAY_90_RENEWAL: {
        scheduled: 0,
        sent: 0,
        responded: 0,
        responseRatePercent: 0,
      },
    };

    const byCategory: Record<CheckInFeedbackCategory, number> = {
      SATISFIED: 0,
      NEEDS_SUPPORT: 0,
      ACCESS_ISSUE: 0,
      TRAINING_QUESTION: 0,
      LOW_ENGAGEMENT: 0,
      DISSATISFIED: 0,
      REFUND_REQUEST: 0,
      CANCEL_REQUEST: 0,
      HUMAN_REQUEST: 0,
      UNKNOWN: 0,
    };

    let totalSent = 0;
    let totalResponded = 0;
    let attentionRequiredCount = 0;
    let retentionOpportunitiesCount = 0;

    for (const item of all) {
      const { status, type, feedbackCategory } = item;

      if (byStatus[status] !== undefined) {
        byStatus[status] += 1;
      }

      if (byType[type]) {
        if (status === 'SCHEDULED' || status === 'READY') {
          byType[type].scheduled += 1;
        } else if (
          status === 'SENT' ||
          status === 'RESPONDED' ||
          status === 'COMPLETED'
        ) {
          byType[type].sent += 1;
          totalSent += 1;
          if (status === 'RESPONDED' || item.respondedAt) {
            byType[type].responded += 1;
            totalResponded += 1;
          }
        }
      }

      if (feedbackCategory && byCategory[feedbackCategory] !== undefined) {
        byCategory[feedbackCategory] += 1;

        if (
          feedbackCategory === 'REFUND_REQUEST' ||
          feedbackCategory === 'CANCEL_REQUEST' ||
          feedbackCategory === 'ACCESS_ISSUE' ||
          feedbackCategory === 'DISSATISFIED' ||
          feedbackCategory === 'HUMAN_REQUEST'
        ) {
          attentionRequiredCount += 1;
        }

        if (
          feedbackCategory === 'NEEDS_SUPPORT' ||
          feedbackCategory === 'TRAINING_QUESTION' ||
          feedbackCategory === 'LOW_ENGAGEMENT'
        ) {
          retentionOpportunitiesCount += 1;
        }
      }
    }

    // Calculate response rates per type
    for (const type of Object.keys(byType) as CheckInType[]) {
      const stats = byType[type];
      stats.responseRatePercent =
        stats.sent > 0
          ? Number(((stats.responded / stats.sent) * 100).toFixed(1))
          : 0;
    }

    const overallResponseRatePercent =
      totalSent > 0
        ? Number(((totalResponded / totalSent) * 100).toFixed(1))
        : 0;

    return {
      totalCheckIns: all.length,
      byStatus,
      byType,
      byCategory,
      attentionRequiredCount,
      retentionOpportunitiesCount,
      overallResponseRatePercent,
    };
  }
}
