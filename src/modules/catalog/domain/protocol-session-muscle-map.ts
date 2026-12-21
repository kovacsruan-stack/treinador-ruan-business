import { TrainingSplit } from './catalog.types';

export type MuscleGroup =
  | 'CHEST'
  | 'TRICEPS'
  | 'SHOULDERS'
  | 'BACK'
  | 'BICEPS'
  | 'TRAPEZIUS'
  | 'QUADRICEPS'
  | 'HAMSTRINGS'
  | 'GLUTES'
  | 'CALVES'
  | 'CORE'
  | 'FULL_BODY';

export interface ProtocolSessionMuscleMap {
  label: string;
  primaryGroups: readonly MuscleGroup[];
  secondaryGroups: readonly MuscleGroup[];
  evidence: {
    sourceUrl: string;
    page: number;
    basis: 'PDF_EXERCISE_INVENTORY';
  };
  reviewRequired: boolean;
}

export interface ProtocolSessionMap {
  protocolCode: string;
  trainingSplit: TrainingSplit;
  sessions: readonly ProtocolSessionMuscleMap[];
  sourceOrder: number;
}

/**
 * Group coverage is derived from the exercises listed on each source PDF page.
 * Exercise-level synergists live in the separate proposed taxonomy and remain
 * subject to coach review; no volume is inferred from the split label alone.
 */
const SOURCE_ROOT = 'https://secureupload.mfitpersonal.com.br';

