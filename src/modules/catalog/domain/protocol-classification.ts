import { TrainingSplit } from './catalog.types';

export enum ProtocolTechnicalLevel {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
}

export interface ProtocolClassification {
  technicalLevel: ProtocolTechnicalLevel;
  trainingSplit: TrainingSplit;
  sessionCount: number;
}

const classifications: Readonly<Record<string, ProtocolClassification>> = {
  'EMG-001': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.ABC,
    sessionCount: 3,
  },
  'EMG-002': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sessionCount: 2,
  },
  'EMG-003': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.FULL_BODY,
    sessionCount: 1,
  },
  'HPA-001': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.ABC,
    sessionCount: 3,
  },
  'HPA-002': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.ABCD,
    sessionCount: 4,
  },
  'HPA-003': {
    technicalLevel: ProtocolTechnicalLevel.INTERMEDIATE,
    trainingSplit: TrainingSplit.ABCDE,
    sessionCount: 5,
  },
  'HPA-004': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sessionCount: 2,
  },
  'HPA-005': {
    technicalLevel: ProtocolTechnicalLevel.INTERMEDIATE,
    trainingSplit: TrainingSplit.FULL_BODY,
    sessionCount: 1,
  },
  'HPA-006': {
    technicalLevel: ProtocolTechnicalLevel.BEGINNER,
    trainingSplit: TrainingSplit.UPPER_LOWER,
    sessionCount: 2,
  },
  'HPA-007': {
    technicalLevel: ProtocolTechnicalLevel.ADVANCED,
    trainingSplit: TrainingSplit.ABC,
    sessionCount: 3,
  },
  'HPA-008': {
    technicalLevel: ProtocolTechnicalLevel.INTERMEDIATE,
    trainingSplit: TrainingSplit.ABCD,
    sessionCount: 4,
  },
  'HPA-009': {
    technicalLevel: ProtocolTechnicalLevel.ADVANCED,
    trainingSplit: TrainingSplit.ABCDE,
    sessionCount: 5,
  },
  'HPA-010': {
    technicalLevel: ProtocolTechnicalLevel.ADVANCED,
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sessionCount: 2,
  },
  'HPA-011': {
    technicalLevel: ProtocolTechnicalLevel.INTERMEDIATE,
    trainingSplit: TrainingSplit.FULL_BODY,
    sessionCount: 1,
  },
  'HPA-012': {
    technicalLevel: ProtocolTechnicalLevel.ADVANCED,
    trainingSplit: TrainingSplit.UPPER_LOWER,
    sessionCount: 2,
  },
  'CAS-001': {
    technicalLevel: ProtocolTechnicalLevel.INTERMEDIATE,
    trainingSplit: TrainingSplit.ABCDE,
    sessionCount: 5,
  },
};

export function getProtocolClassification(
  code: string,
): ProtocolClassification | null {
  return classifications[code] ?? null;
}

export interface WeeklySplitSchedule {
  trainingDays: number;
  sessions: string[];
  nextSessionIndex: number;
}

/** Rotates distinct sessions independently of weekly frequency. */
export function createWeeklySplitSchedule(
  sessionCount: number,
  trainingDays: number,
): WeeklySplitSchedule {
  if (!Number.isInteger(sessionCount) || sessionCount < 2 || sessionCount > 5) {
    throw new TypeError(
      'A rotação automática exige entre 2 e 5 sessões distintas.',
    );
  }
  if (!Number.isInteger(trainingDays) || trainingDays < 2 || trainingDays > 6) {
    throw new TypeError('Dias de treino devem estar entre 2 e 6.');
  }
  const labels = Array.from({ length: sessionCount }, (_, index) =>
    String.fromCharCode(65 + index),
  );
  const sessions = Array.from(
    { length: trainingDays },
    (_, index) => labels[index % labels.length],
  );
  return {
    trainingDays,
    sessions,
    nextSessionIndex: trainingDays % sessionCount,
  };
}
