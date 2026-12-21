import {
  getProtocolClassification,
  ProtocolTechnicalLevel,
} from '../../catalog/domain/protocol-classification';
import {
  evaluateWeeklyDistribution,
  WeeklyDistributionStatus,
} from '../../catalog/domain/weekly-distribution.policy';
import {
  EssentialTriageAnswers,
  toProtocolSelectionCriteria,
} from './essential-triage.policy';
type ProtocolObjective = 'WEIGHT_LOSS' | 'HYPERTROPHY' | 'CONDITIONING';
type TrainingLocation = 'GYM' | 'HOME';
type TrainingSplit =
  | 'ABC'
  | 'ABCD'
  | 'ABCDE'
  | 'FULL_BODY'
  | 'UPPER_LOWER'
  | 'ANTERIOR_POSTERIOR';
type TrainingMethod = 'TRADITIONAL' | 'CIRCUIT' | 'SUPERSET' | 'MIXED';
type PrescriptionProfile = 'ADAPTATION' | 'STANDARD' | 'ADVANCED_METHODS';

export interface EssentialProtocolCandidate {
  seriesId: string;
  objective: ProtocolObjective;
  trainingLocation: TrainingLocation;
  trainingSplit: TrainingSplit | null;
  trainingMethod: TrainingMethod;
  prescriptionProfile: PrescriptionProfile;
  legacyProtocol: {
    id: string;
    code: string;
    status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
    reviewStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
    objective: ProtocolObjective;
    trainingLocation: TrainingLocation;
    trainingSplit: TrainingSplit | null;
    trainingMethod: TrainingMethod;
    prescriptionProfile: PrescriptionProfile;
  } | null;
  versions: Array<{
    id: string;
    status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
    reviewStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
    isCurrent: boolean;
    mfitAccessUrl: string | null;
  }>;
  sessionMapApproved: boolean;
}

export type EssentialProtocolMatch =
  | {
      status: 'MATCHED';
      candidate: EssentialProtocolCandidate;
      protocolVersionId: string;
      protocolId: string;
      protocolCode: string;
      weeklySessionLimit: number;
      recoveryInstruction?: string;
    }
  | {
      status: 'AWAITING_REVIEW';
      reason: 'NO_ELIGIBLE_PROTOCOL' | 'AMBIGUOUS_PROTOCOL_MATCH';
    };

const ALLOWED_MFIT_HOSTS = new Set([
  'desafio.mfitpersonal.com.br',
  'secureupload.mfitpersonal.com.br',
]);
const ADAPTATION_TO_BEGINNER_PROTOCOL_CODES = new Set([
  'HPA-001',
  'HPA-002',
  'HPA-003',
  'HPA-004',
  'HPA-005',
  'HPA-006',
]);

function isExperienceCompatible(
  protocolCode: string,
  prescriptionProfile: PrescriptionProfile,
  requestedLevel: ProtocolTechnicalLevel | undefined,
  catalogLevel: ProtocolTechnicalLevel,
): boolean {
  if (
    ADAPTATION_TO_BEGINNER_PROTOCOL_CODES.has(protocolCode) &&
    prescriptionProfile === 'ADAPTATION'
  ) {
    return requestedLevel === ProtocolTechnicalLevel.BEGINNER;
  }
  return catalogLevel === requestedLevel;
}

function isSafeMfitUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      ALLOWED_MFIT_HOSTS.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      !url.port
    );
  } catch {
    return false;
  }
}

function isMetadataConsistent(candidate: EssentialProtocolCandidate): boolean {
  const protocol = candidate.legacyProtocol;
  if (
    !protocol ||
    protocol.status !== 'ACTIVE' ||
    protocol.reviewStatus !== 'APPROVED'
  ) {
    return false;
  }

  return (
    protocol.objective === candidate.objective &&
    protocol.trainingLocation === candidate.trainingLocation &&
    protocol.trainingSplit === candidate.trainingSplit &&
    protocol.trainingMethod === candidate.trainingMethod &&
    protocol.prescriptionProfile === candidate.prescriptionProfile
  );
}

export function matchEssentialProtocol(
  answers: EssentialTriageAnswers,
  candidates: readonly EssentialProtocolCandidate[],
): EssentialProtocolMatch {
  const rawCriteria = toProtocolSelectionCriteria(answers);
  const criteria = {
    ...rawCriteria,
    objective: String(rawCriteria.objective) as ProtocolObjective,
    trainingLocation: String(rawCriteria.trainingLocation) as TrainingLocation,
    trainingSplit: rawCriteria.trainingSplit
      ? (String(rawCriteria.trainingSplit) as TrainingSplit)
      : undefined,
  };
  const matches: Array<{
    candidate: EssentialProtocolCandidate;
    protocolVersionId: string;
    protocolId: string;
    protocolCode: string;
    weeklySessionLimit: number;
    recoveryInstruction?: string;
  }> = [];

  for (const candidate of candidates) {
    const protocol = candidate.legacyProtocol;
    if (!protocol || !isMetadataConsistent(candidate)) continue;
    if (
      candidate.objective !== criteria.objective ||
      candidate.trainingLocation !== criteria.trainingLocation ||
      (criteria.trainingSplit !== undefined &&
        candidate.trainingSplit !== criteria.trainingSplit)
    ) {
      continue;
    }

    const classification = getProtocolClassification(protocol.code);
    if (
      !classification ||
      !isExperienceCompatible(
        protocol.code,
        candidate.prescriptionProfile,
        criteria.technicalLevel,
        classification.technicalLevel,
      ) ||
      String(classification.trainingSplit) !== candidate.trainingSplit ||
      !candidate.sessionMapApproved
    ) {
      continue;
    }

    const publishedVersions = candidate.versions.filter(
      (version) =>
        version.status === 'PUBLISHED' &&
        version.reviewStatus === 'APPROVED' &&
        version.isCurrent &&
        isSafeMfitUrl(version.mfitAccessUrl),
    );
    if (publishedVersions.length !== 1 || !candidate.trainingSplit) continue;

    const distribution = evaluateWeeklyDistribution({
      protocolCode: protocol.code,
      trainingSplit:
        candidate.trainingSplit as import('../../catalog/domain/catalog.types').TrainingSplit,
      sessionCount: classification.sessionCount,
      trainingDays: answers.trainingDays,
    });
    if (
      distribution.status !==
        WeeklyDistributionStatus.APPROVED_WITH_RESTRICTIONS ||
      (distribution.maxWeeklySessions !== undefined &&
        answers.trainingDays > distribution.maxWeeklySessions)
    ) {
      continue;
    }

    matches.push({
      candidate,
      protocolVersionId: publishedVersions[0].id,
      protocolId: protocol.id,
      protocolCode: protocol.code,
      weeklySessionLimit:
        distribution.maxWeeklySessions ?? answers.trainingDays,
      ...(distribution.recoveryInstruction
        ? { recoveryInstruction: distribution.recoveryInstruction }
        : {}),
    });
  }

  if (matches.length === 0) {
    return { status: 'AWAITING_REVIEW', reason: 'NO_ELIGIBLE_PROTOCOL' };
  }
  if (matches.length !== 1) {
    return { status: 'AWAITING_REVIEW', reason: 'AMBIGUOUS_PROTOCOL_MATCH' };
  }

  return { status: 'MATCHED', ...matches[0] };
}
