export const QUALIFICATION_FIELDS = [
  'goal',
  'modality',
  'experience',
  'frequency',
  'availability',
  'obstacle',
] as const;
export type QualificationField = (typeof QUALIFICATION_FIELDS)[number];
export type LeadQueue = 'HUMAN_REVIEW' | 'READY' | 'NURTURE';
export type LeadScoreBand = 'REVIEW' | 'READY' | 'IN_PROGRESS' | 'UNQUALIFIED';
export interface LeadScoringInput {
  status: string;
  source: string;
  qualificationData: unknown;
}
export interface LeadScore {
  score: number;
  band: LeadScoreBand;
  queue: LeadQueue;
  completedFields: number;
  totalFields: number;
  missingFields: QualificationField[];
  reason: string;
  policyVersion: 'qualification-completeness-v1';
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
export function calculateLeadScore(input: LeadScoringInput): LeadScore {
  const qualification = isRecord(input.qualificationData)
    ? input.qualificationData
    : {};
  const missingFields = QUALIFICATION_FIELDS.filter(
    (field) => !hasText(qualification[field]),
  );
  const completedFields = QUALIFICATION_FIELDS.length - missingFields.length;
  const score = Math.round(
    (completedFields / QUALIFICATION_FIELDS.length) * 100,
  );
  if (qualification.obstacle === 'HEALTH_REVIEW_REQUIRED')
    return {
      score,
      band: 'REVIEW',
      queue: 'HUMAN_REVIEW',
      completedFields,
      totalFields: QUALIFICATION_FIELDS.length,
      missingFields,
      reason:
        'Sinal de sa?de ou les?o exige avalia??o humana; n?o priorizar automaticamente.',
      policyVersion: 'qualification-completeness-v1',
    };
  if (input.status === 'CONVERTED')
    return {
      score: 100,
      band: 'READY',
      queue: 'READY',
      completedFields,
      totalFields: QUALIFICATION_FIELDS.length,
      missingFields,
      reason: 'Lead convertido; manter fora da fila de prospec??o.',
      policyVersion: 'qualification-completeness-v1',
    };
  if (input.source !== 'whatsapp' || completedFields === 0)
    return {
      score: 0,
      band: 'UNQUALIFIED',
      queue: 'NURTURE',
      completedFields,
      totalFields: QUALIFICATION_FIELDS.length,
      missingFields,
      reason:
        'Ainda n?o h? dados expl?citos suficientes de qualifica??o comercial.',
      policyVersion: 'qualification-completeness-v1',
    };
  const ready = missingFields.length === 0 && input.status === 'QUALIFIED';
  return {
    score,
    band: ready ? 'READY' : 'IN_PROGRESS',
    queue: ready ? 'READY' : 'NURTURE',
    completedFields,
    totalFields: QUALIFICATION_FIELDS.length,
    missingFields,
    reason: ready
      ? 'Qualifica??o comercial expl?cita conclu?da.'
      : 'Qualifica??o comercial incompleta; continuar coleta de dados.',
    policyVersion: 'qualification-completeness-v1',
  };
}
