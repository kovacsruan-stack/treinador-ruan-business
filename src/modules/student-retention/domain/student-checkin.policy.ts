import { hasPositiveHealthSignal } from '../../whatsapp-access/domain/health-signal.policy';

export type CheckInStatus =
  | 'SCHEDULED'
  | 'READY'
  | 'SENT'
  | 'RESPONDED'
  | 'COMPLETED'
  | 'CANCELED'
  | 'SKIPPED'
  | 'FAILED';

export type CheckInType =
  | 'DAY_7_ONBOARDING'
  | 'DAY_15_SATISFACTION'
  | 'DAY_30_RETENTION'
  | 'DAY_45_PROGRESS'
  | 'DAY_60_PROGRESS'
  | 'DAY_90_RENEWAL';

export type CheckInFeedbackCategory =
  | 'SATISFIED'
  | 'NEEDS_SUPPORT'
  | 'ACCESS_ISSUE'
  | 'TRAINING_QUESTION'
  | 'LOW_ENGAGEMENT'
  | 'DISSATISFIED'
  | 'REFUND_REQUEST'
  | 'CANCEL_REQUEST'
  | 'HUMAN_REQUEST'
  | 'UNKNOWN';

export interface CheckInConfig {
  type: CheckInType;
  offsetDays: number;
  title: string;
  description: string;
  agentRole: 'ONBOARDING' | 'SUPPORT' | 'RETENTION';
  enabledByDefault: boolean;
}

export const DEFAULT_CHECKIN_CONFIGS: readonly CheckInConfig[] = [
  {
    type: 'DAY_7_ONBOARDING',
    offsetDays: 7,
    title: 'Check-in de 7 Dias: Onboarding e Acesso',
    description:
      'Verifica acesso ao MFIT, entendimento do produto e primeiros passos no treino.',
    agentRole: 'ONBOARDING',
    enabledByDefault: true,
  },
  {
    type: 'DAY_15_SATISFACTION',
    offsetDays: 15,
    title: 'Check-in de 15 Dias: Adaptação e Dúvidas',
    description:
      'Identifica dificuldades práticas, dúvidas sobre exercícios e satisfação inicial.',
    agentRole: 'SUPPORT',
    enabledByDefault: true,
  },
  {
    type: 'DAY_30_RETENTION',
    offsetDays: 30,
    title: 'Check-in de 30 Dias: Avaliação de Experiência e Retenção',
    description:
      'Avalia experiência no primeiro mês, reduz risco de churn e apoia continuidade.',
    agentRole: 'RETENTION',
    enabledByDefault: true,
  },
  {
    type: 'DAY_45_PROGRESS',
    offsetDays: 45,
    title: 'Check-in de 45 Dias: Progresso e Consistência',
    description: 'Acompanha adesão e progresso da rotina.',
    agentRole: 'RETENTION',
    enabledByDefault: false,
  },
  {
    type: 'DAY_60_PROGRESS',
    offsetDays: 60,
    title: 'Check-in de 60 Dias: Consolidação',
    description: 'Verifica evolução e consolidação dos hábitos.',
    agentRole: 'RETENTION',
    enabledByDefault: false,
  },
  {
    type: 'DAY_90_RENEWAL',
    offsetDays: 90,
    title: 'Check-in de 90 Dias: Renovação ou Novo Ciclo',
    description: 'Avalia encerramento do ciclo e oportunidade de renovação.',
    agentRole: 'RETENTION',
    enabledByDefault: false,
  },
];

export function generateCheckInIdempotencyKey(
  journeyId: string,
  type: CheckInType,
): string {
  const cleanJourney = journeyId.trim().toLowerCase();
  return `checkin:${cleanJourney}:${type}`;
}

export function calculateCheckInDate(
  paidAt: Date,
  offsetDays: number,
  targetHourUtc = 14,
): Date {
  const scheduled = new Date(paidAt.getTime() + offsetDays * 86_400_000);
  scheduled.setUTCHours(targetHourUtc, 0, 0, 0);
  return scheduled;
}

export const VALID_STATUS_TRANSITIONS: Record<
  CheckInStatus,
  readonly CheckInStatus[]
> = {
  SCHEDULED: ['READY', 'CANCELED', 'SKIPPED', 'FAILED'],
  READY: ['SENT', 'CANCELED', 'SKIPPED', 'FAILED'],
  SENT: ['RESPONDED', 'COMPLETED', 'CANCELED', 'FAILED'],
  RESPONDED: ['COMPLETED', 'CANCELED'],
  COMPLETED: [],
  CANCELED: ['SCHEDULED'], // Allowed when rescheduling a canceled check-in
  SKIPPED: ['SCHEDULED'],
  FAILED: ['SCHEDULED', 'CANCELED'],
};

export function canTransitionCheckInStatus(
  current: CheckInStatus,
  next: CheckInStatus,
): boolean {
  if (current === next) return true;
  return VALID_STATUS_TRANSITIONS[current]?.includes(next) ?? false;
}

