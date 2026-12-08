import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  EXERCISE_MUSCLE_TAXONOMY,
  getExerciseMuscleClassification,
} from './exercise-muscle-taxonomy';

describe('exercise muscle taxonomy', () => {
  it('contains unique source exercise names', () => {
    const names = EXERCISE_MUSCLE_TAXONOMY.map((item) =>
      item.sourceName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('records explicit trainer approval for every catalogued exercise', () => {
    expect(EXERCISE_MUSCLE_TAXONOMY).toHaveLength(122);
    expect(
      EXERCISE_MUSCLE_TAXONOMY.every(
        (item) =>
          item.classificationBasis === 'COACH_APPROVED' && !item.reviewRequired,
      ),
    ).toBe(true);
  });

  it('records the two upright-row cable variants as explicitly coach-approved', () => {
    for (const sourceName of [
      'Remada Alta na Polia Baixa com Barra Reta',
      'Remada Alta na Polia Baixa com Corda',
    ]) {
      expect(getExerciseMuscleClassification(sourceName)).toMatchObject({
        category: 'RESISTANCE',
        primaryGroups: ['SHOULDERS', 'TRAPEZIUS'],
        secondaryGroups: ['BICEPS'],
        classificationBasis: 'COACH_APPROVED',
        reviewRequired: false,
      });
    }
  });

  it('distinguishes resistance, core, cardio, mobility and stretching entries', () => {
    const categories = new Set(
      EXERCISE_MUSCLE_TAXONOMY.map((item) => item.category),
    );
    expect(categories).toEqual(
      new Set([
        'RESISTANCE',
        'CORE',
        'CARDIO',
        'MOBILITY',
        'STRETCHING',
        'FUNCTIONAL',
      ]),
    );
  });

  it('resolves exercise names independent of accents and letter case', () => {
    expect(
      getExerciseMuscleClassification('supino maquina (pegada pronada)'),
    ).toMatchObject({
      primaryGroups: ['CHEST'],
      classificationBasis: 'COACH_APPROVED',
      reviewRequired: false,
    });
    expect(
      getExerciseMuscleClassification('ESTEIRA COM INCLINAÇÃO'),
    ).toMatchObject({ category: 'CARDIO', primaryGroups: [] });
  });

  it('covers source-backed exercise names absent from the initial taxonomy', () => {
    const sourceNames = [
      'Remada Baixa na Polia Baixa (Pegada Neutra)',
      'Abdominal Oblíquo Unilateral',
      'Rosca Alternada Banco Inclinado',
      // Approved separately in the dedicated coach-approval test.
      'Elevação de Quadril apoiando banco nas costas',
      'Perdigueiro Alternado',
      'Rosca Direta Barra Reta',
      'Levantamento Terra',
      'Agachamento Isométrico na Parede',
      'Tríceps na Polia com Barra Reta',
      'Remada Curvada com Halteres (Pegada Neutra)',
      'Ativação de Glúteo com Elevação Pélvica',
      'Remada Alta com Carga',
      'Rosca Direta',
      'Rosca Direta Unilateral',
      'Elevação Frontal com Carga',
      'Elevação Lateral com Carga',
      'Desenvolvimento com Carga',
    ];

    for (const sourceName of sourceNames) {
      expect(getExerciseMuscleClassification(sourceName)).toMatchObject({
        sourceName,
        reviewRequired: false,
        classificationBasis: 'COACH_APPROVED',
      });
    }
  });

  it('preserves empty muscle groups for ambiguous names despite coach approval', () => {
    for (const sourceName of ['Levantamento Terra', 'Remada Alta com Carga']) {
      expect(getExerciseMuscleClassification(sourceName)).toMatchObject({
        primaryGroups: [],
        secondaryGroups: [],
        classificationBasis: 'COACH_APPROVED',
        reviewRequired: false,
      });
    }
  });

  it('returns null for unknown exercises instead of guessing their muscles', () => {
    expect(
      getExerciseMuscleClassification('Exercício não catalogado'),
    ).toBeNull();
  });

  it('keeps all source inventory entries reconciled with coach-approved taxonomy', () => {
    const inventory = JSON.parse(
      readFileSync(
        resolve(process.cwd(), 'data/mfit-source/exercise-inventory.json'),
        'utf8',
      ),
    ) as {
      extractionStatus: string;
      summary: {
        protocolCount: number;
        sessionCount: number;
        exerciseEntryCount: number;
        uniqueExerciseNameCount: number;
        coachApprovedExerciseNameCount: number;
      };
      protocols: {
        sessions: {
          exercises: { sourceName: string; classificationStatus: string }[];
        }[];
      }[];
    };
    const entries = inventory.protocols.flatMap((protocol) =>
      protocol.sessions.flatMap((session) => session.exercises),
    );
    const uniqueNames = [...new Set(entries.map((entry) => entry.sourceName))];

    expect(inventory.extractionStatus).toBe('SOURCE_REVIEWED_COACH_APPROVED');
    expect(inventory.summary).toMatchObject({
      protocolCount: 16,
      sessionCount: 45,
      exerciseEntryCount: 455,
      uniqueExerciseNameCount: 122,
      coachApprovedExerciseNameCount: 122,
    });
    expect(entries).toHaveLength(455);
    expect(uniqueNames).toHaveLength(122);
    expect(
      entries.every((entry) => entry.classificationStatus === 'COACH_APPROVED'),
    ).toBe(true);
    expect(
      uniqueNames.every((sourceName) =>
        getExerciseMuscleClassification(sourceName),
      ),
    ).toBe(true);
  });
});
