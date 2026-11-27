import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ResourceConflictError,
  ResourceNotFoundError,
} from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { CatalogRepository } from '../application/catalog.repository';
import { getProtocolClassification } from '../domain/protocol-classification';
import {
  CreateMfitChallengeData,
  CreateProductData,
  CreateProtocolData,
  MfitChallengeRecord,
  MfitChallengeStatus,
  ProductRecord,
  ProductStatus,
  ProductBillingType,
  BillingInterval,
  ProtocolRecord,
  ProtocolSelectionCriteria,
  ProtocolStatus,
  ProtocolObjective,
  TrainingLocation,
  TrainingSplit,
  TrainingMethod,
  PrescriptionProfile,
  ProtocolReviewStatus,
  UpdateMfitChallengeData,
  UpdateProductData,
  UpdateProtocolData,
} from '../domain/catalog.types';

@Injectable()
export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createProduct(data: CreateProductData): Promise<ProductRecord> {
    try {
      const row = await this.prisma.product.create({
        data: {
          code: data.code,
          name: data.name,
          description: data.description,
          price: new Prisma.Decimal(data.price),
          billingType: data.billingType ?? ProductBillingType.ONE_TIME,
          billingInterval: data.billingInterval ?? null,
          currency: data.currency ?? 'BRL',
          status: data.status ?? ProductStatus.DRAFT,
        },
        include: { protocols: { include: { protocol: true } } },
      });
      return this.mapProduct(row);
    } catch (error) {
      this.handleWriteError(
        error,
        'JÃƒÂ¡ existe um produto com esse cÃƒÂ³digo.',
      );
    }
  }

  async findProductById(id: string): Promise<ProductRecord | null> {
    const row = await this.prisma.product.findUnique({
      where: { id },
      include: { protocols: { include: { protocol: true } } },
    });
    return row ? this.mapProduct(row) : null;
  }

  async listProducts(): Promise<ProductRecord[]> {
    const rows = await this.prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      include: { protocols: { include: { protocol: true } } },
    });
    return rows.map((row) => this.mapProduct(row));
  }

  async updateProduct(
    id: string,
    data: UpdateProductData,
  ): Promise<ProductRecord> {
    try {
      const row = await this.prisma.product.update({
        where: { id },
        data: {
          ...data,
          price:
            data.price === undefined
              ? undefined
              : new Prisma.Decimal(data.price),
          status: data.status,
        },
        include: { protocols: { include: { protocol: true } } },
      });
      return this.mapProduct(row);
    } catch (error) {
      this.handleWriteError(
        error,
        'NÃƒÂ£o foi possÃƒÂ­vel atualizar o produto.',
      );
    }
  }

  async createProtocol(data: CreateProtocolData): Promise<ProtocolRecord> {
    try {
      const row = await this.prisma.protocol.create({
        data: {
          ...data,
          status: data.status ?? ProtocolStatus.DRAFT,
        },
      });
      return this.mapProtocol(row);
    } catch (error) {
      this.handleWriteError(
        error,
        'JÃƒÂ¡ existe um protocolo com esse cÃƒÂ³digo.',
      );
    }
  }

  async findProtocolById(id: string): Promise<ProtocolRecord | null> {
    const row = await this.prisma.protocol.findUnique({ where: { id } });
    return row ? this.mapProtocol(row) : null;
  }

  async listProtocols(): Promise<ProtocolRecord[]> {
    const rows = await this.prisma.protocol.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapProtocol(row));
  }

  async findEligibleProtocols(
    criteria: ProtocolSelectionCriteria,
  ): Promise<ProtocolRecord[]> {
    const rows = await this.prisma.protocol.findMany({
      where: {
        objective: criteria.objective,
        trainingLocation: criteria.trainingLocation,
        trainingSplit: criteria.trainingSplit,
        prescriptionProfile: criteria.prescriptionProfile,
        status: ProtocolStatus.ACTIVE,
        reviewStatus: ProtocolReviewStatus.APPROVED,
        mfitAccessUrl: { startsWith: 'https://' },
      },
      orderBy: { code: 'asc' },
    });
    return rows.map((row) => this.mapProtocol(row));
  }
  async updateProtocol(
    id: string,
    data: UpdateProtocolData,
  ): Promise<ProtocolRecord> {
    try {
      const row = await this.prisma.protocol.update({
        where: { id },
        data: { ...data, status: data.status },
      });
      return this.mapProtocol(row);
    } catch (error) {
      this.handleWriteError(
        error,
        'NÃƒÂ£o foi possÃƒÂ­vel atualizar o protocolo.',
      );
    }
  }

  async linkProtocol(productId: string, protocolId: string): Promise<void> {
    try {
      await this.prisma.productProtocol.create({
        data: { productId, protocolId },
      });
    } catch (error) {
      this.handleWriteError(
        error,
        'Esse protocolo jÃƒÂ¡ estÃƒÂ¡ associado ao produto.',
      );
    }
  }

  async unlinkProtocol(productId: string, protocolId: string): Promise<void> {
    try {
      await this.prisma.productProtocol.delete({
        where: { productId_protocolId: { productId, protocolId } },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new ResourceNotFoundError(
          'AssociaÃƒÂ§ÃƒÂ£o entre produto e protocolo',
        );
      }
      throw error;
    }
  }

  async createChallenge(
    protocolId: string,
    data: CreateMfitChallengeData,
  ): Promise<MfitChallengeRecord> {
    const row = await this.prisma.mfitChallenge.create({
      data: {
        protocolId,
        name: data.name,
        url: data.url,
        status: data.status ?? MfitChallengeStatus.DRAFT,
        accessNotes: data.accessNotes,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
      },
    });
    return this.mapChallenge(row);
  }

  async listChallenges(protocolId: string): Promise<MfitChallengeRecord[]> {
    const rows = await this.prisma.mfitChallenge.findMany({
      where: { protocolId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapChallenge(row));
  }

  async updateChallenge(
    id: string,
    data: UpdateMfitChallengeData,
  ): Promise<MfitChallengeRecord> {
    try {
      const row = await this.prisma.mfitChallenge.update({
        where: { id },
        data: { ...data, status: data.status },
      });
      return this.mapChallenge(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new ResourceNotFoundError('Desafio MFIT');
      }
      throw error;
    }
  }

  private mapProduct(
    row: Prisma.ProductGetPayload<{
      include: { protocols: { include: { protocol: true } } };
    }>,
  ): ProductRecord {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      price: row.price.toFixed(2),
      billingType: row.billingType as ProductBillingType,
      billingInterval: row.billingInterval as BillingInterval | null,
      currency: row.currency.trim(),
      stripeProductId: row.stripeProductId,
      stripePriceId: row.stripePriceId,
      status: row.status as ProductStatus,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      protocols: row.protocols.map(({ protocol }) => ({
        id: protocol.id,
        code: protocol.code,
        name: protocol.name,
        status: protocol.status as ProtocolStatus,
      })),
    };
  }

  private mapProtocol(row: Prisma.ProtocolGetPayload<object>): ProtocolRecord {
    const classification = getProtocolClassification(row.code);
    return {
      id: row.id,
      technicalLevel: classification?.technicalLevel ?? null,
      sessionCount: classification?.sessionCount ?? null,
      code: row.code,
      name: row.name,
      description: row.description,
      mfitAccessUrl: row.mfitAccessUrl,
      objective: row.objective as ProtocolObjective,
      trainingLocation: row.trainingLocation as TrainingLocation,
      trainingSplit:
        classification?.trainingSplit ??
        (row.trainingSplit as TrainingSplit | null),
      trainingMethod: row.trainingMethod as TrainingMethod,
      prescriptionProfile: row.prescriptionProfile as PrescriptionProfile,
      reviewStatus: row.reviewStatus as ProtocolReviewStatus,
      status: row.status as ProtocolStatus,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private mapChallenge(
    row: Prisma.MfitChallengeGetPayload<object>,
  ): MfitChallengeRecord {
    return {
      id: row.id,
      protocolId: row.protocolId,
      name: row.name,
      url: row.url,
      status: row.status as MfitChallengeStatus,
      accessNotes: row.accessNotes,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private handleWriteError(error: unknown, conflictMessage: string): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ResourceConflictError(conflictMessage);
      if (error.code === 'P2025') throw new ResourceNotFoundError('Registro');
    }
    throw error;
  }
}