export interface FeedbackClassificationResult {
  category: CheckInFeedbackCategory;
  summary: string;
  requiresHumanReview: boolean;
  isClinicalSignal: boolean;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

/**
 * Classifies student feedback using deterministic rules combined with clinical health signal detection.
 * Enforces immediate human review on refund, cancel, clinical, or strong dissatisfaction signals.
 */
export function classifyCheckInFeedback(
  messageBody: string,
): FeedbackClassificationResult {
  const normalized = (messageBody ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  // 1. Clinical / Injury / Health Guard (LGPD Art. 11 & Physical Safety)
  const isClinical = hasPositiveHealthSignal(messageBody);
  if (isClinical) {
    return {
      category: 'NEEDS_SUPPORT',
      summary:
        'Sinal de dor, lesão ou condição clínica detectado. IA bloqueada e revisão humana obrigatória.',
      requiresHumanReview: true,
      isClinicalSignal: true,
      urgency: 'CRITICAL',
    };
  }

  // 2. Refund requests (Direito de arrependimento / chargeback risk)
  if (
    /\b(reembolso|reembolsar|estorno|estornar|devolver|devolucao|quero meu dinheiro|devolve o dinheiro|arrependi|arrependimento)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'REFUND_REQUEST',
      summary: 'Solicitação de reembolso ou estorno financeiro.',
      requiresHumanReview: true,
      isClinicalSignal: false,
      urgency: 'CRITICAL',
    };
  }

  // 3. Cancellation requests
  if (
    /\b(cancelar|cancelamento|cancela|desistir|desisto|nao quero mais|parar assinatura|parar plano|encerrar plano)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'CANCEL_REQUEST',
      summary: 'Solicitação ou intenção explícita de cancelamento do plano.',
      requiresHumanReview: true,
      isClinicalSignal: false,
      urgency: 'HIGH',
    };
  }

  // 4. Human handover request
  if (
    /\b(falar com (o )?ruan|falar com (um )?(atendente|humano|pessoa|suporte)|atendimento humano|pessoa de verdade|falar no privado)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'HUMAN_REQUEST',
      summary: 'Solicitação explícita de contato humano.',
      requiresHumanReview: true,
      isClinicalSignal: false,
      urgency: 'HIGH',
    };
  }

  // 5. Access issues (MFIT, login, link, app, password)
  if (
    /\b(nao consig(o|ui) (entrar|acessar|logar|abrir)|sem acesso|perdi (o )?acesso|senha errada|app (nao abre|travou|erro)|link (nao funciona|expirou)|cade o link|nao recebi (o )?(acesso|link|email))\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'ACCESS_ISSUE',
      summary:
        'Dificuldade técnica ou bloqueio de acesso ao aplicativo/treino.',
      requiresHumanReview: true,
      isClinicalSignal: false,
      urgency: 'HIGH',
    };
  }

  // 6. Dissatisfaction / Frustration
  if (
    /\b(nao gostei|muito ruim|pessimo|horrivel|decepcionad(o|a)|propaganda enganosa|odiei|nao valeu a pena|muito dificil|nao consigo fazer nada)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'DISSATISFIED',
      summary: 'Expressão de insatisfação com o produto ou experiência.',
      requiresHumanReview: true,
      isClinicalSignal: false,
      urgency: 'HIGH',
    };
  }

  // 7. Training technical questions
  if (
    /\b(duvida no treino|como faz (o|esse) exercicio|carga|peso|repetico(es|s)|series|postura|trocar exercicio|substituir|execucao|aquecimento|descanso)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'TRAINING_QUESTION',
      summary: 'Dúvida técnica sobre exercícios, séries ou execução.',
      requiresHumanReview: false,
      isClinicalSignal: false,
      urgency: 'MEDIUM',
    };
  }

  // 8. General support needs
  if (
    /\b(ajuda|preciso de ajuda|como funciona|nao entendi|pode me explicar|onde acho|duvida)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'NEEDS_SUPPORT',
      summary: 'Dúvida operacional ou solicitação geral de auxílio.',
      requiresHumanReview: false,
      isClinicalSignal: false,
      urgency: 'MEDIUM',
    };
  }

  // 9. Satisfaction / Positive engagement
  if (
    /\b(gostei|muito bom|top|excelente|otimo|adorando|treinando firme|foco|animad(o|a)|tudo certo|consegui|maravilha|parabens)\b/i.test(
      normalized,
    )
  ) {
    return {
      category: 'SATISFIED',
      summary: 'Feedback positivo e engajamento saudável com o treino.',
      requiresHumanReview: false,
      isClinicalSignal: false,
      urgency: 'LOW',
    };
  }

  // 10. Low engagement / monosyllabic responses
  if (
    /^(ok|beleza|blz|valeu|vlw|sim|ta|joia|👍|obrigad(o|a))$/i.test(normalized)
  ) {
    return {
      category: 'LOW_ENGAGEMENT',
      summary:
        'Resposta curta ou confirmação monossilábica de baixo engajamento.',
      requiresHumanReview: false,
      isClinicalSignal: false,
      urgency: 'LOW',
    };
  }

  // Fallback
  return {
    category: 'UNKNOWN',
    summary: 'Mensagem sem padrão categórico específico identificado.',
    requiresHumanReview: false,
    isClinicalSignal: false,
    urgency: 'LOW',
  };
}
