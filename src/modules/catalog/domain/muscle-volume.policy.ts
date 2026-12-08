import {
  ExerciseCategory,
  ExerciseMuscleClassification,
} from './exercise-muscle-taxonomy';
import { MuscleGroup } from './protocol-session-muscle-map';

export type MuscleVolumeStatus = 'READY' | 'BLOCKED';

export enum MuscleVolumeBlockReason {
  INVALID_SET_COUNT = 'INVALID_SET_COUNT',
  UNAPPROVED_CLASSIFICATION = 'UNAPPROVED_CLASSIFICATION',
  MISSING_MUSCLE_MAPPING = 'MISSING_MUSCLE_MAPPING',
  INVALID_MUSCLE_MAPPING = 'INVALID_MUSCLE_MAPPING',
}

export interface MuscleVolumeExerciseInput {
  exerciseName: string;
  prescribedSets: number | null;
  classification: Pick<
    ExerciseMuscleClassification,
    | 'category'
    | 'primaryGroups'
    | 'secondaryGroups'
    | 'classificationBasis'
    | 'reviewRequired'
  >;
}

export interface MuscleVolumeGroupTotal {
  muscleGroup: Exclude<MuscleGroup, 'FULL_BODY'>;
  directSets: number;
  indirectSets: number;
}

export interface MuscleVolumeResult {
  status: MuscleVolumeStatus;
  totals: readonly MuscleVolumeGroupTotal[];
  countedExerciseCount: number;
  excludedExerciseCount: number;
  blockReasons: readonly {
    exerciseName: string;
    reason: MuscleVolumeBlockReason;
  }[];
}

const VOLUME_CATEGORIES: readonly ExerciseCategory[] = ['RESISTANCE', 'CORE'];

/**
 * Counts prescribed sets as direct or indirect exposure without converting
 * secondary work into fractional sets. This is descriptive volume, not an
 * estimate of effective hypertrophy sets or training stimulus.
 */
export function calculatePrescribedMuscleVolume(
  exercises: readonly MuscleVolumeExerciseInput[],
): MuscleVolumeResult {
  const totals = new Map<
    Exclude<MuscleGroup, 'FULL_BODY'>,
    MuscleVolumeGroupTotal
  >();
  const blockReasons: {
    exerciseName: string;
    reason: MuscleVolumeBlockReason;
  }[] = [];
  let countedExerciseCount = 0;
  let excludedExerciseCount = 0;

  for (const exercise of exercises) {
    const { classification } = exercise;
    if (!VOLUME_CATEGORIES.includes(classification.category)) {
      excludedExerciseCount += 1;
      continue;
    }

    const sets = exercise.prescribedSets;
    if (sets === null || !Number.isInteger(sets) || sets <= 0) {
      blockReasons.push({
        exerciseName: exercise.exerciseName,
        reason: MuscleVolumeBlockReason.INVALID_SET_COUNT,
      });
      continue;
    }

    if (
      classification.classificationBasis !== 'COACH_APPROVED' ||
      classification.reviewRequired
    ) {
      blockReasons.push({
        exerciseName: exercise.exerciseName,
        reason: MuscleVolumeBlockReason.UNAPPROVED_CLASSIFICATION,
      });
      continue;
    }

    const primary = classification.primaryGroups;
    const secondary = classification.secondaryGroups;
    if (primary.length === 0 && secondary.length === 0) {
      blockReasons.push({
        exerciseName: exercise.exerciseName,
        reason: MuscleVolumeBlockReason.MISSING_MUSCLE_MAPPING,
      });
      continue;
    }

    const allGroups = [...primary, ...secondary];
    if (
      allGroups.includes('FULL_BODY') ||
      new Set(primary).size !== primary.length ||
      new Set(secondary).size !== secondary.length ||
      primary.some((group) => secondary.includes(group))
    ) {
      blockReasons.push({
        exerciseName: exercise.exerciseName,
        reason: MuscleVolumeBlockReason.INVALID_MUSCLE_MAPPING,
      });
      continue;
    }

    const anatomicalPrimary = primary as readonly Exclude<
      MuscleGroup,
      'FULL_BODY'
    >[];
    const anatomicalSecondary = secondary as readonly Exclude<
      MuscleGroup,
      'FULL_BODY'
    >[];
    for (const group of anatomicalPrimary) {
      const current = totals.get(group) ?? {
        muscleGroup: group,
        directSets: 0,
        indirectSets: 0,
      };
      totals.set(group, { ...current, directSets: current.directSets + sets });
    }
    for (const group of anatomicalSecondary) {
      const current = totals.get(group) ?? {
        muscleGroup: group,
        directSets: 0,
        indirectSets: 0,
      };
      totals.set(group, {
        ...current,
        indirectSets: current.indirectSets + sets,
      });
    }
    countedExerciseCount += 1;
  }

  return {
    status: blockReasons.length === 0 ? 'READY' : 'BLOCKED',
    totals:
      blockReasons.length === 0
        ? [...totals.values()].sort((a, b) =>
            a.muscleGroup.localeCompare(b.muscleGroup),
          )
        : [],
    countedExerciseCount,
    excludedExerciseCount,
    blockReasons,
  };
}
