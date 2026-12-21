export type TrainingAdjustmentProposalStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SENT';

export interface TrainingAdjustmentProposal {
  id: string;
  version: number;
  status: TrainingAdjustmentProposalStatus;
  content: string;
  approvedVersion: number | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  sentVersion: number | null;
  sentAt: Date | null;
  outboxId: string | null;
}

export class ProposalTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProposalTransitionError';
  }
}

function assertActor(actorId: string): void {
  if (!actorId.trim() || actorId.length > 120) {
    throw new TypeError('Identificador do responsável inválido.');
  }
}

function assertContent(content: string): void {
  if (!content.trim() || content.length > 12000) {
    throw new TypeError('A proposta deve conter entre 1 e 12000 caracteres.');
  }
}

function assertVersion(proposal: TrainingAdjustmentProposal): void {
  if (!Number.isInteger(proposal.version) || proposal.version < 1) {
    throw new TypeError('Versão da proposta inválida.');
  }
}

export function createTrainingAdjustmentProposal(input: {
  id: string;
  content: string;
}): TrainingAdjustmentProposal {
  if (!input.id.trim() || input.id.length > 120) {
    throw new TypeError('Identificador da proposta inválido.');
  }
  assertContent(input.content);

  return {
    id: input.id,
    version: 1,
    status: 'DRAFT',
    content: input.content.trim(),
    approvedVersion: null,
    approvedBy: null,
    approvedAt: null,
    sentVersion: null,
    sentAt: null,
    outboxId: null,
  };
}

export function submitProposalForReview(
  proposal: TrainingAdjustmentProposal,
  actorId: string,
): TrainingAdjustmentProposal {
  assertActor(actorId);
  assertVersion(proposal);
  if (proposal.status !== 'DRAFT') {
    throw new ProposalTransitionError(
      'Somente propostas em rascunho podem ser enviadas para revisão.',
    );
  }

  return { ...proposal, status: 'PENDING_REVIEW' };
}

export function editTrainingAdjustmentProposal(input: {
  proposal: TrainingAdjustmentProposal;
  actorId: string;
  content: string;
}): TrainingAdjustmentProposal {
  assertActor(input.actorId);
  assertContent(input.content);
  assertVersion(input.proposal);

  if (!['DRAFT', 'PENDING_REVIEW'].includes(input.proposal.status)) {
    throw new ProposalTransitionError(
      'Propostas aprovadas, rejeitadas ou enviadas não podem ser editadas.',
    );
  }

  return {
    ...input.proposal,
    version: input.proposal.version + 1,
    content: input.content.trim(),
    status: input.proposal.status,
    approvedVersion: null,
    approvedBy: null,
    approvedAt: null,
    sentVersion: null,
    sentAt: null,
    outboxId: null,
  };
}

export function approveTrainingAdjustmentProposal(input: {
  proposal: TrainingAdjustmentProposal;
  actorId: string;
  expectedVersion: number;
  approvedAt?: Date;
}): TrainingAdjustmentProposal {
  assertActor(input.actorId);
  assertVersion(input.proposal);

  if (input.proposal.status !== 'PENDING_REVIEW') {
    throw new ProposalTransitionError(
      'Apenas propostas pendentes de revisão podem ser aprovadas.',
    );
  }
  if (input.expectedVersion !== input.proposal.version) {
    throw new ProposalTransitionError(
      'A proposta foi alterada; atualize a revisão antes de aprovar.',
    );
  }

  const approvedAt = input.approvedAt ?? new Date();
  if (Number.isNaN(approvedAt.getTime())) {
    throw new TypeError('Data de aprovação inválida.');
  }

  return {
    ...input.proposal,
    status: 'APPROVED',
    approvedVersion: input.proposal.version,
    approvedBy: input.actorId,
    approvedAt: new Date(approvedAt.getTime()),
  };
}

export function rejectTrainingAdjustmentProposal(input: {
  proposal: TrainingAdjustmentProposal;
  actorId: string;
}): TrainingAdjustmentProposal {
  assertActor(input.actorId);
  if (input.proposal.status !== 'PENDING_REVIEW') {
    throw new ProposalTransitionError(
      'Apenas propostas pendentes de revisão podem ser rejeitadas.',
    );
  }

  return { ...input.proposal, status: 'REJECTED' };
}

export function assertProposalCanBeSent(
  proposal: TrainingAdjustmentProposal,
): void {
  assertVersion(proposal);
  if (
    proposal.status !== 'APPROVED' ||
    proposal.approvedVersion !== proposal.version ||
    !proposal.approvedBy ||
    !proposal.approvedAt
  ) {
    throw new ProposalTransitionError(
      'O envio exige aprovação explícita da versão atual da proposta.',
    );
  }
  if (proposal.sentVersion !== null || proposal.outboxId !== null) {
    throw new ProposalTransitionError(
      'A proposta já possui um envio associado.',
    );
  }
}

export function markTrainingAdjustmentProposalSent(input: {
  proposal: TrainingAdjustmentProposal;
  outboxId: string;
  sentAt?: Date;
}): TrainingAdjustmentProposal {
  if (!input.outboxId.trim() || input.outboxId.length > 120) {
    throw new TypeError('Identificador da mensagem de saída inválido.');
  }

  if (
    input.proposal.status === 'SENT' &&
    input.proposal.outboxId === input.outboxId &&
    input.proposal.sentVersion === input.proposal.version
  ) {
    return input.proposal;
  }

  assertProposalCanBeSent(input.proposal);
  const sentAt = input.sentAt ?? new Date();
  if (Number.isNaN(sentAt.getTime())) {
    throw new TypeError('Data de envio inválida.');
  }

  return {
    ...input.proposal,
    status: 'SENT',
    sentVersion: input.proposal.version,
    sentAt: new Date(sentAt.getTime()),
    outboxId: input.outboxId,
  };
}
