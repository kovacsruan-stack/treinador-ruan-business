import { Injectable } from '@nestjs/common';
import {
  Prisma,
  OrderStatus,
  EssentialTriageStatus as PrismaEssentialTriageStatus,
  ProtocolAccessSource,
  ProtocolAccessStatus,
  ProtocolReviewStatus,
  ProtocolVersionStatus,
} from '@prisma/client';
import {
  BusinessRuleError,
  ResourceConflictError,
  ResourceNotFoundError,
} from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { EssentialTriageAnswers } from '../domain/essential-triage.policy';
import { matchEssentialProtocol } from '../domain/essential-protocol-matcher';
import { getProtocolClassification } from '../../catalog/domain/protocol-classification';
import { getProtocolSessionMuscleMap } from '../../catalog/domain/protocol-session-muscle-map';
import {
  EssentialTriageRepository,
  EssentialTriageStatus,
  EssentialTriageSubmissionRecord,
  PendingEssentialTriageRecord,
} from '../application/essential-triage.repository';

@Injectable()
export class PrismaEssentialTriageRepository
  implements EssentialTriageRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async submitForPaidOrder(
    orderId: string,
    answers: EssentialTriageAnswers,
  ): Promise<EssentialTriageSubmissionRecord> {
    const normalizedAnswers = {
      objective: answers.objective,
      trainingLocation: answers.trainingLocation,
      experience: answers.experience,
      trainingDays: answers.trainingDays,
      ...(answers.preferredSplit
        ? { preferredSplit: answers.preferredSplit }
        : {}),
    };

    try {
      const submission = await this.prisma.$transaction(
        async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            include: {
              items: { select: { productId: true, productCodeSnapshot: true } },
            },
          });
          if (!order) throw new ResourceNotFoundError('Pedido');
          if (order.status !== OrderStatus.PAID) {
            throw new BusinessRuleError(
              'A triagem exige um pedido com pagamento confirmado.',
            );
          }
          const essentialItem = order.items.find(
            (item) => item.productCodeSnapshot === 'TREINO-ESSENCIAL',
          );
          if (!essentialItem) {
            throw new BusinessRuleError(
              'O pedido não contém o produto Treino Essencial.',
            );
          }

          const existing = await tx.essentialTriageSubmission.findUnique({
            where: { orderId },
            include: { selectedProtocol: { select: { code: true } } },
          });
          if (existing) {
            if (
              JSON.stringify(existing.answers) !==
              JSON.stringify(normalizedAnswers)
            ) {
              throw new ResourceConflictError(
                'Este pedido já possui uma triagem com respostas diferentes.',
              );
            }
            if (existing.status === PrismaEssentialTriageStatus.MATCHED) {
              await this.activateJourneyIfEntitled(
                tx,
                orderId,
                existing.customerId,
                essentialItem.productId,
                existing.id,
              );
              return existing;
            }
            return this.tryAutoAssign(
              tx,
              existing,
              essentialItem.productId,
              existing.answers as unknown as EssentialTriageAnswers,
              false,
            );
          }

          const created = await tx.essentialTriageSubmission.create({
            data: {
              orderId,
              customerId: order.customerId,
              answers: normalizedAnswers,
              status: EssentialTriageStatus.AWAITING_PROTOCOL,
              selectedProtocolId: null,
            },
            include: { selectedProtocol: { select: { code: true } } },
          });

          await tx.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'essential-triage',
              action: 'ESSENTIAL_TRIAGE_SUBMITTED',
              entityType: 'EssentialTriageSubmission',
              entityId: created.id,
              metadata: {
                orderId,
                customerId: order.customerId,
                status: created.status,
                ...normalizedAnswers,
                selectedProtocolCode: null,
                protocolVersionId: null,
                accessGranted: false,
              },
            },
          });
          return this.tryAutoAssign(
            tx,
            created,
            essentialItem.productId,
            answers,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.mapSubmission(submission);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        const concurrent =
          await this.prisma.essentialTriageSubmission.findUnique({
            where: { orderId },
            include: { selectedProtocol: { select: { code: true } } },
          });
        if (
          concurrent &&
          JSON.stringify(concurrent.answers) ===
            JSON.stringify(normalizedAnswers)
        ) {
          return this.mapSubmission(concurrent);
        }
        if (concurrent) {
          throw new ResourceConflictError(
            'Este pedido já possui uma triagem com respostas diferentes.',
          );
        }
      }
      throw error;
    }
  }

  async listAwaitingProtocol(): Promise<PendingEssentialTriageRecord[]> {
    const submissions = await this.prisma.essentialTriageSubmission.findMany({
      where: { status: EssentialTriageStatus.AWAITING_PROTOCOL },
      select: {
        id: true,
        orderId: true,
        customerId: true,
        answers: true,
        createdAt: true,
        customer: { select: { name: true, phoneE164: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return submissions.map((submission) => ({
      id: submission.id,
      orderId: submission.orderId,
      customerId: submission.customerId,
      customerName: submission.customer.name,
      customerPhoneE164: submission.customer.phoneE164,
      answers: submission.answers as unknown as EssentialTriageAnswers,
      createdAt: submission.createdAt,
    }));
  }

  async assignPublishedProtocol(
    orderId: string,
    protocolCode: string,
  ): Promise<EssentialTriageSubmissionRecord> {
    return this.prisma
      .$transaction(
        async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            include: {
              items: { select: { productId: true, productCodeSnapshot: true } },
            },
          });
          if (!order) throw new ResourceNotFoundError('Pedido');
          if (order.status !== OrderStatus.PAID) {
            throw new BusinessRuleError(
              'A atribuição exige um pedido com pagamento confirmado.',
            );
          }
          const essentialItem = order.items.find(
            (item) => item.productCodeSnapshot === 'TREINO-ESSENCIAL',
          );
          if (!essentialItem) {
            throw new BusinessRuleError(
              'O pedido não contém o produto Treino Essencial.',
            );
          }

          const submission = await tx.essentialTriageSubmission.findUnique({
            where: { orderId },
            include: { selectedProtocol: { select: { code: true } } },
          });
          if (!submission) {
            throw new ResourceNotFoundError('Triagem do pedido');
          }
          if (submission.status === PrismaEssentialTriageStatus.MATCHED) {
            if (submission.selectedProtocol?.code === protocolCode) {
              await this.activateJourneyIfEntitled(
                tx,
                orderId,
                submission.customerId,
                essentialItem.productId,
                submission.id,
              );
              return submission;
            }
            throw new ResourceConflictError(
              'A triagem já possui outro protocolo atribuído.',
            );
          }

          const assigned = await this.tryAutoAssign(
            tx,
            submission,
            essentialItem.productId,
            submission.answers as unknown as EssentialTriageAnswers,
          );
          if (
            assigned.status !== PrismaEssentialTriageStatus.MATCHED ||
            assigned.selectedProtocol?.code !== protocolCode
          ) {
            throw new BusinessRuleError(
              'O protocolo solicitado não é a única correspondência elegível para esta triagem.',
            );
          }
          return assigned;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      .then((submission) => this.mapSubmission(submission));
  }

  private async tryAutoAssign(
    tx: Prisma.TransactionClient,
    submission: {
      id: string;
      orderId: string;
      customerId: string;
      status: string;
      createdAt: Date;
      selectedProtocol: { code: string } | null;
    },
    productId: string,
    answers: EssentialTriageAnswers,
    recordPendingAudit = true,
  ) {
    const accessRows = await tx.productProtocolAccess.findMany({
      where: { productId },
      include: {
        series: {
          include: {
            versions: {
              where: {
                status: ProtocolVersionStatus.PUBLISHED,
                reviewStatus: ProtocolReviewStatus.APPROVED,
                isCurrent: true,
              },
              include: {
                legacyProtocol: {
                  select: {
                    id: true,
                    code: true,
                    status: true,
                    reviewStatus: true,
                    objective: true,
                    trainingLocation: true,
                    trainingSplit: true,
                    trainingMethod: true,
                    prescriptionProfile: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const candidates = accessRows.map(({ series }) => {
      const legacyProtocol =
        series.versions.find((version) => version.legacyProtocol)
          ?.legacyProtocol ?? null;
      const classification = legacyProtocol
        ? getProtocolClassification(legacyProtocol.code)
        : null;
      const sessionMap = legacyProtocol
        ? getProtocolSessionMuscleMap(legacyProtocol.code)
        : null;

      return {
        seriesId: series.id,
        objective: series.objective,
        trainingLocation: series.trainingLocation,
        trainingSplit: series.trainingSplit,
        trainingMethod: series.trainingMethod,
        prescriptionProfile: series.prescriptionProfile,
        legacyProtocol,
        versions: series.versions.map((version) => ({
          id: version.id,
          status: version.status,
          reviewStatus: version.reviewStatus,
          isCurrent: version.isCurrent,
          mfitAccessUrl: version.mfitAccessUrl,
        })),
        sessionMapApproved: Boolean(
          classification &&
            sessionMap &&
            sessionMap.trainingSplit === classification.trainingSplit &&
            sessionMap.sessions.length === classification.sessionCount &&
            sessionMap.sessions.every((session) => !session.reviewRequired),
        ),
      };
    });

    const match = matchEssentialProtocol(answers, candidates);
    if (match.status !== 'MATCHED') {
      if (recordPendingAudit) {
        await tx.auditLog.create({
          data: {
            actorType: 'SYSTEM',
            actorId: 'essential-protocol-auto-matcher',
            action: 'ESSENTIAL_PROTOCOL_AUTO_MATCH_PENDING',
            entityType: 'EssentialTriageSubmission',
            entityId: submission.id,
            metadata: {
              orderId: submission.orderId,
              customerId: submission.customerId,
              productId,
              reason: match.reason,
              accessGranted: false,
            },
          },
        });
      }
      return submission;
    }

    await tx.customerProtocolAccess.upsert({
      where: {
        customerId_protocolVersionId: {
          customerId: submission.customerId,
          protocolVersionId: match.protocolVersionId,
        },
      },
      create: {
        customerId: submission.customerId,
        seriesId: match.candidate.seriesId,
        protocolVersionId: match.protocolVersionId,
        productId,
        status: ProtocolAccessStatus.ACTIVE,
        source: ProtocolAccessSource.ESSENTIAL_PURCHASE,
        autoUpdate: false,
      },
      update: {
        status: ProtocolAccessStatus.ACTIVE,
        productId,
        source: ProtocolAccessSource.ESSENTIAL_PURCHASE,
        autoUpdate: false,
        supersededAt: null,
      },
    });

    const updated = await tx.essentialTriageSubmission.update({
      where: { id: submission.id },
      data: {
        status: EssentialTriageStatus.MATCHED,
        selectedProtocolId: match.protocolId,
      },
      include: { selectedProtocol: { select: { code: true } } },
    });

    await this.activateJourney(tx, submission.orderId, submission.id);

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'essential-protocol-auto-matcher',
        action: 'ESSENTIAL_PROTOCOL_AUTO_ASSIGNED',
        entityType: 'EssentialTriageSubmission',
        entityId: submission.id,
        metadata: {
          orderId: submission.orderId,
          customerId: submission.customerId,
          protocolCode: match.protocolCode,
          protocolVersionId: match.protocolVersionId,
          productId,
          weeklySessionLimit: match.weeklySessionLimit,
          recoveryInstruction: match.recoveryInstruction ?? null,
          accessGranted: true,
        },
      },
    });

    return updated;
  }
  private async activateJourneyIfEntitled(
    tx: Prisma.TransactionClient,
    orderId: string,
    customerId: string,
    productId: string,
    triageSubmissionId: string,
  ): Promise<void> {
    const entitlement = await tx.customerProtocolAccess.findFirst({
      where: {
        customerId,
        productId,
        status: ProtocolAccessStatus.ACTIVE,
        source: ProtocolAccessSource.ESSENTIAL_PURCHASE,
      },
      select: { id: true },
    });

    if (!entitlement) return;
    await this.activateJourney(tx, orderId, triageSubmissionId);
  }

  private async activateJourney(
    tx: Prisma.TransactionClient,
    orderId: string,
    triageSubmissionId: string,
  ): Promise<void> {
    const result = await tx.journey.updateMany({
      where: { orderId, status: 'PENDING' },
      data: { status: 'ACTIVE', startedAt: new Date() },
    });

    if (result.count === 0) return;

    await tx.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        actorId: 'essential-triage',
        action: 'ESSENTIAL_JOURNEY_ACTIVATED',
        entityType: 'JOURNEY',
        entityId: orderId,
        metadata: { orderId, triageSubmissionId },
      },
    });
  }

  private mapSubmission(row: {
    id: string;
    orderId: string;
    customerId: string;
    status: string;
    createdAt: Date;
    selectedProtocol: { code: string } | null;
  }): EssentialTriageSubmissionRecord {
    return {
      id: row.id,
      orderId: row.orderId,
      customerId: row.customerId,
      status: row.status as EssentialTriageStatus,
      selectedProtocolCode: row.selectedProtocol?.code ?? null,
      createdAt: row.createdAt,
    };
  }
}
