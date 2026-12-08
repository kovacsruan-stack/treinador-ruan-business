import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import {
  ConversationMessageDirection,
  ConversationMessageStatus,
  ConversationStatus,
  Prisma,
} from '@prisma/client';
import { ResourceNotFoundError } from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  type ConversationRepository,
  type PersistInboundMessageInput,
  type PersistInboundMessageResult,
} from '../application/conversation.repository';

@Injectable()
export class PrismaConversationRepository implements ConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateCustomerIdByPhone(phoneE164: string): Promise<string> {
    const customer = await this.prisma.customer.upsert({
      where: { phoneE164 },
      create: { phoneE164 },
      update: {},
      select: { id: true },
    });
    return customer.id;
  }

  async persistInboundMessage(
    input: PersistInboundMessageInput,
  ): Promise<PersistInboundMessageResult> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          if (input.ctwaClid) {
            await tx.customer.update({
              where: { id: input.customerId },
              data: {
                metaCtwaClid: input.ctwaClid,
              },
            });
          }
          const existingConversation = await tx.whatsAppConversation.findUnique(
            {
              where: { customerId: input.customerId },
              select: {
                lastInboundAt: true,
                lastMessageAt: true,
                lastIntent: true,
              },
            },
          );
          const lastInboundAt =
            existingConversation?.lastInboundAt &&
            existingConversation.lastInboundAt > input.occurredAt
              ? existingConversation.lastInboundAt
              : input.occurredAt;
          const lastMessageAt =
            existingConversation?.lastMessageAt &&
            existingConversation.lastMessageAt > input.occurredAt
              ? existingConversation.lastMessageAt
              : input.occurredAt;

          const conversation = await tx.whatsAppConversation.upsert({
            where: { customerId: input.customerId },
            create: {
              customerId: input.customerId,
              status: input.status,
              automationEnabled: input.automationEnabled,
              lastInboundAt: input.occurredAt,
              lastMessageAt: input.occurredAt,
              lastIntent: input.intent,
            },
            update: {
              lastInboundAt,
              lastMessageAt,
              lastIntent:
                lastInboundAt > input.occurredAt
                  ? existingConversation?.lastIntent
                  : input.intent,
              ...(input.optOut
                ? {
                    status: ConversationStatus.BOT_PAUSED,
                    automationEnabled: false,
                  }
                : input.status === ConversationStatus.HUMAN_PENDING
                  ? {
                      status: ConversationStatus.HUMAN_PENDING,
                      automationEnabled: false,
                    }
                  : {}),
            },
            select: { id: true, status: true, automationEnabled: true },
          });

          await tx.whatsAppConversationMessage.create({
            data: {
              conversationId: conversation.id,
              providerMessageId: input.providerMessageId,
              direction: ConversationMessageDirection.INBOUND,
              status: ConversationMessageStatus.RECEIVED,
              body: input.body,
              intent: input.intent,
              occurredAt: input.occurredAt,
            },
          });

          const customer = await tx.customer.findUnique({
            where: { id: input.customerId },
            select: {
              whatsappMarketingOptOutAt: true,
              metaMarketingConsentAt: true,
              metaMarketingOptOutAt: true,
              metaCtwaClid: true,
            },
          });
          const previousOptOutAt = customer?.whatsappMarketingOptOutAt ?? null;
          const optedOutAt =
            input.optOut &&
            (!previousOptOutAt || input.occurredAt > previousOptOutAt)
              ? input.occurredAt
              : previousOptOutAt;

          if (input.optOut && optedOutAt !== previousOptOutAt) {
            await tx.customer.update({
              where: { id: input.customerId },
              data: { whatsappMarketingOptOutAt: optedOutAt },
              select: { whatsappMarketingOptOutAt: true },
            });
            await tx.customerConsentEvent.create({
              data: {
                customerId: input.customerId,
                purpose: 'MARKETING_COMMUNICATION',
                channel: 'WHATSAPP',
                action: 'REVOKED',
                source: 'whatsapp_inbound',
                policyVersion: 'marketing-v1',
                consentText:
                  'Solicitação de revogação recebida por mensagem PARAR.',
                idempotencyKey:
                  'whatsapp-optout:' +
                  createHash('sha256')
                    .update(input.providerMessageId)
                    .digest('hex'),
                occurredAt: input.occurredAt,
              },
            });
          }
          if (
            customer?.metaMarketingConsentAt &&
            !customer.metaMarketingOptOutAt &&
            (customer.metaCtwaClid ?? input.ctwaClid)
          ) {
            await tx.metaLeadEvent.upsert({
              where: {
                dedupeKey: 'customer:' + input.customerId + ':LeadSubmitted',
              },
              create: {
                customerId: input.customerId,
                eventName: 'LeadSubmitted',
                eventId: randomUUID(),
                dedupeKey: 'customer:' + input.customerId + ':LeadSubmitted',
                eventTime: input.occurredAt,
                ctwaClid: customer.metaCtwaClid ?? input.ctwaClid ?? null,
              },
              update: {},
            });
          }

          await tx.auditLog.create({
            data: {
              actorType: 'SYSTEM',
              actorId: 'whatsapp-inbound',
              action: input.optOut
                ? 'WHATSAPP_OPT_OUT_RECORDED'
                : 'WHATSAPP_MESSAGE_RECEIVED',
              entityType: 'WhatsAppConversation',
              entityId: conversation.id,
              metadata: {
                providerMessageId: input.providerMessageId,
                intent: input.intent,
                status: conversation.status,
                automationEnabled: conversation.automationEnabled,
              },
            },
          });

          return {
            duplicate: false,
            conversationId: conversation.id,
            customerId: input.customerId,
            status: conversation.status,
            automationEnabled: conversation.automationEnabled,
            optedOutAt,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingMessage =
          await this.prisma.whatsAppConversationMessage.findUnique({
            where: { providerMessageId: input.providerMessageId },
            select: { id: true, conversationId: true },
          });
        if (existingMessage) {
          return {
            duplicate: true,
            conversationId: existingMessage.conversationId,
            customerId: input.customerId,
            status: input.status,
            automationEnabled: false,
            optedOutAt: null,
          };
        }
      }
      throw error;
    }
  }

  async takeOver(
    conversationId: string,
    agentId: string,
    at: Date,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.whatsAppConversation.updateMany({
        where: {
          id: conversationId,
          status: { not: ConversationStatus.CLOSED },
        },
        data: {
          status: ConversationStatus.HUMAN_ACTIVE,
          automationEnabled: false,
          humanAssignedTo: agentId,
          humanTakenOverAt: at,
        },
      });
      if (result.count !== 1) throw new ResourceNotFoundError('Conversa ativa');

      await tx.auditLog.create({
        data: {
          actorType: 'STAFF',
          actorId: agentId,
          action: 'WHATSAPP_HUMAN_TAKEOVER',
          entityType: 'WhatsAppConversation',
          entityId: conversationId,
        },
      });
    });
  }
  async resumeAutomation(
    conversationId: string,
    agentId: string,
    at: Date,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.whatsAppConversation.updateMany({
        where: {
          id: conversationId,
          status: ConversationStatus.HUMAN_ACTIVE,
          automationEnabled: false,
        },
        data: {
          status: ConversationStatus.BOT_ACTIVE,
          automationEnabled: true,
          humanAssignedTo: null,
          humanTakenOverAt: null,
          lastMessageAt: at,
        },
      });
      if (result.count !== 1)
        throw new ResourceNotFoundError('Conversa em atendimento humano');

      await tx.auditLog.create({
        data: {
          actorType: 'STAFF',
          actorId: agentId,
          action: 'WHATSAPP_AUTOMATION_RESUMED',
          entityType: 'WhatsAppConversation',
          entityId: conversationId,
        },
      });
    });
  }
}
