import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConversationStatus } from '@prisma/client';
import { StudentRetentionService } from '../../student-retention/application/student-retention.service';
import {
  decideConversationMode,
  ConversationIntent,
  ConversationMode,
  type ConversationContext,
  type ConversationDecision,
} from '../domain/conversation-policy';
import { CONVERSATION_REPOSITORY } from './conversation.repository';
import type { ConversationRepository } from './conversation.repository';

export interface EvaluateInboundMessageInput {
  message: string;
  context: ConversationContext;
}

export interface ReceiveWhatsAppMessageInput {
  phoneE164: string;
  providerMessageId: string;
  body: string;
  occurredAt?: Date;
  ctwaClid?: string;
}

export interface ReceiveWhatsAppMessageResult {
  outcome: 'PROCESSED' | 'DUPLICATE' | 'UNKNOWN_CUSTOMER';
  conversationId?: string;
  customerId?: string;
  decision?: ConversationDecision;
}

@Injectable()
export class ConversationOrchestratorService {
  constructor(
    @Inject(CONVERSATION_REPOSITORY)
    private readonly repository: ConversationRepository,
    @Optional()
    private readonly studentRetention?: StudentRetentionService,
  ) {}

  evaluateInboundMessage(
    input: EvaluateInboundMessageInput,
  ): ConversationDecision {
    return decideConversationMode(input);
  }

  async receiveInboundMessage(
    input: ReceiveWhatsAppMessageInput,
  ): Promise<ReceiveWhatsAppMessageResult> {
    this.validateInbound(input);

    const occurredAt = input.occurredAt ?? new Date();
    if (Number.isNaN(occurredAt.getTime())) {
      throw new TypeError('Data da mensagem inválida.');
    }

    // Valida todo o payload antes de criar ou alterar qualquer registro no CRM.
    const customerId = await this.repository.findOrCreateCustomerIdByPhone(
      input.phoneE164,
    );
    // A política é conservadora: uma mensagem de saúde ou pedido humano nunca é automatizada.
    const decision = decideConversationMode({
      message: input.body,
      context: {
        humanTakeoverActive: false,
        automationEnabled: true,
        optedOut: false,
      },
    });

    const status =
      decision.mode === ConversationMode.HUMAN_HANDOFF
        ? ConversationStatus.HUMAN_PENDING
        : decision.mode === ConversationMode.BLOCKED
          ? ConversationStatus.BOT_PAUSED
          : ConversationStatus.BOT_ACTIVE;

    const persisted = await this.repository.persistInboundMessage({
      customerId,
      providerMessageId: input.providerMessageId.trim(),
      body: input.body.trim(),
      occurredAt,
      intent: decision.intent,
      status,
      automationEnabled: decision.mode === ConversationMode.AUTOMATED,
      optOut: decision.intent === ConversationIntent.OPT_OUT,
      ctwaClid: input.ctwaClid,
      suppressMetaEvents:
        decision.intent === ConversationIntent.HEALTH_OR_INJURY ||
        decision.intent === ConversationIntent.OPT_OUT,
    });

    if (persisted.duplicate) {
      return {
        outcome: 'DUPLICATE',
        conversationId: persisted.conversationId,
        customerId: persisted.customerId,
      };
    }

    let requiresRetentionHumanReview = false;
    if (this.studentRetention) {
      try {
        const retentionFeedback =
          await this.studentRetention.processStudentInboundFeedback({
            customerId,
            messageBody: input.body,
            occurredAt,
          });
        if (
          retentionFeedback.processed &&
          retentionFeedback.classification.requiresHumanReview
        ) {
          requiresRetentionHumanReview = true;
        }
      } catch {
        // Safe non-blocking execution
      }
    }

    const effectiveDecision = decideConversationMode({
      message: input.body,
      context: {
        humanTakeoverActive:
          requiresRetentionHumanReview ||
          persisted.status === ConversationStatus.HUMAN_ACTIVE ||
          persisted.status === ConversationStatus.HUMAN_PENDING ||
          persisted.status === ConversationStatus.CLOSED,
        automationEnabled: requiresRetentionHumanReview
          ? false
          : persisted.automationEnabled,
        optedOut: Boolean(persisted.optedOutAt),
      },
    });

    return {
      outcome: 'PROCESSED',
      conversationId: persisted.conversationId,
      customerId: persisted.customerId,
      decision: effectiveDecision,
    };
  }

  async takeOver(conversationId: string, agentId: string): Promise<void> {
    this.validateConversationId(conversationId);
    this.validateAgent(agentId);
    await this.repository.takeOver(conversationId, agentId, new Date());
  }

  async resumeAutomation(
    conversationId: string,
    agentId: string,
  ): Promise<void> {
    this.validateConversationId(conversationId);
    this.validateAgent(agentId);
    await this.repository.resumeAutomation(conversationId, agentId, new Date());
  }

  private validateInbound(input: ReceiveWhatsAppMessageInput): void {
    if (!/^\+[1-9]\d{7,14}$/.test(input.phoneE164)) {
      throw new TypeError('Telefone deve estar no formato E.164.');
    }
    if (
      !input.providerMessageId ||
      input.providerMessageId.trim().length === 0 ||
      input.providerMessageId.trim().length > 180
    ) {
      throw new TypeError('Identificador da mensagem inválido.');
    }
    if (
      !input.body ||
      input.body.trim().length === 0 ||
      input.body.length > 4096
    ) {
      throw new TypeError('A mensagem deve conter entre 1 e 4096 caracteres.');
    }
  }

  private validateConversationId(conversationId: string): void {
    if (
      !conversationId ||
      conversationId.trim().length === 0 ||
      conversationId.length > 120
    ) {
      throw new TypeError('Identificador da conversa inválido.');
    }
  }

  private validateAgent(agentId: string): void {
    if (!agentId || agentId.trim().length === 0 || agentId.length > 120) {
      throw new TypeError('Identificador do atendente inválido.');
    }
  }
}
