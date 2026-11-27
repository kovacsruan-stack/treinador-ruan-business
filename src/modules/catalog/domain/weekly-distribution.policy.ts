import { TrainingSplit } from './catalog.types';
import {
  getProtocolSessionMuscleMap,
  hasCompleteProtocolSessionMapping,
  MuscleGroup,
} from './protocol-session-muscle-map';

export const MIN_DISTRIBUTION_TRAINING_DAYS = 2;
export const MAX_DISTRIBUTION_TRAINING_DAYS = 6;
export const FULL_BODY_MIN_REST_DAYS = 1;
export const FULL_BODY_MAX_WEEKLY_SESSIONS = 4;
export const FULL_BODY_RECOVERY_INSTRUCTION =
  'Mantenha pelo menos 1 dia completo de descanso entre sessões Fullbody. Não realize treinos em dias consecutivos.';

export enum WeeklyDistributionStatus {
  BLOCKED = 'BLOCKED',
  REVIEW_REQUIRED = 'REVIEW_REQUIRED',
  APPROVED_WITH_RESTRICTIONS = 'APPROVED_WITH_RESTRICTIONS',
}

export enum WeeklyDistributionReason {
  FULL_BODY_RECOVERY_POLICY_APPROVED = 'FULL_BODY_RECOVERY_POLICY_APPROVED',
  SESSION_MUSCLE_GROUP_MAPPING_REQUIRES_REVIEW = 'SESSION_MUSCLE_GROUP_MAPPING_REQUIRES_REVIEW',
  PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW = 'PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW',
  SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW = 'SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW',
  FULL_BODY_SESSION_REQUIRES_COACH_REVIEW = 'FULL_BODY_SESSION_REQUIRES_COACH_REVIEW',
  RECOVERY_POLICY_REQUIRES_COACH_APPROVAL = 'RECOVERY_POLICY_REQUIRES_COACH_APPROVAL',
}

export interface WeeklyDistributionInput {
  protocolCode?: string;
  trainingSplit: TrainingSplit;
  sessionCount: number;
  trainingDays: number;
}

export interface WeeklyDistributionDecision {
  status: WeeklyDistributionStatus;
  reason: WeeklyDistributionReason;
  trainingDays: number;
  sessionCount: number;
  maxWeeklySessions?: number;
  recoveryInstruction?: string;
  /** Groups mapped as primary in both adjacent sessions. */
  overlappingGroups?: readonly MuscleGroup[];
  /** Groups present in both sessions but secondary in at least one. */
  secondaryOverlapGroups?: readonly MuscleGroup[];
  /** Indicates a broad Fullbody session in an adjacent transition. */
  fullBodySessionOverlap?: boolean;
  schedule: null;
}

export function evaluateWeeklyDistribution(
  input: WeeklyDistributionInput,
): WeeklyDistributionDecision {
  assertValidInput(input);

  if (input.trainingSplit === TrainingSplit.FULL_BODY) {
    return {
      status: WeeklyDistributionStatus.APPROVED_WITH_RESTRICTIONS,
      reason: WeeklyDistributionReason.FULL_BODY_RECOVERY_POLICY_APPROVED,
      trainingDays: input.trainingDays,
      sessionCount: input.sessionCount,
      maxWeeklySessions: Math.min(
        input.trainingDays,
        FULL_BODY_MAX_WEEKLY_SESSIONS,
      ),
      recoveryInstruction: FULL_BODY_RECOVERY_INSTRUCTION,
      schedule: null,
    };
  }

  if (
    !input.protocolCode ||
    !hasCompleteProtocolSessionMapping(input.protocolCode, input.sessionCount)
  ) {
    return {
      status: WeeklyDistributionStatus.REVIEW_REQUIRED,
      reason:
        WeeklyDistributionReason.SESSION_MUSCLE_GROUP_MAPPING_REQUIRES_REVIEW,
      trainingDays: input.trainingDays,
      sessionCount: input.sessionCount,
      schedule: null,
    };
  }

  const overlaps = getAdjacentSessionOverlaps(input.protocolCode);
  const reason = overlaps.fullBodySessionOverlap
    ? WeeklyDistributionReason.FULL_BODY_SESSION_REQUIRES_COACH_REVIEW
    : overlaps.primary.length > 0
      ? WeeklyDistributionReason.PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW
      : overlaps.secondary.length > 0
        ? WeeklyDistributionReason.SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW
        : WeeklyDistributionReason.RECOVERY_POLICY_REQUIRES_COACH_APPROVAL;

  return {
    status: WeeklyDistributionStatus.REVIEW_REQUIRED,
    reason,
    trainingDays: input.trainingDays,
    sessionCount: input.sessionCount,
    ...(overlaps.primary.length > 0
      ? { overlappingGroups: overlaps.primary }
      : {}),
    ...(overlaps.secondary.length > 0
      ? { secondaryOverlapGroups: overlaps.secondary }
      : {}),
    ...(overlaps.fullBodySessionOverlap
      ? { fullBodySessionOverlap: true }
      : {}),
    schedule: null,
  };
}

