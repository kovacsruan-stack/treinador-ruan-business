import { TrainingSplit } from './catalog.types';
import {
  evaluateWeeklyDistribution,
  FULL_BODY_MAX_WEEKLY_SESSIONS,
  FULL_BODY_RECOVERY_INSTRUCTION,
  WeeklyDistributionReason,
  WeeklyDistributionStatus,
} from './weekly-distribution.policy';

describe('evaluateWeeklyDistribution', () => {
  it.each([2, 3, 4, 5, 6])(
    'approves Fullbody with mandatory rest and caps sessions at four when availability is %i days',
    (trainingDays: number) => {
      expect(
        evaluateWeeklyDistribution({
          trainingSplit: TrainingSplit.FULL_BODY,
          sessionCount: 1,
          trainingDays,
        }),
      ).toEqual({
        status: WeeklyDistributionStatus.APPROVED_WITH_RESTRICTIONS,
        reason: WeeklyDistributionReason.FULL_BODY_RECOVERY_POLICY_APPROVED,
        trainingDays,
        sessionCount: 1,
        maxWeeklySessions: Math.min(
          trainingDays,
          FULL_BODY_MAX_WEEKLY_SESSIONS,
        ),
        recoveryInstruction: FULL_BODY_RECOVERY_INSTRUCTION,
        schedule: null,
      });
    },
  );

  it.each([
    TrainingSplit.ABC,
    TrainingSplit.ABCD,
    TrainingSplit.ABCDE,
    TrainingSplit.UPPER_LOWER,
    TrainingSplit.ANTERIOR_POSTERIOR,
  ])(
    'requires coach review for %s while session mapping is pending',
    (trainingSplit: TrainingSplit) => {
      const sessionCount =
        trainingSplit === TrainingSplit.ABC
          ? 3
          : trainingSplit === TrainingSplit.ABCD
            ? 4
            : trainingSplit === TrainingSplit.ABCDE
              ? 5
              : 2;

      expect(
        evaluateWeeklyDistribution({
          trainingSplit,
          sessionCount,
          trainingDays: 4,
        }),
      ).toMatchObject({
        status: WeeklyDistributionStatus.REVIEW_REQUIRED,
        reason:
          WeeklyDistributionReason.SESSION_MUSCLE_GROUP_MAPPING_REQUIRES_REVIEW,
        schedule: null,
      });
    },
  );

  it('routes CORE-only secondary overlap to exercise-dose review', () => {
    expect(
      evaluateWeeklyDistribution({
        protocolCode: 'EMG-001',
        trainingSplit: TrainingSplit.ABC,
        sessionCount: 3,
        trainingDays: 3,
      }),
    ).toMatchObject({
      status: WeeklyDistributionStatus.REVIEW_REQUIRED,
      reason:
        WeeklyDistributionReason.SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW,
      secondaryOverlapGroups: ['CORE'],
      schedule: null,
    });
  });

  it('routes shared groups classified as secondary to dose review', () => {
    expect(
      evaluateWeeklyDistribution({
        protocolCode: 'HPA-003',
        trainingSplit: TrainingSplit.ABCDE,
        sessionCount: 5,
        trainingDays: 5,
      }),
    ).toMatchObject({
      status: WeeklyDistributionStatus.REVIEW_REQUIRED,
      reason:
        WeeklyDistributionReason.PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW,
      overlappingGroups: ['TRAPEZIUS', 'TRICEPS'],
      secondaryOverlapGroups: ['CORE'],
      schedule: null,
    });
  });

  it('keeps primary and secondary overlaps distinct when both exist', () => {
    expect(
      evaluateWeeklyDistribution({
        protocolCode: 'HPA-008',
        trainingSplit: TrainingSplit.ABCD,
        sessionCount: 4,
        trainingDays: 4,
      }),
    ).toMatchObject({
      status: WeeklyDistributionStatus.REVIEW_REQUIRED,
      reason:
        WeeklyDistributionReason.PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW,
      overlappingGroups: ['GLUTES', 'QUADRICEPS', 'SHOULDERS'],
      secondaryOverlapGroups: ['CORE'],
      schedule: null,
    });
  });
  it('routes a broad Fullbody session marker to its own coach review', () => {
    expect(
      evaluateWeeklyDistribution({
        protocolCode: 'HPA-009',
        trainingSplit: TrainingSplit.ABCDE,
        sessionCount: 5,
        trainingDays: 5,
      }),
    ).toMatchObject({
      status: WeeklyDistributionStatus.REVIEW_REQUIRED,
      reason: WeeklyDistributionReason.FULL_BODY_SESSION_REQUIRES_COACH_REVIEW,
      fullBodySessionOverlap: true,
      secondaryOverlapGroups: ['TRAPEZIUS'],
      schedule: null,
    });
  });

  it('does not approve an unknown protocol code for weekly distribution', () => {
    expect(
      evaluateWeeklyDistribution({
        protocolCode: 'UNKNOWN',
        trainingSplit: TrainingSplit.ABC,
        sessionCount: 3,
        trainingDays: 4,
      }).schedule,
    ).toBeNull();
  });

  it('rejects invalid weekly availability', () => {
    expect(() =>
      evaluateWeeklyDistribution({
        trainingSplit: TrainingSplit.ABC,
        sessionCount: 3,
        trainingDays: 7,
      }),
    ).toThrow('Dias de treino devem estar entre 2 e 6.');
  });

  it('rejects inconsistent Fullbody session metadata', () => {
    expect(() =>
      evaluateWeeklyDistribution({
        trainingSplit: TrainingSplit.FULL_BODY,
        sessionCount: 2,
        trainingDays: 3,
      }),
    ).toThrow('Fullbody devem declarar exatamente uma sess�o');
  });

  it('rejects one-session metadata for a split protocol', () => {
    expect(() =>
      evaluateWeeklyDistribution({
        trainingSplit: TrainingSplit.ABC,
        sessionCount: 1,
        trainingDays: 3,
      }),
    ).toThrow('Protocolos divididos devem declarar ao menos duas sess�es');
  });
});
