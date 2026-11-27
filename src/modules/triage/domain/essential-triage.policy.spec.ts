import {
  ProtocolObjective,
  TrainingLocation,
  TrainingSplit,
} from '../../catalog/domain/catalog.types';
import {
  EssentialTrainingExperience,
  toProtocolSelectionCriteria,
} from './essential-triage.policy';

const baseAnswers = {
  objective: ProtocolObjective.HYPERTROPHY,
  trainingLocation: TrainingLocation.GYM,
  experience: EssentialTrainingExperience.BEGINNER,
  trainingDays: 3,
};

describe('toProtocolSelectionCriteria', () => {
  it('maps only objective, location and optional split to existing protocol fields', () => {
    expect(
      toProtocolSelectionCriteria({
        ...baseAnswers,
        preferredSplit: TrainingSplit.UPPER_LOWER,
      }),
    ).toEqual({
      objective: ProtocolObjective.HYPERTROPHY,
      technicalLevel: 'BEGINNER',
      trainingLocation: TrainingLocation.GYM,
      trainingSplit: TrainingSplit.UPPER_LOWER,
    });
  });

  it('does not add a split when the customer has no preference', () => {
    expect(
      toProtocolSelectionCriteria({
        ...baseAnswers,
        objective: ProtocolObjective.CONDITIONING,
        trainingLocation: TrainingLocation.HOME,
      }),
    ).toEqual({
      objective: ProtocolObjective.CONDITIONING,
      technicalLevel: 'BEGINNER',
      trainingLocation: TrainingLocation.HOME,
    });
  });

  it.each(Object.values(EssentialTrainingExperience))(
    'accepts experience %s',
    (experience) => {
      expect(() =>
        toProtocolSelectionCriteria({ ...baseAnswers, experience }),
      ).not.toThrow();
    },
  );

  it.each([2, 3, 4, 5, 6])(
    'accepts exactly %i training days',
    (trainingDays) => {
      expect(() =>
        toProtocolSelectionCriteria({ ...baseAnswers, trainingDays }),
      ).not.toThrow();
    },
  );

  it('rejects invalid runtime experience and availability values', () => {
    expect(() =>
      toProtocolSelectionCriteria({
        ...baseAnswers,
        experience: 'UNKNOWN' as EssentialTrainingExperience,
      }),
    ).toThrow('Experiencia de treino invalida.');
    expect(() =>
      toProtocolSelectionCriteria({
        ...baseAnswers,
        trainingDays: 7,
      }),
    ).toThrow('A quantidade de dias de treino deve estar entre 2 e 6.');
  });
});