function getAdjacentSessionOverlaps(protocolCode: string): {
  primary: MuscleGroup[];
  secondary: MuscleGroup[];
  fullBodySessionOverlap: boolean;
} {
  const protocol = getProtocolSessionMuscleMap(protocolCode);
  if (!protocol) {
    return { primary: [], secondary: [], fullBodySessionOverlap: false };
  }

  const primary = new Set<MuscleGroup>();
  const secondary = new Set<MuscleGroup>();
  let fullBodySessionOverlap = false;
  const sessions = protocol.sessions;

  // Review the complete repeating cycle, including its final-to-first edge.
  for (let index = 0; index < sessions.length; index += 1) {
    const currentSession = sessions[index];
    const nextSession = sessions[(index + 1) % sessions.length];

    const currentHasFullBody =
      currentSession.primaryGroups.includes('FULL_BODY') ||
      currentSession.secondaryGroups.includes('FULL_BODY');
    const nextHasFullBody =
      nextSession.primaryGroups.includes('FULL_BODY') ||
      nextSession.secondaryGroups.includes('FULL_BODY');

    if (currentHasFullBody || nextHasFullBody) {
      fullBodySessionOverlap = true;
      continue;
    }

    const currentPrimary = new Set(currentSession.primaryGroups);
    const nextPrimary = new Set(nextSession.primaryGroups);
    const currentAll = new Set<MuscleGroup>([
      ...currentSession.primaryGroups,
      ...currentSession.secondaryGroups,
    ]);
    const nextAll = new Set<MuscleGroup>([
      ...nextSession.primaryGroups,
      ...nextSession.secondaryGroups,
    ]);

    for (const group of currentAll) {
      if (!nextAll.has(group)) continue;

      if (currentPrimary.has(group) || nextPrimary.has(group)) {
        primary.add(group);
      } else {
        secondary.add(group);
      }
    }
  }

  return {
    primary: [...primary].sort(),
    secondary: [...secondary].sort(),
    fullBodySessionOverlap,
  };
}

function assertValidInput(input: WeeklyDistributionInput): void {
  if (
    !Number.isInteger(input.sessionCount) ||
    input.sessionCount < 1 ||
    input.sessionCount > 5
  ) {
    throw new TypeError(
      'A quantidade de sessões deve ser um inteiro entre 1 e 5.',
    );
  }
  if (
    !Number.isInteger(input.trainingDays) ||
    input.trainingDays < MIN_DISTRIBUTION_TRAINING_DAYS ||
    input.trainingDays > MAX_DISTRIBUTION_TRAINING_DAYS
  ) {
    throw new TypeError('Dias de treino devem estar entre 2 e 6.');
  }
  if (
    input.trainingSplit === TrainingSplit.FULL_BODY &&
    input.sessionCount !== 1
  ) {
    throw new TypeError(
      'Protocolos Fullbody devem declarar exatamente uma sessão distinta.',
    );
  }
  if (
    input.trainingSplit !== TrainingSplit.FULL_BODY &&
    input.sessionCount === 1
  ) {
    throw new TypeError(
      'Protocolos divididos devem declarar ao menos duas sessões distintas.',
    );
  }
}
