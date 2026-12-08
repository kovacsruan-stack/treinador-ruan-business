import { Inject, Injectable } from '@nestjs/common';
import {
  toProtocolSelectionCriteria,
  EssentialTriageAnswers,
} from '../domain/essential-triage.policy';
import { ESSENTIAL_TRIAGE_REPOSITORY } from './essential-triage.repository';
import type { EssentialTriageRepository } from './essential-triage.repository';
import {
  EssentialTriageSubmissionRecord,
  PendingEssentialTriageRecord,
} from './essential-triage.repository';

@Injectable()
export class EssentialTriageService {
  constructor(
    @Inject(ESSENTIAL_TRIAGE_REPOSITORY)
    private readonly repository: EssentialTriageRepository,
  ) {}

  async submitForPaidOrder(
    orderId: string,
    answers: EssentialTriageAnswers,
  ): Promise<EssentialTriageSubmissionRecord> {
    if (!orderId || orderId.trim().length === 0) {
      throw new TypeError('Identificador do pedido invalido.');
    }
    toProtocolSelectionCriteria(answers);
    return this.repository.submitForPaidOrder(orderId, answers);
  }

  listAwaitingProtocol(): Promise<PendingEssentialTriageRecord[]> {
    return this.repository.listAwaitingProtocol();
  }

  assignPublishedProtocol(
    orderId: string,
    protocolCode: string,
  ): Promise<EssentialTriageSubmissionRecord> {
    if (!orderId.trim()) {
      throw new TypeError('Identificador do pedido invalido.');
    }
    const normalizedCode = protocolCode.trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,60}$/.test(normalizedCode)) {
      throw new TypeError('Codigo de protocolo invalido.');
    }
    return this.repository.assignPublishedProtocol(orderId, normalizedCode);
  }
}
