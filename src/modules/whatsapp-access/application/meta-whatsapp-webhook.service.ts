import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ConversationOrchestratorService } from './conversation-orchestrator.service';
import { WhatsAppAiService } from './whatsapp-ai.service';
import { WhatsAppInboundQueueService } from './whatsapp-inbound-queue.service';
import { ConversationMode } from '../domain/conversation-policy';
import { CheckoutConversationLinkService } from '../../checkout/application/checkout-conversation-link.service';
import {
  MetaWhatsAppDeliveryStatusService,
  type MetaDeliveryStatus,
} from './meta-whatsapp-delivery-status.service';

const MAX_FUTURE_MESSAGE_CLOCK_SKEW_MS = 5 * 60 * 1000;

interface MetaTextMessage {
  from: string;
  id: string;
  timestamp: string;
  text?: { body?: string };
  referral?: { ctwa_clid?: string };
}

@Injectable()
export class MetaWhatsAppWebhookService {
  constructor(
    private readonly config: ConfigService,
    private readonly orchestrator: ConversationOrchestratorService,
    private readonly deliveryStatuses: MetaWhatsAppDeliveryStatusService,
    @Optional()
    private readonly ai?: WhatsAppAiService,
    @Optional()
    private readonly checkoutLinks?: CheckoutConversationLinkService,
    @Optional()
    private readonly inboundQueue?: WhatsAppInboundQueueService,
  ) {}

  verifyChallenge(mode: string, token: string, challenge: string): string {
    const expected = this.config.get<string>('META_WHATSAPP_VERIFY_TOKEN');
    if (!expected || expected.length < 24) {
      throw new ServiceUnavailableException(
        'Token de verificação do WhatsApp não configurado.',
      );
    }
    if (
      mode !== 'subscribe' ||
      !this.safeEqual(token, expected) ||
      !challenge ||
      challenge.length > 256
    ) {
      throw new UnauthorizedException('Desafio de verificação inválido.');
    }
    return challenge;
  }

  async processWebhook(
    rawBody: Buffer | undefined,
    signature: string | undefined,
  ): Promise<{
    processed: number;
    ignored: number;
    deliveryStatusesUpdated: number;
  }> {
    const appSecret = this.config.get<string>('META_APP_SECRET');
    if (!appSecret || appSecret.length < 24) {
      throw new ServiceUnavailableException(
        'Segredo do aplicativo WhatsApp não configurado.',
      );
    }
    if (!rawBody || rawBody.length === 0 || rawBody.length > 1_048_576) {
      throw new UnauthorizedException('Payload do webhook inválido.');
    }
    this.verifySignature(rawBody, signature, appSecret);

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as unknown;
    } catch {
      throw new UnauthorizedException('JSON do webhook inválido.');
    }

