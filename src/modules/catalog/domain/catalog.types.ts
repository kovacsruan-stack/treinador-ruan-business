export enum ProductBillingType {
  ONE_TIME = 'ONE_TIME',
  RECURRING = 'RECURRING',
}

export enum BillingInterval {
  MONTHLY = 'MONTHLY',
}

export enum ProductStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum ProtocolObjective {
  WEIGHT_LOSS = 'WEIGHT_LOSS',
  HYPERTROPHY = 'HYPERTROPHY',
  CONDITIONING = 'CONDITIONING',
}
export enum TrainingLocation {
  GYM = 'GYM',
  HOME = 'HOME',
}
export enum TrainingSplit {
  ABC = 'ABC',
  ABCD = 'ABCD',
  ABCDE = 'ABCDE',
  FULL_BODY = 'FULL_BODY',
  UPPER_LOWER = 'UPPER_LOWER',
  ANTERIOR_POSTERIOR = 'ANTERIOR_POSTERIOR',
}
export enum TrainingMethod {
  TRADITIONAL = 'TRADITIONAL',
  CIRCUIT = 'CIRCUIT',
  SUPERSET = 'SUPERSET',
  MIXED = 'MIXED',
}
export enum PrescriptionProfile {
  ADAPTATION = 'ADAPTATION',
  STANDARD = 'STANDARD',
  ADVANCED_METHODS = 'ADVANCED_METHODS',
}
export enum ProtocolReviewStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}
export enum ProtocolStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum MfitChallengeStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  ARCHIVED = 'ARCHIVED',
}

export interface ProtocolSelectionCriteria {
  objective: ProtocolObjective;
  technicalLevel?: import('./protocol-classification').ProtocolTechnicalLevel;
  trainingLocation: TrainingLocation;
  trainingSplit?: TrainingSplit;
  prescriptionProfile?: PrescriptionProfile;
}

export interface ProtocolSummary {
  id: string;
  code: string;
  name: string;
  status: ProtocolStatus;
}

export interface ProductRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: string;
  billingType: ProductBillingType;
  billingInterval: BillingInterval | null;
  currency: string;
  stripeProductId: string | null;
  stripePriceId: string | null;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
  protocols: ProtocolSummary[];
}

export interface ProtocolRecord {
  id: string;
  technicalLevel:
    | import('./protocol-classification').ProtocolTechnicalLevel
    | null;
  sessionCount: number | null;
  code: string;
  name: string;
  description: string | null;
  mfitAccessUrl: string | null;
  objective: ProtocolObjective;
  trainingLocation: TrainingLocation;
  trainingSplit: TrainingSplit | null;
  trainingMethod: TrainingMethod;
  prescriptionProfile: PrescriptionProfile;
  reviewStatus: ProtocolReviewStatus;
  status: ProtocolStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MfitChallengeRecord {
  id: string;
  protocolId: string;
  name: string;
  url: string;
  status: MfitChallengeStatus;
  accessNotes: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductData {
  code: string;
  name: string;
  description?: string;
  price: string;
  billingType?: ProductBillingType;
  billingInterval?: BillingInterval | null;
  currency?: string;
  status?: ProductStatus;
}

export interface UpdateProductData {
  code?: string;
  name?: string;
  description?: string | null;
  price?: string;
  billingType?: ProductBillingType;
  billingInterval?: BillingInterval | null;
  currency?: string;
  status?: ProductStatus;
}

export interface CreateProtocolData {
  code: string;
  name: string;
  description?: string;
  mfitAccessUrl?: string | null;
  objective?: ProtocolObjective;
  trainingLocation?: TrainingLocation;
  trainingSplit?: TrainingSplit | null;
  trainingMethod?: TrainingMethod;
  prescriptionProfile?: PrescriptionProfile;
  reviewStatus?: ProtocolReviewStatus;
  status?: ProtocolStatus;
}

export interface UpdateProtocolData {
  code?: string;
  name?: string;
  description?: string | null;
  mfitAccessUrl?: string | null;
  objective?: ProtocolObjective;
  trainingLocation?: TrainingLocation;
  trainingSplit?: TrainingSplit | null;
  trainingMethod?: TrainingMethod;
  prescriptionProfile?: PrescriptionProfile;
  reviewStatus?: ProtocolReviewStatus;
  status?: ProtocolStatus;
}

export interface CreateMfitChallengeData {
  name: string;
  url: string;
  status?: MfitChallengeStatus;
  accessNotes?: string;
  startsAt?: Date;
  endsAt?: Date;
}

export interface UpdateMfitChallengeData {
  name?: string;
  url?: string;
  status?: MfitChallengeStatus;
  accessNotes?: string | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
}
