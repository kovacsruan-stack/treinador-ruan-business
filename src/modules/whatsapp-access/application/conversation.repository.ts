import {
  ConversationMessageDirection,
  ConversationMessageStatus,
  ConversationStatus,
} from '@prisma/client';

export interface PersistInboundMessageInput {
  customerId: string;
  providerMessageId: string;
  body: string;
  occurredAt: Date;
  intent: string;
  status: ConversationStatus;
  automationEnabled: boolean;
  optOut: boolean;
  ctwaClid?: string;
  pageId?: string;
  suppressMetaEvents?: boolean;
}

export interface PersistInboundMessageResult {
  duplicate: boolean;
  conversationId: string;
  customerId: string;
  status: ConversationStatus;
  automationEnabled: boolean;
  optedOutAt: Date | null;
}

export interface ConversationRepository {
  findOrCreateCustomerIdByPhone(phoneE164: string): Promise<string>;
  persistInboundMessage(
    input: PersistInboundMessageInput,
  ): Promise<PersistInboundMessageResult>;
  takeOver(conversationId: string, agentId: string, at: Date): Promise<void>;
  resumeAutomation(
    conversationId: string,
    agentId: string,
    at: Date,
  ): Promise<void>;
}

export const CONVERSATION_REPOSITORY = Symbol('CONVERSATION_REPOSITORY');
export { ConversationMessageDirection, ConversationMessageStatus };
