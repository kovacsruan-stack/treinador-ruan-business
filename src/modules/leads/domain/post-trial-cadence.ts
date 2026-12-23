export const POST_TRIAL_TIME_ZONE = 'America/Sao_Paulo';

export type PostTrialStepCode =
  'POST_TRIAL_D1' | 'POST_TRIAL_D3' | 'POST_TRIAL_D7';

export interface PostTrialStep {
  code: PostTrialStepCode;
  offsetDays: number;
  scheduledAt: Date;
  note: string;
}

const STEP_DEFINITIONS: Array<Omit<PostTrialStep, 'scheduledAt'>> = [
  {
    code: 'POST_TRIAL_D1',
    offsetDays: 1,
    note: 'Pós-trial D+1: perguntar como foi o dia de trial MFIT, sem presumir uso ou conclusão e sem apresentar preço antes da conversa.',
  },
  {
    code: 'POST_TRIAL_D3',
    offsetDays: 3,
    note: 'Pós-trial D+3: retomar a conversa, tirar dúvidas e verificar interesse em continuar; parar se houver resposta, conversão, perda ou opt-out.',
  },
  {
    code: 'POST_TRIAL_D7',
    offsetDays: 7,
    note: 'Pós-trial D+7: última tentativa da cadência; encerrar sem insistência adicional se não houver resposta.',
  },
];

const TERMINAL_LEAD_STATUSES = new Set(['CONVERTED', 'LOST']);

export interface PostTrialEligibilityInput {
  status: string;
  marketingConsentAt: Date | null;
  marketingRevoked: boolean;
}

export type PostTrialEligibility =
  | { eligible: true; reason: null }
  | {
      eligible: false;
      reason:
        'TERMINAL_STATUS' | 'MISSING_MARKETING_CONSENT' | 'MARKETING_REVOKED';
    };

export function evaluatePostTrialEligibility(
  input: PostTrialEligibilityInput,
): PostTrialEligibility {
  if (TERMINAL_LEAD_STATUSES.has(input.status)) {
    return { eligible: false, reason: 'TERMINAL_STATUS' };
  }
  if (input.marketingRevoked) {
    return { eligible: false, reason: 'MARKETING_REVOKED' };
  }
  if (!input.marketingConsentAt) {
    return { eligible: false, reason: 'MISSING_MARKETING_CONSENT' };
  }
  return { eligible: true, reason: null };
}

function saoPauloDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: POST_TRIAL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function saoPauloHour(date: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: POST_TRIAL_TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(date),
  );
}

/** 10:00 em America/Sao_Paulo; domingo é movido para segunda-feira. */
function scheduledAtForOffset(trialStartedAt: Date, offsetDays: number): Date {
  const { year, month, day } = saoPauloDateParts(trialStartedAt);
  let targetDay = day + offsetDays;
  const weekday = new Date(Date.UTC(year, month - 1, targetDay)).getUTCDay();
  if (weekday === 0) targetDay += 1;

  let scheduledAt = new Date(Date.UTC(year, month - 1, targetDay, 13, 0, 0, 0));
  const hourDifference = 10 - saoPauloHour(scheduledAt);
  if (hourDifference !== 0) {
    scheduledAt = new Date(
      scheduledAt.getTime() + hourDifference * 60 * 60 * 1000,
    );
  }
  return scheduledAt;
}

export function buildPostTrialCadence(trialStartedAt: Date): PostTrialStep[] {
  if (Number.isNaN(trialStartedAt.getTime())) {
    throw new Error('trialStartedAt inválido');
  }
  return STEP_DEFINITIONS.map((step) => ({
    ...step,
    scheduledAt: scheduledAtForOffset(trialStartedAt, step.offsetDays),
  }));
}

export function postTrialIdempotencyKey(
  leadId: string,
  trialStartedAt: Date,
  code: PostTrialStepCode,
): string {
  return `post-trial:${leadId}:${trialStartedAt.toISOString()}:${code}`;
}
