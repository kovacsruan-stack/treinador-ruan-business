export type ExerciseCategory =
  | 'RESISTANCE'
  | 'CORE'
  | 'CARDIO'
  | 'MOBILITY'
  | 'STRETCHING'
  | 'FUNCTIONAL';

export interface ExerciseMuscleClassification {
  sourceName: string;
  category: ExerciseCategory;
  primaryGroups: readonly import('./protocol-session-muscle-map').MuscleGroup[];
  secondaryGroups: readonly import('./protocol-session-muscle-map').MuscleGroup[];
  classificationBasis: 'COACH_RULE_PROPOSAL' | 'COACH_APPROVED';
  reviewRequired: boolean;
}

/**
 * Coach-approved exercise taxonomy based on the 16 source PDFs and trainer approval recorded on 2026-11-26.
 * Approval covers recorded categories and muscle groups only; it does not define set-volume weights, intensity, recovery, or auto-scheduling rules.
 * Exercises whose source description does not identify a safe muscle mapping remain approved with empty muscle groups.
 */
const resistance = (
  sourceName: string,
  primaryGroups: ExerciseMuscleClassification['primaryGroups'],
  secondaryGroups: ExerciseMuscleClassification['secondaryGroups'] = [],
): ExerciseMuscleClassification => ({
  sourceName,
  category: 'RESISTANCE',
  primaryGroups,
  secondaryGroups,
  classificationBasis: 'COACH_APPROVED',
  reviewRequired: false,
});

const coachApprovedResistance = (
  sourceName: string,
  primaryGroups: ExerciseMuscleClassification['primaryGroups'],
  secondaryGroups: ExerciseMuscleClassification['secondaryGroups'] = [],
): ExerciseMuscleClassification => ({
  ...resistance(sourceName, primaryGroups, secondaryGroups),
  classificationBasis: 'COACH_APPROVED',
  reviewRequired: false,
});

const core = (sourceName: string): ExerciseMuscleClassification => ({
  sourceName,
  category: 'CORE',
  primaryGroups: ['CORE'],
  secondaryGroups: [],
  classificationBasis: 'COACH_APPROVED',
  reviewRequired: false,
});

const conditioning = (
  sourceName: string,
  category: 'CARDIO' | 'FUNCTIONAL' | 'MOBILITY' | 'STRETCHING',
): ExerciseMuscleClassification => ({
  sourceName,
  category,
  primaryGroups: [],
  secondaryGroups: [],
  classificationBasis: 'COACH_APPROVED',
  reviewRequired: false,
});

