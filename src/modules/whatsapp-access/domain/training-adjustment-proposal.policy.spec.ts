import {
  approveTrainingAdjustmentProposal,
  assertProposalCanBeSent,
  createTrainingAdjustmentProposal,
  editTrainingAdjustmentProposal,
  markTrainingAdjustmentProposalSent,
  ProposalTransitionError,
  rejectTrainingAdjustmentProposal,
  submitProposalForReview,
} from './training-adjustment-proposal.policy';

describe('training adjustment proposal policy', () => {
  const createDraft = () =>
    createTrainingAdjustmentProposal({
      id: 'proposal-1',
      content: 'Ajuste sugerido para revisão do treinador.',
    });

  it('requires a submitted draft before approval', () => {
    expect(() =>
      approveTrainingAdjustmentProposal({
        proposal: createDraft(),
        actorId: 'trainer-1',
        expectedVersion: 1,
      }),
    ).toThrow(ProposalTransitionError);
  });

  it('approves only the exact version reviewed by the trainer', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const edited = editTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
      content: 'Versão revisada pelo treinador.',
    });

    expect(edited.version).toBe(2);
    expect(edited.status).toBe('PENDING_REVIEW');
    expect(() =>
      approveTrainingAdjustmentProposal({
        proposal: edited,
        actorId: 'trainer-1',
        expectedVersion: 1,
      }),
    ).toThrow('A proposta foi alterada');
  });

  it('requires explicit approval by an identified trainer', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const approved = approveTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-2',
      expectedVersion: 1,
      approvedAt: new Date('2026-11-27T12:00:00.000Z'),
    });

    expect(approved).toMatchObject({
      status: 'APPROVED',
      approvedVersion: 1,
      approvedBy: 'trainer-2',
    });
    expect(approved.approvedAt).toEqual(new Date('2026-11-27T12:00:00.000Z'));
  });

  it('invalidates approval metadata when a pending proposal is edited', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const edited = editTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
      content: 'Texto atualizado.',
    });

    expect(edited).toMatchObject({
      version: 2,
      status: 'PENDING_REVIEW',
      approvedVersion: null,
      approvedBy: null,
      approvedAt: null,
    });
  });

  it('allows sending only the approved current version', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const approved = approveTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
      expectedVersion: 1,
    });

    expect(() => assertProposalCanBeSent(approved)).not.toThrow();
    expect(
      markTrainingAdjustmentProposalSent({
        proposal: approved,
        outboxId: 'outbox-1',
      }).status,
    ).toBe('SENT');
  });

  it('rejects sending drafts, pending and rejected proposals', () => {
    const draft = createDraft();
    const pending = submitProposalForReview(draft, 'trainer-1');
    const rejected = rejectTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
    });

    for (const proposal of [draft, pending, rejected]) {
      expect(() =>
        markTrainingAdjustmentProposalSent({
          proposal,
          outboxId: 'outbox-1',
        }),
      ).toThrow(ProposalTransitionError);
    }
  });

  it('makes an identical outbox finalization idempotent', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const approved = approveTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
      expectedVersion: 1,
    });
    const sent = markTrainingAdjustmentProposalSent({
      proposal: approved,
      outboxId: 'outbox-1',
    });

    expect(
      markTrainingAdjustmentProposalSent({
        proposal: sent,
        outboxId: 'outbox-1',
      }),
    ).toBe(sent);
    expect(() =>
      markTrainingAdjustmentProposalSent({
        proposal: sent,
        outboxId: 'outbox-2',
      }),
    ).toThrow(ProposalTransitionError);
  });

  it('does not allow editing an approved proposal', () => {
    const pending = submitProposalForReview(createDraft(), 'trainer-1');
    const approved = approveTrainingAdjustmentProposal({
      proposal: pending,
      actorId: 'trainer-1',
      expectedVersion: 1,
    });

    expect(() =>
      editTrainingAdjustmentProposal({
        proposal: approved,
        actorId: 'trainer-1',
        content: 'Tentativa de alteração após aprovação.',
      }),
    ).toThrow(ProposalTransitionError);
  });
});
