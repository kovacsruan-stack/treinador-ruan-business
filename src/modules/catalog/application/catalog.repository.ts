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

export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

export interface CatalogRepository {
  createProduct(data: CreateProductData): Promise<ProductRecord>;
  findProductById(id: string): Promise<ProductRecord | null>;
  listProducts(): Promise<ProductRecord[]>;
  updateProduct(id: string, data: UpdateProductData): Promise<ProductRecord>;

  createProtocol(data: CreateProtocolData): Promise<ProtocolRecord>;
  findProtocolById(id: string): Promise<ProtocolRecord | null>;
  listProtocols(): Promise<ProtocolRecord[]>;
  findEligibleProtocols(
    criteria: ProtocolSelectionCriteria,
  ): Promise<ProtocolRecord[]>;
  updateProtocol(id: string, data: UpdateProtocolData): Promise<ProtocolRecord>;

  linkProtocol(productId: string, protocolId: string): Promise<void>;
  unlinkProtocol(productId: string, protocolId: string): Promise<void>;

  createChallenge(
    protocolId: string,
    data: CreateMfitChallengeData,
  ): Promise<MfitChallengeRecord>;
  listChallenges(protocolId: string): Promise<MfitChallengeRecord[]>;
  updateChallenge(
    id: string,
    data: UpdateMfitChallengeData,
  ): Promise<MfitChallengeRecord>;
}
