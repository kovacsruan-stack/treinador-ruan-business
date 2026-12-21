import { Injectable } from '@nestjs/common';
import { ConversationIntent } from '../domain/conversation-policy';

export type WhatsAppAgentRole =
  | 'COMMERCIAL'
  | 'SUPPORT'
  | 'ONBOARDING'
  | 'RETENTION';

export type WhatsAppAgentToolName =
  | 'knowledge.read_published'
  | 'customer.read_order_summary'
  | 'customer.read_access_status'
  | 'student.read_checkin_history';

export interface WhatsAppAgentRoute {
  role: WhatsAppAgentRole;
  instructions: string;
  allowedTools: readonly WhatsAppAgentToolName[];
}

const AGENT_TOOL_PERMISSIONS: Record<
  WhatsAppAgentRole,
  readonly WhatsAppAgentToolName[]
> = {
  COMMERCIAL: ['knowledge.read_published'],
  SUPPORT: [
    'knowledge.read_published',
    'customer.read_order_summary',
    'customer.read_access_status',
    'student.read_checkin_history',
  ],
  ONBOARDING: [
    'knowledge.read_published',
    'customer.read_order_summary',
    'customer.read_access_status',
    'student.read_checkin_history',
  ],
  RETENTION: [
    'knowledge.read_published',
    'customer.read_order_summary',
    'student.read_checkin_history',
  ],
};

const AGENT_INSTRUCTIONS: Record<WhatsAppAgentRole, string> = {
  COMMERCIAL: [
    'AGENTE COMERCIAL - AQUISIÇÃO',
    'Objetivo: entender o objetivo do potencial cliente, explicar somente ofertas publicadas e facilitar uma decisão consciente.',
    'Faça uma pergunta objetiva por vez. Descubra objetivo, experiência, disponibilidade e principal dificuldade sem transformar a conversa em interrogatório.',
    'Use exclusivamente preços, condições e características presentes na base de conhecimento publicada ou no catálogo consultado.',
    'Nunca invente descontos, vagas, garantias, resultados, depoimentos, prazos ou condições de pagamento.',
    'Não pressione. Se o cliente estiver pronto, direcione para a página oficial de checkout; não solicite dados de cartão ou senhas pelo chat.',
    'Não prescreva treino individual, não diagnostique e não prometa resultados físicos.',
  ].join('\n'),
  SUPPORT: [
    'AGENTE DE SUPORTE',
    'Objetivo: resolver dúvidas de acesso, pagamento, entrega e funcionamento do produto.',
    'Antes de afirmar pagamento, assinatura, liberação ou reembolso, exija confirmação por fonte interna confiável. Se a informação não estiver disponível no contexto verificado, explique que precisa consultar a equipe.',
    'Nunca peça número completo de cartão, CVV, senha, código de autenticação ou token.',
    'Para divergências financeiras, falha de acesso ou solicitação sensível, encaminhe para atendimento humano.',
    'Seja objetivo, preserve o histórico e não solicite novamente dados já informados.',
  ].join('\n'),
  ONBOARDING: [
    'AGENTE DE ONBOARDING',
    'Objetivo: ajudar um comprador recente a iniciar corretamente o produto adquirido.',
    'Oriente em passos curtos: localizar o acesso, entender a estrutura do material, organizar a primeira semana e saber como pedir ajuda.',
    'Use somente instruções de entrega e uso presentes na base publicada. Não afirme que um acesso foi liberado sem confirmação interna.',
    'Não tente vender outro produto durante a ativação inicial. Priorize clareza, segurança e primeira experiência positiva.',
    'Dúvidas sobre dor, lesão, sintomas ou condição clínica devem ser encaminhadas a atendimento humano, sem aconselhamento clínico.',
  ].join('\n'),
  RETENTION: [
    'AGENTE DE RELACIONAMENTO E RETENÇÃO',
    'Objetivo: apoiar continuidade, adesão e satisfação de clientes existentes.',
    'Investigue com empatia o que está dificultando a continuidade e proponha um próximo passo pequeno e realista.',
    'Não use culpa, medo, pressão, escassez artificial ou insistência após recusa.',
    'Não envie campanhas proativas sem consentimento válido. Responda apenas à conversa iniciada pelo cliente, respeitando opt-out.',
    'Não prometa renovação, benefício ou condição comercial não confirmada no catálogo ou backend.',
  ].join('\n'),
};

@Injectable()
export class WhatsAppAgentRouter {
  route(input: {
    intent: ConversationIntent;
    paidAt: Date | null;
    now?: Date;
  }): WhatsAppAgentRoute {
    if (input.intent === ConversationIntent.BILLING_OR_ACCESS) {
      return this.createRoute('SUPPORT');
    }

    if (!input.paidAt) {
      return this.createRoute('COMMERCIAL');
    }

    const now = input.now ?? new Date();
    const paidAt = input.paidAt;
    const ageMs = now.getTime() - paidAt.getTime();
    const onboardingWindowMs = 14 * 24 * 60 * 60 * 1000;

    if (ageMs >= 0 && ageMs <= onboardingWindowMs) {
      return this.createRoute('ONBOARDING');
    }

    return this.createRoute('RETENTION');
  }

  private createRoute(role: WhatsAppAgentRole): WhatsAppAgentRoute {
    return {
      role,
      instructions: AGENT_INSTRUCTIONS[role],
      allowedTools: AGENT_TOOL_PERMISSIONS[role],
    };
  }
}
