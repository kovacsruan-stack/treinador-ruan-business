import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ProtocolAccessSource,
  ProtocolAccessStatus,
  ProtocolReviewStatus,
  ProtocolVersionStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { getProtocolClassification } from '../domain/protocol-classification';
import { hasCompleteProtocolSessionMapping } from '../domain/protocol-session-muscle-map';

export interface CreateProtocolVersionInput {
  name: string;
  description?: string | null;
  mfitAccessUrl: string;
}

@Injectable()
export class ProtocolVersioningService {
  constructor(private readonly prisma: PrismaService) {}

  async listSeries() {
    return this.prisma.protocolSeries.findMany({
      orderBy: [{ trackKey: 'asc' }, { sequence: 'asc' }],
      include: {
        versions: { orderBy: { version: 'desc' } },
        productAccess: {
          include: { product: { select: { code: true, name: true } } },
        },
      },
    });
  }

  async createVersion(seriesId: string, input: CreateProtocolVersionInput) {
    this.assertMfitUrl(input.mfitAccessUrl);
    const series = await this.prisma.protocolSeries.findUnique({
      where: { id: seriesId },
      select: { id: true },
    });
    if (!series)
      throw new NotFoundException('Série de protocolo não encontrada.');

    return this.prisma.$transaction(
      async (tx) => {
        const latest = await tx.protocolVersion.aggregate({
          where: { seriesId },
          _max: { version: true },
        });
        const nextVersion = (latest._max.version ?? 0) + 1;
        const version = await tx.protocolVersion.create({
          data: {
            seriesId,
            version: nextVersion,
            name: input.name.trim(),
            description: input.description?.trim() || null,
            mfitAccessUrl: input.mfitAccessUrl.trim(),
            reviewStatus: ProtocolReviewStatus.PENDING,
            status: ProtocolVersionStatus.DRAFT,
            isCurrent: false,
          },
        });
        await tx.auditLog.create({
          data: {
            actorType: 'ADMIN_API',
            actorId: 'protocol-versioning',
            action: 'PROTOCOL_VERSION_CREATED',
            entityType: 'PROTOCOL_VERSION',
            entityId: version.id,
            metadata: { seriesId, version: nextVersion },
          },
        });
        return version;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async reviewVersion(versionId: string, reviewStatus: ProtocolReviewStatus) {
    const version = await this.prisma.protocolVersion.findUnique({
      where: { id: versionId },
      select: { id: true, status: true },
    });
    if (!version) throw new NotFoundException('Versão não encontrada.');
    if (version.status !== ProtocolVersionStatus.DRAFT) {
      throw new BadRequestException(
        'Somente versões em rascunho podem ser revisadas.',
      );
    }
    return this.prisma.protocolVersion.update({
      where: { id: versionId },
      data: { reviewStatus },
    });
  }

  async previewEssentialPublication(versionIds: string[]) {
    const uniqueIds = [...new Set(versionIds)];
    if (
      uniqueIds.length === 0 ||
      uniqueIds.length > 50 ||
      uniqueIds.length !== versionIds.length
    ) {
      throw new BadRequestException(
        'Informe de 1 a 50 IDs únicos de versões para a prévia.',
      );
    }
    const product = await this.prisma.product.findUnique({
      where: { code: 'TREINO-ESSENCIAL' },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        protocols: { select: { protocolId: true } },
      },
    });
    const versions = await this.prisma.protocolVersion.findMany({
      where: { id: { in: uniqueIds } },
      include: {
        series: true,
        legacyProtocol: {
          select: {
            id: true,
            code: true,
            name: true,
            reviewStatus: true,
            objective: true,
            trainingLocation: true,
            trainingSplit: true,
            trainingMethod: true,
            prescriptionProfile: true,
          },
        },
      },
      orderBy: [{ series: { trackKey: 'asc' } }, { version: 'desc' }],
    });
    const foundIds = new Set(versions.map((version) => version.id));
    const missingVersionIds = uniqueIds.filter((id) => !foundIds.has(id));
    const existingLinks = new Set(
      product?.protocols.map((link) => link.protocolId) ?? [],
    );
    const entries = versions.map((version) => {
      const blockers: string[] = [];
      const legacy = version.legacyProtocol;
      const classification = legacy
        ? getProtocolClassification(legacy.code)
        : null;
      if (version.status !== ProtocolVersionStatus.DRAFT)
        blockers.push('VERSION_NOT_DRAFT');
      if (version.reviewStatus !== ProtocolReviewStatus.APPROVED)
        blockers.push('VERSION_NOT_APPROVED');
      try {
        this.assertMfitUrl(version.mfitAccessUrl ?? '');
      } catch {
        blockers.push('INVALID_MFIT_URL');
      }
      if (!legacy || !classification) {
        blockers.push('LEGACY_PROTOCOL_OR_CLASSIFICATION_MISSING');
      } else {
        if (legacy.reviewStatus !== ProtocolReviewStatus.APPROVED)
          blockers.push('LEGACY_PROTOCOL_NOT_APPROVED');
        if (
          legacy.trainingSplit !== classification.trainingSplit ||
          legacy.objective !== version.series.objective ||
          legacy.trainingLocation !== version.series.trainingLocation ||
          legacy.trainingSplit !== version.series.trainingSplit ||
          legacy.trainingMethod !== version.series.trainingMethod ||
          legacy.prescriptionProfile !== version.series.prescriptionProfile
        )
          blockers.push('PROTOCOL_METADATA_MISMATCH');
        if (
          !hasCompleteProtocolSessionMapping(
            legacy.code,
            classification.sessionCount,
          )
        ) {
          blockers.push('SESSION_MAPPING_REQUIRES_REVIEW');
        }
      }
      return {
        versionId: version.id,
        version: version.version,
        name: version.name,
        series: {
          id: version.series.id,
          code: version.series.code,
          trackKey: version.series.trackKey,
          sequence: version.series.sequence,
        },
        legacyProtocol: legacy
          ? { id: legacy.id, code: legacy.code, name: legacy.name }
          : null,
        proposedProductLink:
          product && legacy && !existingLinks.has(legacy.id)
            ? { productCode: 'TREINO-ESSENCIAL', protocolId: legacy.id }
            : null,
        alreadyLinked: legacy ? existingLinks.has(legacy.id) : false,
        eligibleForPublication: blockers.length === 0,
        blockers,
      };
    });
    const globalBlockers: string[] = [];
    if (!product) globalBlockers.push('ESSENTIAL_PRODUCT_NOT_FOUND');
    if (product && product.status !== 'DRAFT')
      globalBlockers.push('ESSENTIAL_PRODUCT_NOT_DRAFT');
    if (missingVersionIds.length > 0)
      globalBlockers.push('VERSION_IDS_NOT_FOUND');
    return {
      mode: 'READ_ONLY_DRY_RUN',
      product: product
        ? {
            id: product.id,
            code: product.code,
            name: product.name,
            status: product.status,
          }
        : null,
      requestedVersionIds: uniqueIds,
      missingVersionIds,
      globalBlockers,
      entries,
      summary: {
        requested: uniqueIds.length,
        found: versions.length,
        eligible: entries.filter((entry) => entry.eligibleForPublication)
          .length,
        blocked: entries.filter((entry) => !entry.eligibleForPublication)
          .length,
        proposedLinks: entries.filter((entry) => entry.proposedProductLink)
          .length,
        alreadyLinked: entries.filter((entry) => entry.alreadyLinked).length,
      },
      readyForPublication:
        globalBlockers.length === 0 &&
        entries.length === uniqueIds.length &&
        entries.every((entry) => entry.eligibleForPublication),
      publicationPerformed: false,
      databaseWrites: 0,
    };
  }
  async publishVersion(versionId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const version = await tx.protocolVersion.findUnique({
          where: { id: versionId },
          include: {
            series: true,
            legacyProtocol: {
              select: {
                id: true,
                code: true,
                reviewStatus: true,
                objective: true,
                trainingLocation: true,
                trainingSplit: true,
                trainingMethod: true,
                prescriptionProfile: true,
              },
            },
          },
        });
        if (!version) throw new NotFoundException('Versão não encontrada.');
        if (version.status !== ProtocolVersionStatus.DRAFT) {
          throw new BadRequestException(
            'Somente versões em rascunho podem ser publicadas.',
          );
        }
        if (version.reviewStatus !== ProtocolReviewStatus.APPROVED) {
          throw new BadRequestException(
            'A versão precisa estar aprovada antes da publicação.',
          );
        }
        this.assertMfitUrl(version.mfitAccessUrl ?? '');
        if (version.legacyProtocol) {
          const legacy = version.legacyProtocol;
          const classification = getProtocolClassification(legacy.code);
          if (legacy.reviewStatus !== ProtocolReviewStatus.APPROVED) {
            throw new BadRequestException(
              'O protocolo legado precisa estar aprovado antes da publicação da versão.',
            );
          }
          if (
            !classification ||
            legacy.trainingSplit !== classification.trainingSplit ||
            legacy.objective !== version.series.objective ||
            legacy.trainingLocation !== version.series.trainingLocation ||
            legacy.trainingSplit !== version.series.trainingSplit ||
            legacy.trainingMethod !== version.series.trainingMethod ||
            legacy.prescriptionProfile !== version.series.prescriptionProfile
          ) {
            throw new BadRequestException(
              'Os metadados do protocolo legado divergem da série ou da classificação homologada.',
            );
          }
          if (
            !hasCompleteProtocolSessionMapping(
              legacy.code,
              classification.sessionCount,
            )
          ) {
            throw new BadRequestException(
              'O mapeamento das sess\u00f5es ainda exige homologa\u00e7\u00e3o t\u00e9cnica antes da publica\u00e7\u00e3o.',
            );
          }
        }

        await tx.protocolVersion.updateMany({
          where: { seriesId: version.seriesId, isCurrent: true },
          data: { isCurrent: false },
        });
        const published = await tx.protocolVersion.update({
          where: { id: version.id },
          data: {
            status: ProtocolVersionStatus.PUBLISHED,
            isCurrent: true,
            publishedAt: new Date(),
          },
        });

        if (version.legacyProtocol) {
          await tx.protocol.update({
            where: { id: version.legacyProtocol.id },
            data: { status: 'ACTIVE' },
          });
        }
        const clubAssignments = await tx.customerProtocolAccess.findMany({
          where: {
            seriesId: version.seriesId,
            status: ProtocolAccessStatus.ACTIVE,
            source: ProtocolAccessSource.CLUB_TRAIL,
            autoUpdate: true,
          },
        });

        for (const assignment of clubAssignments) {
          await tx.customerProtocolAccess.update({
            where: { id: assignment.id },
            data: {
              status: ProtocolAccessStatus.SUPERSEDED,
              supersededAt: new Date(),
            },
          });
          await tx.customerProtocolAccess.upsert({
            where: {
              customerId_protocolVersionId: {
                customerId: assignment.customerId,
                protocolVersionId: published.id,
              },
            },
            create: {
              customerId: assignment.customerId,
              seriesId: assignment.seriesId,
              protocolVersionId: published.id,
              productId: assignment.productId,
              status: ProtocolAccessStatus.ACTIVE,
              source: ProtocolAccessSource.CLUB_TRAIL,
              autoUpdate: true,
            },
            update: {
              status: ProtocolAccessStatus.ACTIVE,
              autoUpdate: true,
              supersededAt: null,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorType: 'ADMIN_API',
            actorId: 'protocol-versioning',
            action: 'PROTOCOL_VERSION_PUBLISHED',
            entityType: 'PROTOCOL_VERSION',
            entityId: published.id,
            metadata: {
              seriesId: version.seriesId,
              version: version.version,
              clubAssignmentsUpdated: clubAssignments.length,
            },
          },
        });
        return {
          version: published,
          clubAssignmentsUpdated: clubAssignments.length,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async startClubTrack(customerId: string, trackKey: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const club = await tx.product.findUnique({
          where: { code: 'CLUBE-TREINADOR-RUAN' },
        });
        if (!club?.stripePriceId)
          throw new BadRequestException('Plano Clube não está configurado.');
        const now = new Date();
        const subscription = await tx.stripeSubscription.findFirst({
          where: {
            customerId,
            stripePriceId: club.stripePriceId,
            status: { in: ['active', 'trialing'] },
            accessBlockedAt: null,
            OR: [{ paidThrough: null }, { paidThrough: { gt: now } }],
          },
        });
        if (!subscription)
          throw new BadRequestException(
            'Cliente não possui assinatura Clube ativa.',
          );

        const entry = await tx.productProtocolAccess.findFirst({
          where: { productId: club.id, trackKey, sequence: 1 },
          include: {
            series: {
              include: {
                versions: {
                  where: {
                    isCurrent: true,
                    status: ProtocolVersionStatus.PUBLISHED,
                    reviewStatus: ProtocolReviewStatus.APPROVED,
                  },
                },
              },
            },
          },
        });
        if (!entry)
          throw new NotFoundException(
            'Trilha ou etapa inicial não encontrada.',
          );
        const currentVersion = entry.series.versions[0];
        if (!currentVersion)
          throw new BadRequestException(
            'A etapa inicial ainda não possui versão publicada.',
          );

        return tx.customerProtocolAccess.upsert({
          where: {
            customerId_protocolVersionId: {
              customerId,
              protocolVersionId: currentVersion.id,
            },
          },
          create: {
            customerId,
            seriesId: entry.seriesId,
            protocolVersionId: currentVersion.id,
            productId: club.id,
            source: ProtocolAccessSource.CLUB_TRAIL,
            autoUpdate: true,
            status: ProtocolAccessStatus.ACTIVE,
          },
          update: {
            status: ProtocolAccessStatus.ACTIVE,
            autoUpdate: true,
            supersededAt: null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async completeClubStage(accessId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const access = await tx.customerProtocolAccess.findUnique({
          where: { id: accessId },
          include: { series: true, product: true },
        });
        if (!access)
          throw new NotFoundException('Acesso ao protocolo não encontrado.');
        if (
          access.source !== ProtocolAccessSource.CLUB_TRAIL ||
          access.status !== ProtocolAccessStatus.ACTIVE
        ) {
          throw new BadRequestException(
            'Somente etapas ativas de trilhas do Clube podem ser concluídas.',
          );
        }
        if (!access.productId) {
          throw new BadRequestException(
            'A etapa não está vinculada a um produto do Clube.',
          );
        }

        const next = await tx.productProtocolAccess.findFirst({
          where: {
            productId: access.productId,
            trackKey: access.series.trackKey,
            sequence: access.series.sequence + 1,
          },
          include: {
            series: {
              include: {
                versions: {
                  where: {
                    isCurrent: true,
                    status: ProtocolVersionStatus.PUBLISHED,
                    reviewStatus: ProtocolReviewStatus.APPROVED,
                  },
                },
              },
            },
          },
        });
        const nextVersion = next?.series.versions[0];
        if (next && !nextVersion) {
          throw new ConflictException(
            'A próxima etapa ainda não possui uma versão publicada e aprovada.',
          );
        }

        const completed = await tx.customerProtocolAccess.update({
          where: { id: access.id },
          data: {
            status: ProtocolAccessStatus.COMPLETED,
            completedAt: new Date(),
          },
        });

        if (!next || !nextVersion) return { completed, nextAccess: null };

        const nextAccess = await tx.customerProtocolAccess.upsert({
          where: {
            customerId_protocolVersionId: {
              customerId: access.customerId,
              protocolVersionId: nextVersion.id,
            },
          },
          create: {
            customerId: access.customerId,
            seriesId: next.seriesId,
            protocolVersionId: nextVersion.id,
            productId: access.productId,
            source: ProtocolAccessSource.CLUB_TRAIL,
            autoUpdate: true,
            status: ProtocolAccessStatus.ACTIVE,
          },
          update: {
            status: ProtocolAccessStatus.ACTIVE,
            autoUpdate: true,
            supersededAt: null,
          },
        });
        return { completed, nextAccess };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async assignPremiumProtocol(customerId: string, versionId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const premium = await tx.product.findUnique({
          where: { code: 'CONSULTORIA-PREMIUM' },
        });
        if (!premium?.stripePriceId)
          throw new BadRequestException('Plano Premium não está configurado.');
        const now = new Date();
        const subscription = await tx.stripeSubscription.findFirst({
          where: {
            customerId,
            stripePriceId: premium.stripePriceId,
            status: { in: ['active', 'trialing'] },
            accessBlockedAt: null,
            OR: [{ paidThrough: null }, { paidThrough: { gt: now } }],
          },
        });
        if (!subscription)
          throw new BadRequestException(
            'Cliente não possui Consultoria Premium ativa.',
          );

        const version = await tx.protocolVersion.findUnique({
          where: { id: versionId },
        });
        if (!version) throw new NotFoundException('Versão não encontrada.');
        if (
          version.status !== ProtocolVersionStatus.PUBLISHED ||
          !version.isCurrent ||
          version.reviewStatus !== ProtocolReviewStatus.APPROVED
        ) {
          throw new BadRequestException(
            'Apenas a versão atual, publicada e aprovada pode ser atribuída.',
          );
        }

        return tx.customerProtocolAccess.upsert({
          where: {
            customerId_protocolVersionId: {
              customerId,
              protocolVersionId: version.id,
            },
          },
          create: {
            customerId,
            seriesId: version.seriesId,
            protocolVersionId: version.id,
            productId: premium.id,
            source: ProtocolAccessSource.PREMIUM_MANUAL,
            autoUpdate: false,
            status: ProtocolAccessStatus.ACTIVE,
          },
          update: {
            status: ProtocolAccessStatus.ACTIVE,
            autoUpdate: false,
            supersededAt: null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async listCustomerAccess(customerId: string) {
    return this.prisma.customerProtocolAccess.findMany({
      where: { customerId },
      include: {
        series: true,
        protocolVersion: true,
        product: { select: { code: true, name: true } },
      },
      orderBy: { assignedAt: 'desc' },
    });
  }

  private assertMfitUrl(value: string): void {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new BadRequestException('Link MFIT inválido.');
    }
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'desafio.mfitpersonal.com.br' ||
      url.username ||
      url.password ||
      url.port
    ) {
      throw new BadRequestException(
        'O link precisa pertencer ao domínio oficial de desafios MFIT e usar HTTPS.',
      );
    }
  }
}
