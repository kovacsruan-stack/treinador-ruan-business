export enum ConversationMode {
  AUTOMATED = 'AUTOMATED',
  HUMAN_HANDOFF = 'HUMAN_HANDOFF',
  BLOCKED = 'BLOCKED',
}

export enum ConversationIntent {
  OPT_OUT = 'OPT_OUT',
  HUMAN_REQUEST = 'HUMAN_REQUEST',
  HEALTH_OR_INJURY = 'HEALTH_OR_INJURY',
  BILLING_OR_ACCESS = 'BILLING_OR_ACCESS',
  TRAINING_SUPPORT = 'TRAINING_SUPPORT',
  GENERAL = 'GENERAL',
}

export interface ConversationContext {
  humanTakeoverActive: boolean;
  automationEnabled: boolean;
  optedOut: boolean;
}

export interface ConversationDecision {
  mode: ConversationMode;
  intent: ConversationIntent;
  requiresBackendVerification: boolean;
  responseStyle: 'BRAND_VOICE' | 'HUMAN_ONLY' | 'NO_RESPONSE';
  guidance: string;
}

function normalizeMessage(message: string): string {
  return message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesAny(message: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(message));
}

const OPT_OUT_PATTERNS = [
  /(^|\b)(sair|parar|stop)(\b|$)/,
  /^(nao quero receber|nao quero mais receber|nao me envie|remover|me tire|tira meu numero)(\s|$)/,
  /\b(cancelar mensagens|cancelar recebimento)\b/,
] as const;

const HUMAN_PATTERNS = [
  /\b(falar|conversar) com (uma pessoa|alguem|atendente|ruan)\b/,
  /\b(atendimento humano|pessoa de verdade|quero o ruan)\b/,
] as const;

const HEALTH_PATTERNS = [
  /\b(dor|machuquei|lesao|lesionado|cirurgia|pos operatorio)\b/,
  /\b(tontura|desmaio|falta de ar|dor no peito|formigamento)\b/,
  /\b(gravidez|gestante|pressao alta|problema cardiaco)\b/,
] as const;

const BILLING_PATTERNS = [
  /\b(pagamento|paguei|cobranca|cobrado|pix|cartao|reembolso|estorno)\b/,
  /\b(acesso|senha|link|mfit|assinatura|cancelar plano|plano ativo)\b/,
] as const;

const TRAINING_PATTERNS = [
  /\b(treino|exercicio|serie|repeticao|carga|descanso|protocolo)\b/,
  /\b(academia|em casa|musculacao|hipertrofia|emagrecer)\b/,
] as const;

export function classifyConversationIntent(
  rawMessage: string,
): ConversationIntent {
  const message = normalizeMessage(rawMessage);
  if (!message) return ConversationIntent.GENERAL;
  if (matchesAny(message, OPT_OUT_PATTERNS)) return ConversationIntent.OPT_OUT;
  if (matchesAny(message, HUMAN_PATTERNS))
    return ConversationIntent.HUMAN_REQUEST;
  if (matchesAny(message, HEALTH_PATTERNS))
    return ConversationIntent.HEALTH_OR_INJURY;
  if (matchesAny(message, BILLING_PATTERNS))
    return ConversationIntent.BILLING_OR_ACCESS;
  if (matchesAny(message, TRAINING_PATTERNS))
    return ConversationIntent.TRAINING_SUPPORT;
  return ConversationIntent.GENERAL;
}

export function decideConversationMode(input: {
  message: string;
  context: ConversationContext;
}): ConversationDecision {
  const intent = classifyConversationIntent(input.message);

  if (intent === ConversationIntent.OPT_OUT) {
    return {
      mode: ConversationMode.BLOCKED,
      intent,
      requiresBackendVerification: false,
      responseStyle: 'NO_RESPONSE',
      guidance: 'Registrar o opt-out e interromper mensagens proativas.',
    };
  }

  if (input.context.optedOut) {
    return {
      mode: ConversationMode.BLOCKED,
      intent,
      requiresBackendVerification: false,
      responseStyle: 'NO_RESPONSE',
      guidance: 'Opt-out vigente: não iniciar nem continuar mensagens.',
    };
  }

  if (input.context.humanTakeoverActive) {
    return {
      mode: ConversationMode.HUMAN_HANDOFF,
      intent,
      requiresBackendVerification: false,
      responseStyle: 'HUMAN_ONLY',
      guidance:
        'Atendimento sob responsabilidade humana. Não responder automaticamente.',
    };
  }

  if (
    intent === ConversationIntent.HUMAN_REQUEST ||
    intent === ConversationIntent.HEALTH_OR_INJURY
  ) {
    return {
      mode: ConversationMode.HUMAN_HANDOFF,
      intent,
      requiresBackendVerification: false,
      responseStyle: 'HUMAN_ONLY',
      guidance:
        intent === ConversationIntent.HEALTH_OR_INJURY
          ? 'Encaminhar para avaliação humana. Não diagnosticar nem alterar prescrição de treino.'
          : 'Encaminhar para atendimento humano e suspender respostas automáticas.',
    };
  }

  if (!input.context.automationEnabled) {
    return {
      mode: ConversationMode.HUMAN_HANDOFF,
      intent,
      requiresBackendVerification: false,
      responseStyle: 'HUMAN_ONLY',
      guidance: 'Automação desativada para esta conversa.',
    };
  }

  return {
    mode: ConversationMode.AUTOMATED,
    intent,
    requiresBackendVerification:
      intent === ConversationIntent.BILLING_OR_ACCESS,
    responseStyle: 'BRAND_VOICE',
    guidance:
      intent === ConversationIntent.BILLING_OR_ACCESS
        ? 'Consultar pedidos, pagamentos e permissões no backend antes de afirmar qualquer status.'
        : 'Responder com linguagem natural, objetiva e acolhedora; fazer no máximo uma pergunta por mensagem.',
  };
}
