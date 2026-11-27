import { EssentialTrainingExperience } from './essential-triage.policy';
import {
  ProtocolObjective,
  TrainingLocation,
  TrainingSplit,
} from '../../catalog/domain/catalog.types';
import {
  EssentialProtocolCandidate,
  matchEssentialProtocol,
} from './essential-protocol-matcher';

const candidate: EssentialProtocolCandidate = {
  seriesId: 'series-fullbody',
  objective: 'HYPERTROPHY',
  trainingLocation: 'GYM',
  trainingSplit: 'FULL_BODY',
  trainingMethod: 'TRADITIONAL',
  prescriptionProfile: 'STANDARD',
  legacyProtocol: {
    id: 'protocol-fullbody',
    code: 'EMG-003',
    status: 'ACTIVE',
    reviewStatus: 'APPROVED',
    objective: 'HYPERTROPHY',
    trainingLocation: 'GYM',
    trainingSplit: 'FULL_BODY',
    trainingMethod: 'TRADITIONAL',
    prescriptionProfile: 'STANDARD',
  },
  versions: [
    {
      id: 'version-1',
      status: 'PUBLISHED',
      reviewStatus: 'APPROVED',
      isCurrent: true,
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/fullbody',
    },
  ],
  sessionMapApproved: true,
};

const answers = {
  objective: ProtocolObjective.HYPERTROPHY,
  trainingLocation: TrainingLocation.GYM,
  experience: EssentialTrainingExperience.BEGINNER,
  trainingDays: 3,
  preferredSplit: TrainingSplit.FULL_BODY,
};

describe('matchEssentialProtocol', () => {
  it('maps adaptation protocols HPA-001 to HPA-006 to beginner selection only', () => {
    const adaptationProtocol = {
      ...candidate,
      trainingSplit: TrainingSplit.FULL_BODY,
      prescriptionProfile: 'ADAPTATION' as const,
      legacyProtocol: {
        ...candidate.legacyProtocol!,
        code: 'HPA-005',
        trainingSplit: TrainingSplit.FULL_BODY,
        prescriptionProfile: 'ADAPTATION' as const,
      },
    };
    expect(
      matchEssentialProtocol({ ...answers, trainingDays: 2 }, [
        adaptationProtocol,
      ]),
    ).toMatchObject({ status: 'MATCHED', protocolCode: 'HPA-005' });
    expect(
      matchEssentialProtocol(
        {
          ...answers,
          experience: EssentialTrainingExperience.INTERMEDIATE,
          trainingDays: 2,
        },
        [adaptationProtocol],
      ),
    ).toEqual({ status: 'AWAITING_REVIEW', reason: 'NO_ELIGIBLE_PROTOCOL' });
  });

  it('selects exactly one fully approved and compatible protocol', () => {
    expect(matchEssentialProtocol(answers, [candidate])).toMatchObject({
      status: 'MATCHED',
      protocolCode: 'EMG-003',
      protocolVersionId: 'version-1',
      weeklySessionLimit: 3,
    });
  });

  it('keeps triage pending while session mapping requires review', () => {
    expect(
      matchEssentialProtocol(answers, [
        { ...candidate, sessionMapApproved: false },
      ]),
    ).toEqual({
      status: 'AWAITING_REVIEW',
      reason: 'NO_ELIGIBLE_PROTOCOL',
    });
  });

  it('does not match an advanced protocol to a beginner', () => {
    const advanced = {
      ...candidate,
      legacyProtocol: { ...candidate.legacyProtocol!, code: 'HPA-009' },
    };
    expect(matchEssentialProtocol(answers, [advanced]).status).toBe(
      'AWAITING_REVIEW',
    );
  });

  it('blocks a series whose split diverges from its technical classification', () => {
    const inconsistent = {
      ...candidate,
      trainingSplit: TrainingSplit.ABC,
      legacyProtocol: {
        ...candidate.legacyProtocol!,
        trainingSplit: TrainingSplit.ABC,
      },
    };
    expect(matchEssentialProtocol(answers, [inconsistent]).status).toBe(
      'AWAITING_REVIEW',
    );
  });
  it('blocks unsafe MFIT URLs', () => {
    const unsafe = {
      ...candidate,
      versions: [
        {
          ...candidate.versions[0],
          mfitAccessUrl: 'https://attacker.example/x',
        },
      ],
    };
    expect(matchEssentialProtocol(answers, [unsafe]).status).toBe(
      'AWAITING_REVIEW',
    );
  });

  it('blocks full-body frequency above the approved limit', () => {
    expect(
      matchEssentialProtocol({ ...answers, trainingDays: 5 }, [candidate])
        .status,
    ).toBe('AWAITING_REVIEW');
  });

  it('does not select when multiple candidates match', () => {
    const second = {
      ...candidate,
      seriesId: 'series-fullbody-2',
      versions: [{ ...candidate.versions[0], id: 'version-2' }],
    };
    expect(matchEssentialProtocol(answers, [candidate, second])).toEqual({
      status: 'AWAITING_REVIEW',
      reason: 'AMBIGUOUS_PROTOCOL_MATCH',
    });
  });

  it('requires exactly one current published approved version', () => {
    const duplicated = {
      ...candidate,
      versions: [
        ...candidate.versions,
        { ...candidate.versions[0], id: 'version-2' },
      ],
    };
    expect(matchEssentialProtocol(answers, [duplicated]).status).toBe(
      'AWAITING_REVIEW',
    );
  });
});