    const messages = this.extractTextMessages(payload);
    const statuses = this.extractDeliveryStatuses(payload);
    if (messages.length + statuses.length > 100) {
      throw new UnauthorizedException(
        'Quantidade de mensagens no webhook excede o limite.',
      );
    }
    let processed = 0;
    let ignored = 0;
    for (const message of messages) {
      const epochSeconds = Number(message.timestamp);
      const occurredAt = new Date(epochSeconds * 1000);
      if (
        !/^\d{8,15}$/.test(message.from) ||
        !message.id ||
        message.id.length > 180 ||
        !Number.isFinite(epochSeconds) ||
        Number.isNaN(occurredAt.getTime()) ||
        occurredAt.getTime() > Date.now() + MAX_FUTURE_MESSAGE_CLOCK_SKEW_MS ||
        !message.text?.body?.trim() ||
        message.text.body.length > 4096
      ) {
        ignored += 1;
        continue;
      }
      const senderPhoneE164 = '+' + message.from;
      const hasAccessMarker = /\[TR-ACCESS:/i.test(message.text.body);
      const accessTokenMatches = [
        ...message.text.body.matchAll(
          /\[TR-ACCESS:([A-Za-z0-9_.-]{20,1024})\]/g,
        ),
      ];
      // A malformed or duplicated access marker must never reach the AI as text.
      if (hasAccessMarker && accessTokenMatches.length !== 1) {
        ignored += 1;
        continue;
      }
      const accessTokenMatch = accessTokenMatches[0];
      let inboundBody = message.text.body;
      if (accessTokenMatch) {
        if (!this.checkoutLinks) {
          ignored += 1;
          continue;
        }
        const validAccess = await this.checkoutLinks.validateInboundToken(
          accessTokenMatch[1],
          senderPhoneE164,
        );
        if (!validAccess) {
          ignored += 1;
          continue;
        }
        inboundBody = message.text.body.replace(accessTokenMatch[0], '').trim();
        if (/\[TR-ACCESS:/i.test(inboundBody)) {
          ignored += 1;
          continue;
        }
        if (!inboundBody) inboundBody = 'Olá! Quero iniciar meu atendimento.';
      }
      const result = await this.orchestrator.receiveInboundMessage({
        phoneE164: senderPhoneE164,
        providerMessageId: message.id,
        body: inboundBody,
        occurredAt,
        ctwaClid: message.referral?.ctwa_clid,
      });
      if (result.outcome === 'DUPLICATE') {
        ignored += 1;
        // Meta pode reenviar o webhook após uma falha transitória na chamada da IA.
        if (result.conversationId) {
          if (this.inboundQueue) {
            await this.inboundQueue.enqueueInbound(
              result.conversationId,
              message.id,
            );
          } else {
            await this.ai?.answerInbound({
              conversationId: result.conversationId,
              inboundMessageId: message.id,
            });
          }
        }
      } else {
        processed += 1;
        if (
          result.conversationId &&
          result.decision?.mode === ConversationMode.AUTOMATED
        ) {
          if (this.inboundQueue) {
            await this.inboundQueue.enqueueInbound(
              result.conversationId,
              message.id,
            );
          } else {
            await this.ai?.answerInbound({
              conversationId: result.conversationId,
              inboundMessageId: message.id,
            });
          }
        }
      }
    }
    const deliveryStatusesUpdated =
      await this.deliveryStatuses.persistAndApply(statuses);
    return { processed, ignored, deliveryStatusesUpdated };
  }

  private extractDeliveryStatuses(payload: unknown): MetaDeliveryStatus[] {
    if (!payload || typeof payload !== 'object') return [];
    const root = payload as Record<string, unknown>;
    if (!Array.isArray(root.entry)) return [];

    const result: MetaDeliveryStatus[] = [];
    for (const entry of root.entry) {
      if (!entry || typeof entry !== 'object') continue;
      const changes = (entry as Record<string, unknown>).changes;
      if (!Array.isArray(changes)) continue;
      for (const change of changes) {
        if (!change || typeof change !== 'object') continue;
        const value = (change as Record<string, unknown>).value;
        if (!value || typeof value !== 'object') continue;
        const statuses = (value as Record<string, unknown>).statuses;
        if (!Array.isArray(statuses)) continue;
        for (const status of statuses) {
          if (!status || typeof status !== 'object') continue;
          const candidate = status as Record<string, unknown>;
          if (
            typeof candidate.id !== 'string' ||
            typeof candidate.timestamp !== 'string' ||
            !['sent', 'delivered', 'read', 'failed'].includes(
              String(candidate.status),
            )
          )
            continue;
          result.push({
            id: candidate.id,
            timestamp: candidate.timestamp,
            status: candidate.status as MetaDeliveryStatus['status'],
          });
        }
      }
    }
    return result;
  }

  private verifySignature(
    rawBody: Buffer,
    signature: string | undefined,
    appSecret: string,
  ): void {
    if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
      throw new UnauthorizedException(
        'Assinatura do webhook ausente ou inválida.',
      );
    }
    const expected = createHmac('sha256', appSecret).update(rawBody).digest();
    const provided = Buffer.from(signature.slice(7), 'hex');
    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    ) {
      throw new UnauthorizedException('Assinatura do webhook inválida.');
    }
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }

  private extractTextMessages(payload: unknown): MetaTextMessage[] {
    if (!payload || typeof payload !== 'object') return [];
    const root = payload as Record<string, unknown>;
    if (!Array.isArray(root.entry)) return [];
    const result: MetaTextMessage[] = [];
    for (const entry of root.entry) {
      if (!entry || typeof entry !== 'object') continue;
      const changes = (entry as Record<string, unknown>).changes;
      if (!Array.isArray(changes)) continue;
      for (const change of changes) {
        if (!change || typeof change !== 'object') continue;
        const value = (change as Record<string, unknown>).value;
        if (!value || typeof value !== 'object') continue;
        const messages = (value as Record<string, unknown>).messages;
        if (!Array.isArray(messages)) continue;
        for (const message of messages) {
          if (!message || typeof message !== 'object') continue;
          const candidate = message as Record<string, unknown>;
          if (
            candidate.type !== 'text' ||
            typeof candidate.from !== 'string' ||
            typeof candidate.id !== 'string' ||
            typeof candidate.timestamp !== 'string'
          )
            continue;
          const text = candidate.text;
          result.push({
            from: candidate.from,
            id: candidate.id,
            timestamp: candidate.timestamp,
            ...(candidate.referral && typeof candidate.referral === 'object'
              ? {
                  referral: {
                    ctwa_clid:
                      typeof (candidate.referral as Record<string, unknown>)
                        .ctwa_clid === 'string' &&
                      (
                        (candidate.referral as Record<string, unknown>)
                          .ctwa_clid as string
                      ).length <= 512
                        ? ((candidate.referral as Record<string, unknown>)
                            .ctwa_clid as string)
                        : undefined,
                  },
                }
              : {}),
            ...(text && typeof text === 'object'
              ? {
                  text: {
                    body:
                      typeof (text as Record<string, unknown>).body === 'string'
                        ? ((text as Record<string, unknown>).body as string)
                        : undefined,
                  },
                }
              : {}),
          });
        }
      }
    }
    return result;
  }
}