export const EXERCISE_MUSCLE_TAXONOMY: readonly ExerciseMuscleClassification[] =
  [
    resistance(
      'Supino Máquina (Pegada Pronada)',
      ['CHEST'],
      ['TRICEPS', 'SHOULDERS'],
    ),
    resistance(
      'Supino Inclinado com Halteres',
      ['CHEST'],
      ['TRICEPS', 'SHOULDERS'],
    ),
    resistance('Supino Reto com Halteres', ['CHEST'], ['TRICEPS', 'SHOULDERS']),
    resistance(
      'Supino Reto com Barra Reta',
      ['CHEST'],
      ['TRICEPS', 'SHOULDERS'],
    ),
    resistance('Crucifixo com Halteres', ['CHEST']),
    resistance('Crucifixo na Polia Média', ['CHEST']),
    resistance('Flexão de Braços', ['CHEST'], ['TRICEPS', 'SHOULDERS', 'CORE']),
    resistance(
      'Flexão de Braço (Pegada Fechada)',
      ['TRICEPS'],
      ['CHEST', 'SHOULDERS'],
    ),
    resistance('Tríceps Invertido na Polia com Barra', ['TRICEPS']),
    resistance('Tríceps Francês com Halteres', ['TRICEPS']),
    resistance('Tríceps Coice com Halteres', ['TRICEPS']),
    resistance(
      'Tríceps Paralelas no Gráviton',
      ['TRICEPS'],
      ['CHEST', 'SHOULDERS'],
    ),
    resistance('Tríceps Unilateral na Polia Alta (Pegada Neutra)', ['TRICEPS']),
    resistance(
      'Tríceps Mergulho na Cadeira',
      ['TRICEPS'],
      ['CHEST', 'SHOULDERS'],
    ),
    resistance('Tríceps na parede', ['TRICEPS'], ['CHEST', 'SHOULDERS']),
    resistance('Puxada Aberta Barra reta', ['BACK'], ['BICEPS', 'TRAPEZIUS']),
    resistance('Puxada Fechada barra reta', ['BACK'], ['BICEPS']),
    resistance('Puxada Neutra triângulo', ['BACK'], ['BICEPS']),
    resistance('Pulldown Barra Aberta', ['BACK'], ['BICEPS']),
    resistance(
      'Remada Máquina (Pegada Neutra)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    resistance(
      'Remada Baixa na Polia Baixa (Pegada Supinada)',
      ['BACK'],
      ['BICEPS'],
    ),
    resistance(
      'Remada Unilateral com Halteres no Banco Inclinado (Serrote)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    resistance(
      'Remada Curvada com Barra Reta (Pegada Pronada)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    resistance(
      'Remada Curvada com Carga (Pegada Neutra)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    resistance('Pullover na Cadeira com Carga', ['BACK'], ['CHEST']),
    resistance('Rosca Direta com Halteres', ['BICEPS']),
    resistance('Rosca Direta na Polia (Barra Reta)', ['BICEPS']),
    resistance('Rosca Martelo com Halteres', ['BICEPS']),
    resistance('Rosca Martelo Alternada com Halteres', ['BICEPS']),
    resistance('Rosca Direta 21 na Polia Baixa', ['BICEPS']),
    resistance('Rosca Direta 21 com Halteres', ['BICEPS']),
    resistance('Rosca Concentrada', ['BICEPS']),
    resistance(
      'Desenvolvimento com Halteres Sentado',
      ['SHOULDERS'],
      ['TRICEPS'],
    ),
    resistance('Desenvolvimento Arnold Sentado', ['SHOULDERS'], ['TRICEPS']),
    resistance('Desenvolvimento Barra Reta', ['SHOULDERS'], ['TRICEPS']),
    resistance('Elevação Lateral com Halteres', ['SHOULDERS']),
    resistance('Elevação Frontal com Halteres', ['SHOULDERS'], ['CHEST']),
    resistance('Elevação Frontal na Polia com Corda', ['SHOULDERS']),
    resistance('Elevação Lateral Sentado com Halteres', ['SHOULDERS']),
    resistance('Face Pull', ['SHOULDERS'], ['TRAPEZIUS', 'BACK']),
    resistance('Crucifixo Inverso no Banco Inclinado', ['SHOULDERS'], ['BACK']),
    resistance('Encolhimento de Ombros com Barra na Polia', ['TRAPEZIUS']),
    resistance('Encolhimento de Ombros com Halteres', ['TRAPEZIUS']),
    coachApprovedResistance(
      'Remada Alta na Polia Baixa com Barra Reta',
      ['SHOULDERS', 'TRAPEZIUS'],
      ['BICEPS'],
    ),
    resistance(
      'Agachamento Livre',
      ['QUADRICEPS'],
      ['GLUTES', 'HAMSTRINGS', 'CORE'],
    ),
    resistance(
      'Agachamento Livre com Barra',
      ['QUADRICEPS'],
      ['GLUTES', 'HAMSTRINGS', 'CORE'],
    ),
    resistance(
      'Agachamento Sumô com Barra',
      ['QUADRICEPS', 'GLUTES'],
      ['HAMSTRINGS'],
    ),
    resistance(
      'Agachamento Búlgaro',
      ['QUADRICEPS', 'GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    resistance(
      'Agachamento com Desenvolvimento com Halteres',
      ['QUADRICEPS', 'SHOULDERS'],
      ['GLUTES', 'TRICEPS', 'CORE'],
    ),
    resistance(
      'Leg Press Horizontal',
      ['QUADRICEPS'],
      ['GLUTES', 'HAMSTRINGS'],
    ),
    resistance('Leg Press 45', ['QUADRICEPS'], ['GLUTES', 'HAMSTRINGS']),
    resistance('Cadeira Extensora', ['QUADRICEPS']),
    resistance('Cadeira Extensora Unilateral', ['QUADRICEPS']),
    resistance('Cadeira Flexora', ['HAMSTRINGS']),
    resistance('Cadeira Flexora Unilateral', ['HAMSTRINGS']),
    resistance('Flexão de Joelhos com Caneleiras', ['HAMSTRINGS']),
    resistance(
      'Stiff com Halteres',
      ['HAMSTRINGS', 'GLUTES'],
      ['BACK', 'CORE'],
    ),
    resistance(
      'Stiff na Polia (Pés Apoiados na Anilha)',
      ['HAMSTRINGS', 'GLUTES'],
      ['BACK', 'CORE'],
    ),
    resistance('Stiff com Carga', ['HAMSTRINGS', 'GLUTES'], ['BACK', 'CORE']),
    resistance('Elevação de Quadril', ['GLUTES'], ['HAMSTRINGS', 'CORE']),
    resistance(
      'Elevação de Quadril Unilateral',
      ['GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    resistance('Abdução de Quadril Máquina', ['GLUTES']),
    resistance(
      'Passada com Halteres',
      ['QUADRICEPS', 'GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    resistance(
      'Passada em Avanço com Halteres',
      ['QUADRICEPS', 'GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    resistance('Afundo', ['QUADRICEPS', 'GLUTES'], ['HAMSTRINGS', 'CORE']),
    resistance(
      'Afundo Alternado com Salto',
      ['QUADRICEPS', 'GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    resistance('Panturrilha no Step', ['CALVES']),
    resistance('Panturrilha no Leg Press Horizontal', ['CALVES']),
    resistance('Panturrilha no Leg Press 45', ['CALVES']),
    resistance('Panturrilha inclinada na parede', ['CALVES']),
    core('Abdominal Prancha Isométrica'),
    core('Abdominal Supra Solo'),
    core('Abdominal Infra com as Pernas Flexionadas'),
    core('Abdominal Canivete Alternado'),
    core('Abdominal Oblíquo pernas elevada'),
    core('Abdominal Oblíquo Alternado'),
    core('Abdominal Bicicleta'),
    core('Abdominal Dead Bug'),
    core('Abdominal Escalador'),
    core('Abdominal com Rodinha Solo com Apoio'),
    core('Abdominal Tesoura'),
    core('Abdominal Oblíquo Barra Fixa'),
    core('Abdominal Infra Paralelas com Pernas Estendidas'),
    core('Pallof Press'),
    core('Prancha Invertida'),
    core('Prancha Isométrica Lateral Baixa'),
    core('Prancha Dinâmica'),
    conditioning('Esteira com inclinação', 'CARDIO'),
    conditioning('Esteira Sprint', 'CARDIO'),
    conditioning('Corrida Estacionária', 'CARDIO'),
    conditioning('Corda Naval Unilateral', 'FUNCTIONAL'),
    conditioning('Burpee', 'FUNCTIONAL'),
    conditioning('Swing Kettlebell', 'FUNCTIONAL'),
    conditioning('Mobilidade de Ombro I', 'MOBILITY'),
    conditioning('Mobilidade de Escápula I', 'MOBILITY'),
    conditioning('Mobilidade de Escápula IX', 'MOBILITY'),
    conditioning('Mobilidade de Quadril Dinâmico', 'MOBILITY'),
    conditioning('Alongamento de Peitoral Espaldar', 'STRETCHING'),
    conditioning('Alongamento Dorsal Espaldar II', 'STRETCHING'),
    conditioning('Alongamento de Quadríceps I', 'STRETCHING'),
    conditioning('Alongamento de Posterior I', 'STRETCHING'),
    conditioning('Alongamento de Peitoral e Ombros', 'STRETCHING'),
    conditioning('Alongamento de Dorsais I', 'STRETCHING'),
    conditioning('Alongamento de Ombros', 'STRETCHING'),

    // Source-backed names missing from the first taxonomy pass.
    resistance(
      'Remada Baixa na Polia Baixa (Pegada Neutra)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    core('Abdominal Oblíquo Unilateral'),
    resistance('Rosca Alternada Banco Inclinado', ['BICEPS']),
    coachApprovedResistance(
      'Remada Alta na Polia Baixa com Corda',
      ['SHOULDERS', 'TRAPEZIUS'],
      ['BICEPS'],
    ),
    resistance(
      'Elevação de Quadril apoiando banco nas costas',
      ['GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    core('Perdigueiro Alternado'),
    resistance('Rosca Direta Barra Reta', ['BICEPS']),
    // The PDF does not specify deadlift stance/variation; do not infer volume groups.
    resistance('Levantamento Terra', [], []),
    resistance(
      'Agachamento Isométrico na Parede',
      ['QUADRICEPS'],
      ['GLUTES', 'CORE'],
    ),
    resistance('Tríceps na Polia com Barra Reta', ['TRICEPS']),
    resistance(
      'Remada Curvada com Halteres (Pegada Neutra)',
      ['BACK'],
      ['BICEPS', 'TRAPEZIUS'],
    ),
    resistance(
      'Ativação de Glúteo com Elevação Pélvica',
      ['GLUTES'],
      ['HAMSTRINGS', 'CORE'],
    ),
    // "Remada alta com carga" has no implement or execution detail in the source.
    resistance('Remada Alta com Carga', [], []),
    resistance('Rosca Direta', ['BICEPS']),
    resistance('Rosca Direta Unilateral', ['BICEPS']),
    resistance('Elevação Frontal com Carga', ['SHOULDERS']),
    resistance('Elevação Lateral com Carga', ['SHOULDERS']),
    resistance('Desenvolvimento com Carga', ['SHOULDERS'], ['TRICEPS']),
  ] as const;

export function getExerciseMuscleClassification(
  sourceName: string,
): ExerciseMuscleClassification | null {
  const normalized = normalizeExerciseName(sourceName);
  return (
    EXERCISE_MUSCLE_TAXONOMY.find(
      (exercise) => normalizeExerciseName(exercise.sourceName) === normalized,
    ) ?? null
  );
}

function normalizeExerciseName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