export const PROTOCOL_SESSION_MUSCLE_MAPS: readonly ProtocolSessionMap[] = [
  {
    protocolCode: 'EMG-001',
    trainingSplit: TrainingSplit.ABC,
    sourceOrder: 1,
    sessions: [
      {
        label: 'A - Peito + Tríceps + Ombro',
        primaryGroups: ['CHEST', 'TRICEPS', 'SHOULDERS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085545/client/0/workout/c1edjcmqzkv.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Costas + Bíceps + Trapézio',
        primaryGroups: ['BACK', 'BICEPS', 'TRAPEZIUS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085545/client/0/workout/c1edjcmqzkv.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085545/client/0/workout/c1edjcmqzkv.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'EMG-002',
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sourceOrder: 2,
    sessions: [
      {
        label: 'Anteriores',
        primaryGroups: ['QUADRICEPS', 'CHEST', 'SHOULDERS', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085561/client/0/workout/9ny0asjzr3b.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'Posteriores',
        primaryGroups: ['HAMSTRINGS', 'GLUTES', 'BACK', 'TRICEPS', 'TRAPEZIUS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085561/client/0/workout/9ny0asjzr3b.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'EMG-003',
    trainingSplit: TrainingSplit.FULL_BODY,
    sourceOrder: 3,
    sessions: [
      {
        label: 'Fullbody',
        primaryGroups: ['FULL_BODY'],
        secondaryGroups: [],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085580/client/0/workout/lnncqntrljm.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-001',
    trainingSplit: TrainingSplit.ABC,
    sourceOrder: 4,
    sessions: [
      {
        label: 'A - Peito + Tríceps + Ombro',
        primaryGroups: ['CHEST', 'TRICEPS', 'SHOULDERS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085686/client/0/workout/tzjdsmjybbb.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085686/client/0/workout/tzjdsmjybbb.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Costas + Bíceps + Trapézio',
        primaryGroups: ['BACK', 'BICEPS', 'TRAPEZIUS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085686/client/0/workout/tzjdsmjybbb.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-002',
    trainingSplit: TrainingSplit.ABCD,
    sourceOrder: 5,
    sessions: [
      {
        label: 'A - Peito + Tríceps',
        primaryGroups: ['CHEST', 'TRICEPS'],
        secondaryGroups: ['SHOULDERS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085727/client/0/workout/fuy3l1l39yt.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Costas + Bíceps',
        primaryGroups: ['BACK', 'BICEPS'],
        secondaryGroups: ['TRAPEZIUS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085727/client/0/workout/fuy3l1l39yt.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Ombro + Trapézio',
        primaryGroups: ['SHOULDERS', 'TRAPEZIUS'],
        secondaryGroups: ['TRICEPS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085727/client/0/workout/fuy3l1l39yt.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'D - Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085727/client/0/workout/fuy3l1l39yt.pdf`,
          page: 4,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-003',
    trainingSplit: TrainingSplit.ABCDE,
    sourceOrder: 6,
    sessions: [
      {
        label: 'A - Peito',
        primaryGroups: ['CHEST'],
        secondaryGroups: ['TRICEPS', 'SHOULDERS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085931/client/0/workout/ubsqgk4nm3.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085931/client/0/workout/ubsqgk4nm3.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Costas',
        primaryGroups: ['BACK'],
        secondaryGroups: ['BICEPS', 'TRAPEZIUS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085931/client/0/workout/ubsqgk4nm3.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'D - Ombro + Trapézio',
        primaryGroups: ['SHOULDERS', 'TRAPEZIUS'],
        secondaryGroups: ['TRICEPS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085931/client/0/workout/ubsqgk4nm3.pdf`,
          page: 4,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'E - Bíceps + Tríceps',
        primaryGroups: ['BICEPS', 'TRICEPS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085931/client/0/workout/ubsqgk4nm3.pdf`,
          page: 5,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-004',
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sourceOrder: 7,
    sessions: [
      {
        label: 'Anteriores',
        primaryGroups: ['QUADRICEPS', 'CHEST', 'SHOULDERS', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085804/client/0/workout/0u91esi4dbs.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'Posteriores',
        primaryGroups: ['HAMSTRINGS', 'GLUTES', 'BACK', 'TRAPEZIUS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085804/client/0/workout/0u91esi4dbs.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-005',
    trainingSplit: TrainingSplit.FULL_BODY,
    sourceOrder: 8,
    sessions: [
      {
        label: 'Fullbody',
        primaryGroups: ['FULL_BODY'],
        secondaryGroups: [],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085842/client/0/workout/qpj58qaslhn.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-006',
    trainingSplit: TrainingSplit.UPPER_LOWER,
    sourceOrder: 9,
    sessions: [
      {
        label: 'Superiores',
        primaryGroups: ['CHEST', 'BACK', 'BICEPS', 'TRICEPS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085889/client/0/workout/718ban9r1sj.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'CALVES'],
        secondaryGroups: ['GLUTES', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085889/client/0/workout/718ban9r1sj.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-007',
    trainingSplit: TrainingSplit.ABC,
    sourceOrder: 10,
    sessions: [
      {
        label: 'A - Peito + Tríceps + Ombro',
        primaryGroups: ['CHEST', 'TRICEPS', 'SHOULDERS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085711/client/0/workout/oywkg9ah3rb.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Costas + Bíceps + Trapézio',
        primaryGroups: ['BACK', 'BICEPS', 'TRAPEZIUS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085711/client/0/workout/oywkg9ah3rb.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085711/client/0/workout/oywkg9ah3rb.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-008',
    trainingSplit: TrainingSplit.ABCD,
    sourceOrder: 11,
    sessions: [
      {
        label: 'A - Peito + Tríceps',
        primaryGroups: ['CHEST', 'TRICEPS'],
        secondaryGroups: ['SHOULDERS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085754/client/0/workout/e85pojbmkge.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Costas + Bíceps',
        primaryGroups: ['BACK', 'BICEPS'],
        secondaryGroups: ['TRAPEZIUS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085754/client/0/workout/e85pojbmkge.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Inferiores Anteriores + Ombro',
        primaryGroups: ['QUADRICEPS', 'SHOULDERS', 'CALVES'],
        secondaryGroups: ['GLUTES', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085754/client/0/workout/e85pojbmkge.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'D - Inferiores Posterior + Ombro',
        primaryGroups: ['HAMSTRINGS', 'GLUTES', 'SHOULDERS', 'TRAPEZIUS'],
        secondaryGroups: ['QUADRICEPS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085754/client/0/workout/e85pojbmkge.pdf`,
          page: 4,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },

  {
    protocolCode: 'HPA-009',
    trainingSplit: TrainingSplit.ABCDE,
    sourceOrder: 12,
    sessions: [
      {
        label: 'A - Inferiores: Glúteos e Quadríceps + Core',
        primaryGroups: ['GLUTES', 'QUADRICEPS', 'CORE'],
        secondaryGroups: ['HAMSTRINGS'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085957/client/0/workout/aqgqd5n1uw5.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Superiores: Peito e Tríceps + HIIT Curto',
        primaryGroups: ['CHEST', 'TRICEPS'],
        secondaryGroups: ['SHOULDERS'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085957/client/0/workout/aqgqd5n1uw5.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Superiores: Costas e Bíceps + Core',
        primaryGroups: ['BACK', 'BICEPS', 'CORE'],
        secondaryGroups: ['TRAPEZIUS'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085957/client/0/workout/aqgqd5n1uw5.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'D - Superiores: Ombros + Core + HIIT',
        primaryGroups: ['SHOULDERS', 'CORE'],
        secondaryGroups: ['TRAPEZIUS'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085957/client/0/workout/aqgqd5n1uw5.pdf`,
          page: 4,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'E - Full Body Funcional: Potência & Metabólico',
        primaryGroups: ['FULL_BODY'],
        secondaryGroups: [],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085957/client/0/workout/aqgqd5n1uw5.pdf`,
          page: 5,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-010',
    trainingSplit: TrainingSplit.ANTERIOR_POSTERIOR,
    sourceOrder: 13,
    sessions: [
      {
        label: 'Anteriores',
        primaryGroups: ['QUADRICEPS', 'CALVES', 'BICEPS', 'CHEST', 'SHOULDERS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085819/client/0/workout/fwtq8ggw4s.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'Posteriores',
        primaryGroups: ['HAMSTRINGS', 'GLUTES', 'BACK', 'TRAPEZIUS', 'TRICEPS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085819/client/0/workout/fwtq8ggw4s.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-011',
    trainingSplit: TrainingSplit.FULL_BODY,
    sourceOrder: 14,
    sessions: [
      {
        label: 'Fullbody',
        primaryGroups: ['FULL_BODY'],
        secondaryGroups: [],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085857/client/0/workout/0va25i903lm.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'HPA-012',
    trainingSplit: TrainingSplit.UPPER_LOWER,
    sourceOrder: 15,
    sessions: [
      {
        label: 'Superiores',
        primaryGroups: ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085907/client/0/workout/r4ekn6xcqq.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'Inferiores',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085907/client/0/workout/r4ekn6xcqq.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
  {
    protocolCode: 'CAS-001',
    trainingSplit: TrainingSplit.ABCDE,
    sourceOrder: 16,
    sessions: [
      {
        label: 'A - Pernas e Glúteos',
        primaryGroups: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085658/client/0/workout/qh4yjof0xsm.pdf`,
          page: 1,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'B - Peito e Tríceps',
        primaryGroups: ['CHEST', 'TRICEPS'],
        secondaryGroups: ['SHOULDERS'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085658/client/0/workout/qh4yjof0xsm.pdf`,
          page: 2,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'C - Costas e Bíceps',
        primaryGroups: ['BACK', 'BICEPS'],
        secondaryGroups: ['TRAPEZIUS', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085658/client/0/workout/qh4yjof0xsm.pdf`,
          page: 3,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'D - Pernas e Glúteos (ênfase em posterior)',
        primaryGroups: ['HAMSTRINGS', 'GLUTES'],
        secondaryGroups: ['QUADRICEPS', 'CALVES', 'CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085658/client/0/workout/qh4yjof0xsm.pdf`,
          page: 4,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
      {
        label: 'E - Ombro e Cardio',
        primaryGroups: ['SHOULDERS'],
        secondaryGroups: ['CORE'],
        evidence: {
          sourceUrl: `${SOURCE_ROOT}/41085658/client/0/workout/qh4yjof0xsm.pdf`,
          page: 5,
          basis: 'PDF_EXERCISE_INVENTORY',
        },
        reviewRequired: false,
      },
    ],
  },
] as const;

export function getProtocolSessionMuscleMap(
  protocolCode: string,
): ProtocolSessionMap | null {
  return (
    PROTOCOL_SESSION_MUSCLE_MAPS.find(
      (protocol) => protocol.protocolCode === protocolCode,
    ) ?? null
  );
}

export function hasCompleteProtocolSessionMapping(
  protocolCode: string,
  expectedSessionCount: number,
): boolean {
  const protocol = getProtocolSessionMuscleMap(protocolCode);
  return Boolean(
    protocol &&
      protocol.sessions.length === expectedSessionCount &&
      protocol.sessions.every(
        (session) =>
          session.primaryGroups.length > 0 && !session.reviewRequired,
      ),
  );
}
