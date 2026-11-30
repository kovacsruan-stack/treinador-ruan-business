import {
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { ConversationMode } from '../domain/conversation-policy';
import { CheckoutConversationLinkService } from '../../checkout/application/checkout-conversation-link.service';
import { ConversationOrchestratorService } from './conversation-orchestrator.service';
import { WhatsAppInboundQueueService } from './whatsapp-inbound-queue.service';

type JsonRecord = Record<string, unknown>;

interface EvolutionInboundMessage {
  remoteJid: string;
  providerMessageId: string;
  body: string;
  occurredAt: Date;
}

@Injectable()
export class EvolutionWebhookService {
  constructor(
    private readonly config: ConfigService,
    private readonly orchestrator: ConversationOrchestratorService,
    private readonly inboundQueue: WhatsAppInboundQueueService,
    @Optional()
    private readonly checkoutLinks?: CheckoutConversationLinkService,
  ) {}

  async receive(
    suppliedSecret: string,
    payload: unknown,
  ): Promise<{ processed: number; ignored: number }> {
    this.verifySecret(suppliedSecret);

    if (!this.isRecord(payload)) {
      throw new UnauthorizedException('Payload Evolution inválido.');
    }

    let serializedSize: number;
    try {
      serializedSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    } catch {
      throw new UnauthorizedException('Payload Evolution inválido.');
    }
    if (serializedSize === 0 || serializedSize > 1_048_576) {
      throw new UnauthorizedException('Payload Evolution excede o limite.');
    }

    const event = this.normalizeEvent(payload.event);
    if (event !== 'messages.upsert') {
      return { processed: 0, ignored: 1 };
    }

    const expectedInstance = this.config.get<string>('EVOLUTION_INSTANCE_NAME');
    if (
      typeof payload.instance !== 'string' ||
      !expectedInstance ||
      payload.instance !== expectedInstance
    ) {
      return { processed: 0, ignored: 1 };
    }

    const messages = this.extractMessages(payload.data);
    if (messages.length > 100) {
      throw new UnauthorizedException(
        'Quantidade de mensagens Evolution excede o limite.',
      );
    }

    let processed = 0;
    let ignored = 0;

    for (const message of messages) {
      const inbound = this.normalizeInboundMessage(message);
      if (!inbound) {
        ignored += 1;
        continue;
      }

      const phoneE164 = '+' + inbound.remoteJid.split('@')[0];
      let body = inbound.body;
      const hasAccessMarker = /\[TR-ACCESS:/i.test(body);
      const accessTokenMatches = [
        ...body.matchAll(/\[TR-ACCESS:([A-Za-z0-9_.-]{20,1024})\]/g),
      ];

      if (hasAccessMarker && accessTokenMatches.length !== 1) {
        ignored += 1;
        continue;
      }

      const accessTokenMatch = accessTokenMatches[0];
      if (accessTokenMatch) {
        if (!this.checkoutLinks) {
          ignored += 1;
          continue;
        }
        const validAccess = await this.checkoutLinks.validateInboundToken(
          accessTokenMatch[1],
          phoneE164,
        );
        if (!validAccess) {
          ignored += 1;
          continue;
        }
        body = body.replace(accessTokenMatch[0], '').trim();
        if (/\[TR-ACCESS:/i.test(body)) {
          ignored += 1;
          continue;
        }
        if (!body) body = 'Olá! Quero iniciar meu atendimento.';
      }

      const result = await this.orchestrator.receiveInboundMessage({
        phoneE164,
        providerMessageId: inbound.providerMessageId,
        body,
        occurredAt: inbound.occurredAt,
      });

      if (result.outcome === 'DUPLICATE') {
        ignored += 1;
        if (result.conversationId) {
          await this.inboundQueue.enqueueInbound(
            result.conversationId,
            inbound.providerMessageId,
          );
        }
        continue;
      }

      processed += 1;
      if (
        result.conversationId &&
        result.decision?.mode === ConversationMode.AUTOMATED
      ) {
        await this.inboundQueue.enqueueInbound(
          result.conversationId,
          inbound.providerMessageId,
        );
      }
    }

    return { processed, ignored };
  }

  private verifySecret(suppliedSecret: string): void {
    const expectedSecret = this.config.get<string>('EVOLUTION_WEBHOOK_SECRET');
    if (
      !expectedSecret ||
      expectedSecret.length < 32 ||
      typeof suppliedSecret !== 'string'
    ) {
      throw new ServiceUnavailableException(
        'Segredo do webhook Evolution não configurado.',
      );
    }

    const expected = Buffer.from(expectedSecret, 'utf8');
    const supplied = Buffer.from(suppliedSecret, 'utf8');
    if (
      expected.length !== supplied.length ||
      !timingSafeEqual(expected, supplied)
    ) {
      throw new UnauthorizedException('Autenticação do webhook inválida.');
    }
  }

  private normalizeEvent(value: unknown): string {
    if (typeof value !== 'string') return '';
    return value.trim().toLowerCase().replace(/_/g, '.');
  }

  private extractMessages(data: unknown): JsonRecord[] {
    if (Array.isArray(data)) {
      return data.filter((item): item is JsonRecord => this.isRecord(item));
    }
    if (!this.isRecord(data)) return [];
    if (Array.isArray(data.messages)) {
      return data.messages.filter((item): item is JsonRecord =>
        this.isRecord(item),
      );
    }
    return [data];
  }

  private normalizeInboundMessage(
    candidate: JsonRecord,
  ): EvolutionInboundMessage | null {
    const key = this.asRecord(candidate.key);
    if (!key || key.fromMe === true) return null;

    const remoteJid = key.remoteJid;
    const providerMessageId = key.id;
    if (
      typeof remoteJid !== 'string' ||
      !/^\d{8,15}@s\.whatsapp\.net$/.test(remoteJid) ||
      typeof providerMessageId !== 'string' ||
      providerMessageId.trim().length === 0 ||
      providerMessageId.length > 180
    ) {
      return null;
    }

    const body = this.extractText(this.asRecord(candidate.message));
    if (!body || body.length > 4096) return null;

    const rawTimestamp =
      candidate.messageTimestamp ?? candidate.timestamp ?? candidate.date_time;
    const occurredAt = this.parseTimestamp(rawTimestamp);
    if (!occurredAt || occurredAt.getTime() > Date.now() + 5 * 60 * 1000) {
      return null;
    }

    return {
      remoteJid,
      providerMessageId: providerMessageId.trim(),
      body,
      occurredAt,
    };
  }

  private extractText(message: JsonRecord | null, depth = 0): string | null {
    if (!message || depth > 4) return null;

    const direct = message.conversation;
    if (typeof direct === 'string') return direct.trim() || null;

    const extended = this.asRecord(message.extendedTextMessage);
    if (typeof extended?.text === 'string') {
      return extended.text.trim() || null;
    }

    for (const key of [
      'imageMessage',
      'videoMessage',
      'documentMessage',
    ] as const) {
      const media = this.asRecord(message[key]);
      if (typeof media?.caption === 'string') {
        return media.caption.trim() || null;
      }
    }

    for (const key of [
      'ephemeralMessage',
      'viewOnceMessage',
      'viewOnceMessageV2',
      'documentWithCaptionMessage',
    ] as const) {
      const wrapper = this.asRecord(message[key]);
      const nested = this.asRecord(wrapper?.message);
      const extracted = this.extractText(nested, depth + 1);
      if (extracted) return extracted;
    }

    return null;
  }

  private parseTimestamp(value: unknown): Date | null {
    if (typeof value === 'number' || typeof value === 'string') {
      const numeric = Number(value);
      const date = Number.isFinite(numeric)
        ? new Date(numeric > 1_000_000_000_000 ? numeric : numeric * 1000)
        : new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    return null;
  }

  private asRecord(value: unknown): JsonRecord | null {
    return this.isRecord(value) ? value : null;
  }

  private isRecord(value: unknown): value is JsonRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
