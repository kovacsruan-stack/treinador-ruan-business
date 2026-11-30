import {
  BusinessRuleError,
  ResourceConflictError,
  ResourceNotFoundError,
} from '../../../shared/domain/application-error';
import { EssentialTriageAnswers } from '../domain/essential-triage.policy';

export enum EssentialTriageStatus {
  AWAITING_PROTOCOL = 'AWAITING_PROTOCOL',
  MATCHED = 'MATCHED',
}

export interface EssentialTriageSubmissionRecord {
  id: string;
  orderId: string;
  customerId: string;
  status: EssentialTriageStatus;
  selectedProtocolCode: string | null;
  createdAt: Date;
}

export interface PendingEssentialTriageRecord {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string | null;
  customerPhoneE164: string;
  answers: EssentialTriageAnswers;
  createdAt: Date;
}

export interface EssentialTriageRepository {
  submitForPaidOrder(
    orderId: string,
    answers: EssentialTriageAnswers,
  ): Promise<EssentialTriageSubmissionRecord>;
  listAwaitingProtocol(): Promise<PendingEssentialTriageRecord[]>;
  assignPublishedProtocol(
    orderId: string,
    protocolCode: string,
  ): Promise<EssentialTriageSubmissionRecord>;
}

export const ESSENTIAL_TRIAGE_REPOSITORY = Symbol(
  'ESSENTIAL_TRIAGE_REPOSITORY',
);

export { BusinessRuleError, ResourceConflictError, ResourceNotFoundError };
