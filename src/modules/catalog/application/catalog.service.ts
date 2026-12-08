import { Inject, Injectable } from '@nestjs/common';
import {
  BusinessRuleError,
  ResourceNotFoundError,
} from '../../../shared/domain/application-error';
import {
  CreateMfitChallengeData,
  CreateProductData,
  CreateProtocolData,
  MfitChallengeRecord,
  ProductRecord,
  ProtocolRecord,
  ProtocolSelectionCriteria,
  UpdateMfitChallengeData,
  UpdateProductData,
  UpdateProtocolData,
} from '../domain/catalog.types';
import { CATALOG_REPOSITORY } from './catalog.repository';
import type { CatalogRepository } from './catalog.repository';

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly repository: CatalogRepository,
  ) {}

  async createProduct(data: CreateProductData): Promise<ProductRecord> {
    this.assertValidPrice(data.price);
    return this.repository.createProduct({
      ...data,
      code: data.code.trim().toUpperCase(),
      name: data.name.trim(),
      currency: data.currency?.toUpperCase() ?? 'BRL',
    });
  }

  listProducts(): Promise<ProductRecord[]> {
    return this.repository.listProducts();
  }

  async getProduct(id: string): Promise<ProductRecord> {
    const product = await this.repository.findProductById(id);
    if (!product) throw new ResourceNotFoundError('Produto');
    return product;
  }

  async updateProduct(
    id: string,
    data: UpdateProductData,
  ): Promise<ProductRecord> {
    await this.getProduct(id);
    if (data.price !== undefined) this.assertValidPrice(data.price);

    return this.repository.updateProduct(id, {
      ...data,
      code: data.code?.trim().toUpperCase(),
      name: data.name?.trim(),
      currency: data.currency?.toUpperCase(),
    });
  }

  async createProtocol(data: CreateProtocolData): Promise<ProtocolRecord> {
    if (data.mfitAccessUrl) this.assertSecureUrl(data.mfitAccessUrl);
    return this.repository.createProtocol({
      ...data,
      code: data.code.trim().toUpperCase(),
      name: data.name.trim(),
      mfitAccessUrl: data.mfitAccessUrl?.trim() || null,
    });
  }

  async selectEligibleProtocol(
    criteria: ProtocolSelectionCriteria,
  ): Promise<ProtocolRecord> {
    const candidates = await this.repository.findEligibleProtocols(criteria);
    const selected = candidates.find(
      (candidate) =>
        this.isSecureMfitUrl(candidate.mfitAccessUrl) &&
        (criteria.technicalLevel === undefined ||
          candidate.technicalLevel === criteria.technicalLevel),
    );
    if (!selected) {
      throw new BusinessRuleError(
        'Nenhum protocolo aprovado e disponivel atende aos criterios informados.',
      );
    }
    return selected;
  }
  listProtocols(): Promise<ProtocolRecord[]> {
    return this.repository.listProtocols();
  }

  async getProtocol(id: string): Promise<ProtocolRecord> {
    const protocol = await this.repository.findProtocolById(id);
    if (!protocol) throw new ResourceNotFoundError('Protocolo');
    return protocol;
  }

  async updateProtocol(
    id: string,
    data: UpdateProtocolData,
  ): Promise<ProtocolRecord> {
    await this.getProtocol(id);
    if (data.mfitAccessUrl) this.assertSecureUrl(data.mfitAccessUrl);
    return this.repository.updateProtocol(id, {
      ...data,
      code: data.code?.trim().toUpperCase(),
      name: data.name?.trim(),
      mfitAccessUrl:
        data.mfitAccessUrl === undefined
          ? undefined
          : data.mfitAccessUrl?.trim() || null,
    });
  }

  async linkProtocolToProduct(
    productId: string,
    protocolId: string,
  ): Promise<{ success: true }> {
    await this.getProduct(productId);
    await this.getProtocol(protocolId);
    await this.repository.linkProtocol(productId, protocolId);
    return { success: true };
  }

  async unlinkProtocolFromProduct(
    productId: string,
    protocolId: string,
  ): Promise<{ success: true }> {
    await this.getProduct(productId);
    await this.getProtocol(protocolId);
    await this.repository.unlinkProtocol(productId, protocolId);
    return { success: true };
  }

  async createChallenge(
    protocolId: string,
    data: CreateMfitChallengeData,
  ): Promise<MfitChallengeRecord> {
    await this.getProtocol(protocolId);
    this.assertSecureUrl(data.url);
    this.assertValidPeriod(data.startsAt, data.endsAt);

    return this.repository.createChallenge(protocolId, {
      ...data,
      name: data.name.trim(),
      url: data.url.trim(),
    });
  }

  async listChallenges(protocolId: string): Promise<MfitChallengeRecord[]> {
    await this.getProtocol(protocolId);
    return this.repository.listChallenges(protocolId);
  }

  async updateChallenge(
    protocolId: string,
    challengeId: string,
    data: UpdateMfitChallengeData,
  ): Promise<MfitChallengeRecord> {
    await this.getProtocol(protocolId);
    this.assertSecureUrl(data.url);

    const challenges = await this.repository.listChallenges(protocolId);
    const current = challenges.find(
      (challenge) => challenge.id === challengeId,
    );
    if (!current) throw new ResourceNotFoundError('Desafio MFIT');

    const startsAt =
      data.startsAt === undefined ? current.startsAt : data.startsAt;
    const endsAt = data.endsAt === undefined ? current.endsAt : data.endsAt;
    this.assertValidPeriod(startsAt, endsAt);

    return this.repository.updateChallenge(challengeId, {
      ...data,
      name: data.name?.trim(),
      url: data.url?.trim(),
    });
  }

  private isSecureMfitUrl(value?: string | null): boolean {
    if (!value) return false;

    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        url.hostname === 'desafio.mfitpersonal.com.br' &&
        !url.username &&
        !url.password &&
        !url.port
      );
    } catch {
      return false;
    }
  }

  private assertValidPrice(value: string): void {
    const normalized = Number(value);
    if (!Number.isFinite(normalized) || normalized <= 0) {
      throw new BusinessRuleError('O pre\u00e7o precisa ser maior que zero.');
    }
  }

  private assertSecureUrl(value?: string): void {
    if (value === undefined) return;

    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new BusinessRuleError(
        'O link do desafio precisa ser uma URL vÃƒÆ’Ã‚Â¡lida.',
      );
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'desafio.mfitpersonal.com.br' ||
      parsed.username ||
      parsed.password ||
      parsed.port
    ) {
      throw new BusinessRuleError(
        'O link precisa pertencer ao domínio oficial de desafios MFIT e usar HTTPS.',
      );
    }
  }

  private assertValidPeriod(
    startsAt?: Date | null,
    endsAt?: Date | null,
  ): void {
    if (startsAt && endsAt && startsAt >= endsAt) {
      throw new BusinessRuleError(
        'A data final do desafio precisa ser posterior ÃƒÆ’Ã‚Â  data inicial.',
      );
    }
  }
}
