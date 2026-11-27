import { ProtocolTechnicalLevel } from '../../catalog/domain/protocol-classification';
import {
  ProtocolObjective,
  ProtocolSelectionCriteria,
  TrainingLocation,
  TrainingSplit,
} from '../../catalog/domain/catalog.types';

export enum EssentialTrainingExperience {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
}

export const MIN_WEEKLY_TRAINING_DAYS = 2;
export const MAX_WEEKLY_TRAINING_DAYS = 6;

export interface EssentialTriageAnswers {
  objective: ProtocolObjective;
  trainingLocation: TrainingLocation;
  experience: EssentialTrainingExperience;
  trainingDays: number;
  preferredSplit?: TrainingSplit;
}

const objectives = new Set<string>(Object.values(ProtocolObjective));
const locations = new Set<string>(Object.values(TrainingLocation));
const splits = new Set<string>(Object.values(TrainingSplit));
const experiences = new Set<string>(Object.values(EssentialTrainingExperience));

export function toProtocolSelectionCriteria(
  answers: EssentialTriageAnswers,
): ProtocolSelectionCriteria {
  if (!objectives.has(answers.objective)) {
    throw new TypeError('Objetivo de treino invalido.');
  }
  if (!locations.has(answers.trainingLocation)) {
    throw new TypeError('Local de treino invalido.');
  }
  if (!experiences.has(answers.experience)) {
    throw new TypeError('Experiencia de treino invalida.');
  }
  if (
    !Number.isInteger(answers.trainingDays) ||
    answers.trainingDays < MIN_WEEKLY_TRAINING_DAYS ||
    answers.trainingDays > MAX_WEEKLY_TRAINING_DAYS
  ) {
    throw new TypeError(
      'A quantidade de dias de treino deve estar entre 2 e 6.',
    );
  }
  if (
    answers.preferredSplit !== undefined &&
    !splits.has(answers.preferredSplit)
  ) {
    throw new TypeError('Divisao de treino invalida.');
  }

  const technicalLevelByExperience: Record<
    EssentialTrainingExperience,
    ProtocolTechnicalLevel
  > = {
    [EssentialTrainingExperience.BEGINNER]: ProtocolTechnicalLevel.BEGINNER,
    [EssentialTrainingExperience.INTERMEDIATE]:
      ProtocolTechnicalLevel.INTERMEDIATE,
    [EssentialTrainingExperience.ADVANCED]: ProtocolTechnicalLevel.ADVANCED,
  };

  return {
    objective: answers.objective,
    technicalLevel: technicalLevelByExperience[answers.experience],
    trainingLocation: answers.trainingLocation,
    ...(answers.preferredSplit === undefined
      ? {}
      : { trainingSplit: answers.preferredSplit }),
  };
}
