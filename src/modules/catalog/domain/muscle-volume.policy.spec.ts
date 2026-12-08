import {
  calculatePrescribedMuscleVolume,
  MuscleVolumeBlockReason,
  MuscleVolumeExerciseInput,
} from './muscle-volume.policy';

const exercise = (
  exerciseName: string,
  prescribedSets: number | null,
  primaryGroups: MuscleVolumeExerciseInput['classification']['primaryGroups'],
  secondaryGroups: MuscleVolumeExerciseInput['classification']['secondaryGroups'] = [],
): MuscleVolumeExerciseInput => ({
  exerciseName,
  prescribedSets,
  classification: {
    category: 'RESISTANCE',
    primaryGroups,
    secondaryGroups,
    classificationBasis: 'COACH_APPROVED',
    reviewRequired: false,
  },
});

describe('prescribed muscle volume policy', () => {
  it('counts primary and secondary exposure separately without fractional conversion', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Supino', 3, ['CHEST'], ['TRICEPS', 'SHOULDERS']),
      exercise('Triceps isolado', 2, ['TRICEPS']),
    ]);

    expect(result.status).toBe('READY');
    expect(result.totals).toEqual([
      { muscleGroup: 'CHEST', directSets: 3, indirectSets: 0 },
      { muscleGroup: 'SHOULDERS', directSets: 0, indirectSets: 3 },
      { muscleGroup: 'TRICEPS', directSets: 2, indirectSets: 3 },
    ]);
  });

  it('credits a multi-primary exercise to each explicitly approved primary group', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Agachamento sumo', 4, ['QUADRICEPS', 'GLUTES'], ['HAMSTRINGS']),
    ]);

    expect(result.totals).toContainEqual({
      muscleGroup: 'QUADRICEPS',
      directSets: 4,
      indirectSets: 0,
    });
    expect(result.totals).toContainEqual({
      muscleGroup: 'GLUTES',
      directSets: 4,
      indirectSets: 0,
    });
    expect(result.totals).toContainEqual({
      muscleGroup: 'HAMSTRINGS',
      directSets: 0,
      indirectSets: 4,
    });
  });

  it('excludes cardio, mobility, stretching and functional work from resistance set volume', () => {
    const result = calculatePrescribedMuscleVolume([
      {
        exerciseName: 'Esteira',
        prescribedSets: null,
        classification: {
          category: 'CARDIO',
          primaryGroups: [],
          secondaryGroups: [],
          classificationBasis: 'COACH_APPROVED',
          reviewRequired: false,
        },
      },
    ]);

    expect(result.status).toBe('READY');
    expect(result.totals).toEqual([]);
    expect(result.excludedExerciseCount).toBe(1);
  });

  it('blocks the complete result when prescribed sets are missing or invalid', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Panturrilha', null, ['CALVES']),
      exercise('Leg press', 3, ['QUADRICEPS']),
    ]);

    expect(result.status).toBe('BLOCKED');
    expect(result.totals).toEqual([]);
    expect(result.blockReasons).toEqual([
      {
        exerciseName: 'Panturrilha',
        reason: MuscleVolumeBlockReason.INVALID_SET_COUNT,
      },
    ]);
  });

  it('blocks approved-but-unmapped exercises rather than guessing muscle groups', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Levantamento Terra', 3, []),
    ]);

    expect(result.status).toBe('BLOCKED');
    expect(result.blockReasons[0].reason).toBe(
      MuscleVolumeBlockReason.MISSING_MUSCLE_MAPPING,
    );
  });

  it('blocks classifications that are not explicitly approved', () => {
    const input = exercise('Supino', 3, ['CHEST']);
    input.classification = {
      ...input.classification,
      classificationBasis: 'COACH_RULE_PROPOSAL',
      reviewRequired: true,
    };

    const result = calculatePrescribedMuscleVolume([input]);
    expect(result.status).toBe('BLOCKED');
    expect(result.blockReasons[0].reason).toBe(
      MuscleVolumeBlockReason.UNAPPROVED_CLASSIFICATION,
    );
  });

  it('blocks FULL_BODY as an exercise-level muscle attribution', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Fullbody', 3, ['FULL_BODY']),
    ]);

    expect(result.status).toBe('BLOCKED');
    expect(result.blockReasons[0].reason).toBe(
      MuscleVolumeBlockReason.INVALID_MUSCLE_MAPPING,
    );
  });

  it('does not merge alternating/superset exercises into one set count', () => {
    const result = calculatePrescribedMuscleVolume([
      exercise('Leg press', 3, ['QUADRICEPS']),
      exercise('Panturrilha', 3, ['CALVES']),
    ]);

    expect(result.status).toBe('READY');
    expect(result.totals).toContainEqual({
      muscleGroup: 'QUADRICEPS',
      directSets: 3,
      indirectSets: 0,
    });
    expect(result.totals).toContainEqual({
      muscleGroup: 'CALVES',
      directSets: 3,
      indirectSets: 0,
    });
  });
});
