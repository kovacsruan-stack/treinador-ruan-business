import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, WhatsAppOutboxStatus } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';

class PermanentDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentDeliveryError';
  }
}

interface ClaimedOutboxMessage {
  id: string;
  conversationId: string;
  recipientE164: string;
  body: string;
  attempts: number;
  origin: string;
  providerMessageId: string | null;
  leaseToken: string;
}

interface MetaSendResponse {
  messages?: Array<{ id?: string }>;
  error?: { message?: string };
}

@Injectable()
export class WhatsAppOutboxService {
  private readonly logger = new Logger(WhatsAppOutboxService.name);
  private readonly maxAttempts = 5;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Optional()
    private readonly deliveryStatuses?: MetaWhatsAppDeliveryStatusService,
  ) {}

  async enqueue(input: {
    conversationId: string;
    idempotencyKey: string;
    body: string;
    origin?: 'AI' | 'HUMAN';
  }): Promise<{ id: string; status: WhatsAppOutboxStatus }> {
    const body = input.body.trim();
    if (
      !input.conversationId ||
      input.conversationId.trim().length === 0 ||
      !input.idempotencyKey ||
      input.idempotencyKey.trim().length === 0 ||
      input.idempotencyKey.length > 180
    )
      throw new TypeError('Dados de envio invÃ¡lidos.');
    if (!body || body.length > 4096)
      throw new TypeError('A mensagem deve conter entre 1 e 4096 caracteres.');

    const conversation = await this.prisma.whatsAppConversation.findUnique({
      where: { id: input.conversationId },
      select: {
        id: true,
        status: true,
        lastInboundAt: true,
        customer: {
          select: { phoneE164: true, whatsappMarketingOptOutAt: true },
        },
      },
    });
    if (!conversation) throw new TypeError('Conversa nÃ£o encontrada.');
    const origin = input.origin ?? 'AI';
    const expectedStatus = origin === 'HUMAN' ? 'HUMAN_ACTIVE' : 'BOT_ACTIVE';
    if (
      conversation.status !== expectedStatus ||
      conversation.customer.whatsappMarketingOptOutAt
    )
      throw new TypeError(
        origin === 'HUMAN'
          ? 'A conversa nÃ£o estÃ¡ sob atendimento humano ou possui opt-out.'
          : 'A conversa nÃ£o permite envio automÃ¡tico.',
      );
    const withinWindow =
      conversation.lastInboundAt !== null &&
      Date.now() - conversation.lastInboundAt.getTime() <= 24 * 60 * 60 * 1000;
    if (!withinWindow)
      throw new TypeError(
        'Fora da janela de atendimento de 24 horas: use um template aprovado pela Meta.',
      );

    const messageData: {
      conversationId: string;
      idempotencyKey: string;
      recipientE164: string;
      body: string;
      origin: string;
      status: WhatsAppOutboxStatus;
    } = {
      conversationId: conversation.id,
      idempotencyKey: input.idempotencyKey,
      recipientE164: conversation.customer.phoneE164,
      body,
      origin,
      status: WhatsAppOutboxStatus.PENDING,
    };

    if (origin === 'HUMAN') {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.whatsAppOutbox.findUnique({
              where: { idempotencyKey: input.idempotencyKey },
              select: {
                id: true,
                status: true,
                conversationId: true,
                recipientE164: true,
                body: true,
                origin: true,
              },
            });

            if (existing) {
              this.assertIdempotentMessage(existing, messageData);
              return { id: existing.id, status: existing.status };
            }

            const created = await tx.whatsAppOutbox.create({
              data: messageData,
              select: {
                id: true,
                status: true,
                conversationId: true,
                recipientE164: true,
                body: true,
                origin: true,
              },
            });

            await tx.auditLog.create({
              data: {
                actorType: 'STAFF',
                actorId: 'local-admin',
                action: 'WHATSAPP_HUMAN_REPLY_QUEUED',
                entityType: 'WhatsAppOutbox',
                entityId: created.id,
                metadata: {
                  conversationId: conversation.id,
                  bodyLength: body.length,
                },
              },
            });

            return { id: created.id, status: created.status };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error: unknown) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          const existing = await this.prisma.whatsAppOutbox.findUnique({
            where: { idempotencyKey: input.idempotencyKey },
            select: {
              id: true,
              status: true,
              conversationId: true,
              recipientE164: true,
              body: true,
              origin: true,
            },
          });
          if (existing) {
            this.assertIdempotentMessage(existing, messageData);
            return { id: existing.id, status: existing.status };
          }
        }
        throw error;
      }
    }

    const outboxMessage = await this.prisma.whatsAppOutbox.upsert({
      where: { idempotencyKey: input.idempotencyKey },
      create: messageData,
      update: {},
      select: {
        id: true,
        status: true,
        conversationId: true,
        recipientE164: true,
        body: true,
        origin: true,
      },
    });
    this.assertIdempotentMessage(outboxMessage, messageData);
    return { id: outboxMessage.id, status: outboxMessage.status };
  }

  private assertIdempotentMessage(
    existing: {
      conversationId: string;
      recipientE164: string;
      body: string;
      origin: string;
    },
    expected: {
      conversationId: string;
      recipientE164: string;
      body: string;
      origin: string;
    },
  ): void {
    if (
      existing.conversationId !== expected.conversationId ||
      existing.recipientE164 !== expected.recipientE164 ||
      existing.body !== expected.body ||
      existing.origin !== expected.origin
    ) {
      throw new ConflictException(
        'A chave de idempotencia ja foi utilizada para outra mensagem.',
      );
    }
  }
  async processBatch(batchSize = 20): Promise<{
    claimed: number;
    sent: number;
    retrying: number;
    failed: number;
    dead: number;
  }> {
    // Reconcilia callbacks persistidos que chegaram antes do commit do envio.
    await this.deliveryStatuses?.processPending().catch(() => {
      this.logger.warn('Falha ao reconciliar callbacks Meta pendentes.');
    });

    const requestedBatchSize = Number.isFinite(batchSize)
      ? Math.trunc(batchSize)
      : 20;
    const limit = Math.min(Math.max(requestedBatchSize, 1), 50);
    // Recupera leases abandonadas apÃ³s queda do worker.
    await this.prisma.whatsAppOutbox.updateMany({
      where: {
        status: WhatsAppOutboxStatus.PROCESSING,
        lockedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) },
      },
      data: {
        status: WhatsAppOutboxStatus.PENDING,
        lockedAt: null,
        leaseToken: null,
        nextAttemptAt: new Date(),
      },
    });
    const candidates = await this.prisma.whatsAppOutbox.findMany({
      where: {
        status: WhatsAppOutboxStatus.PENDING,
        nextAttemptAt: { lte: new Date() },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { id: true },
    });

    const claimed: ClaimedOutboxMessage[] = [];
    for (const candidate of candidates) {
      const leaseToken = randomUUID();
      const updated = await this.prisma.whatsAppOutbox.updateMany({
        where: { id: candidate.id, status: WhatsAppOutboxStatus.PENDING },
        data: {
          status: WhatsAppOutboxStatus.PROCESSING,
          attempts: { increment: 1 },
          lockedAt: new Date(),
          leaseToken,
        },
      });
      if (updated.count !== 1) continue;
      const message = await this.prisma.whatsAppOutbox.findUnique({
        where: { id: candidate.id },
        select: {
          id: true,
          conversationId: true,
          recipientE164: true,
          body: true,
          attempts: true,
          origin: true,
          providerMessageId: true,
          leaseToken: true,
        },
      });
      if (message?.leaseToken === leaseToken) {
        claimed.push({
          ...message,
          origin: message.origin === 'HUMAN' ? 'HUMAN' : 'AI',
          providerMessageId: message.providerMessageId,
          leaseToken,
        });
      }
    }

    let sent = 0;
    let retrying = 0;
    let failed = 0;
    let dead = 0;
    for (const message of claimed) {
      try {
        await this.assertLease(message);
        const conversation = await this.prisma.whatsAppConversation.findUnique({
          where: { id: message.conversationId },
          select: {
            status: true,
            lastInboundAt: true,
            customer: { select: { whatsappMarketingOptOutAt: true } },
          },
        });
        const windowStillOpen =
          conversation?.lastInboundAt !== null &&
          conversation?.lastInboundAt !== undefined &&
          Date.now() - conversation.lastInboundAt.getTime() <=
            24 * 60 * 60 * 1000;
        if (
          !conversation ||
          conversation.status !==
            (message.origin === 'HUMAN' ? 'HUMAN_ACTIVE' : 'BOT_ACTIVE') ||
          conversation.customer.whatsappMarketingOptOutAt ||
          !windowStillOpen
        ) {
          throw new PermanentDeliveryError(
            'Envio cancelado: conversa pausada, opt-out ou janela de atendimento encerrada.',
          );
        }
        // Persist the provider ID before local conversation finalization. If the
        // following transaction fails, a retry can reconcile without resending.
        const providerMessageId =
          message.providerMessageId ?? (await this.sendToMeta(message));
        if (!message.providerMessageId) {
          const persisted = await this.prisma.whatsAppOutbox.updateMany({
            where: {
              id: message.id,
              status: WhatsAppOutboxStatus.PROCESSING,
              leaseToken: message.leaseToken,
              providerMessageId: null,
            },
            data: { providerMessageId },
          });
          if (persisted.count !== 1) {
            // A Meta ja aceitou a mensagem. Mesmo sem a lease, preservar o ID
            // evita que o proximo worker envie novamente ao reconciliar o Outbox.
            await this.prisma.whatsAppOutbox.updateMany({
              where: {
                id: message.id,
                status: {
                  in: [
                    WhatsAppOutboxStatus.PENDING,
                    WhatsAppOutboxStatus.PROCESSING,
                  ],
                },
                providerMessageId: null,
              },
              data: { providerMessageId },
            });
            throw new Error(
              'Lease perdida apos aceitacao da Meta; ID preservado para reconciliacao.',
            );
          }
        }
        await this.prisma.$transaction(async (tx) => {
          const finalized = await tx.whatsAppOutbox.updateMany({
            where: {
              id: message.id,
              status: WhatsAppOutboxStatus.PROCESSING,
              leaseToken: message.leaseToken,
            },
            data: {
              status: WhatsAppOutboxStatus.SENT,
              providerMessageId,
              sentAt: new Date(),
              lockedAt: null,
              leaseToken: null,
              lastError: null,
            },
          });
          if (finalized.count !== 1)
            throw new Error('Lease perdida antes da finalizacao do Outbox.');
          await tx.whatsAppConversationMessage.create({
            data: {
              conversationId: message.conversationId,
              providerMessageId,
              direction: 'OUTBOUND',
              status: 'SENT',
              body: message.body,
              occurredAt: new Date(),
              metadata: { outboxId: message.id },
            },
          });
          await tx.whatsAppConversation.update({
            where: { id: message.conversationId },
            data: { lastOutboundAt: new Date(), lastMessageAt: new Date() },
          });
        });
        await this.deliveryStatuses?.processPending().catch(() => {
          this.logger.warn('Falha ao reconciliar callbacks Meta pendentes.');
        });
        sent += 1;
      } catch (error) {
        const permanent = error instanceof PermanentDeliveryError;
        const terminal = permanent || message.attempts >= this.maxAttempts;
        const safeError = this.safeError(error);
        const released = await this.prisma.whatsAppOutbox.updateMany({
          where: {
            id: message.id,
            status: WhatsAppOutboxStatus.PROCESSING,
            leaseToken: message.leaseToken,
          },
          data: {
            status: permanent
              ? WhatsAppOutboxStatus.FAILED
              : terminal
                ? WhatsAppOutboxStatus.DEAD
                : WhatsAppOutboxStatus.PENDING,
            nextAttemptAt: new Date(
              Date.now() +
                Math.min(60_000 * 2 ** (message.attempts - 1), 3_600_000),
            ),
            lockedAt: null,
            leaseToken: null,
            lastError: safeError,
          },
        });
        if (released.count !== 1) {
          this.logger.warn(
            'Worker ignorou erro ap?s perder a lease; outboxId=' + message.id,
          );
          continue;
        }
        if (permanent) failed += 1;
        else if (terminal) dead += 1;
        else retrying += 1;
        this.logger.error(
          'Falha ao enviar mensagem WhatsApp; outboxId=' +
            message.id +
            '; tentativa=' +
            message.attempts,
        );
      }
    }
    return { claimed: claimed.length, sent, retrying, failed, dead };
  }

  private async assertLease(message: ClaimedOutboxMessage): Promise<void> {
    const renewed = await this.prisma.whatsAppOutbox.updateMany({
      where: {
        id: message.id,
        status: WhatsAppOutboxStatus.PROCESSING,
        leaseToken: message.leaseToken,
      },
      data: { lockedAt: new Date() },
    });
    if (renewed.count !== 1)
      throw new Error('Lease do Outbox nao pertence mais a este worker.');
  }

  private async sendToMeta(message: ClaimedOutboxMessage): Promise<string> {
    const token = this.config.get<string>('META_WHATSAPP_ACCESS_TOKEN');
    const phoneNumberId = this.config.get<string>(
      'META_WHATSAPP_PHONE_NUMBER_ID',
    );
    const version =
      this.config.get<string>('META_GRAPH_API_VERSION') ?? 'v23.0';
    if (
      !token ||
      !phoneNumberId ||
      !/^v\d+\.\d+$/.test(version) ||
      !/^\d{5,30}$/.test(phoneNumberId)
    ) {
      throw new ServiceUnavailableException(
        'Credenciais de envio da Meta nÃ£o configuradas corretamente.',
      );
    }
    const response = await fetch(
      'https://graph.facebook.com/' +
        version +
        '/' +
        phoneNumberId +
        '/messages',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: message.recipientE164.replace('+', ''),
          type: 'text',
          text: { preview_url: false, body: message.body },
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const payload = (await response
      .json()
      .catch(() => null)) as MetaSendResponse | null;
    const providerMessageId = payload?.messages?.[0]?.id;
    if (!response.ok || !providerMessageId) {
      const message =
        'Meta API HTTP ' +
        response.status +
        ': ' +
        (payload?.error?.message ?? 'resposta invÃ¡lida');
      if (
        response.status >= 400 &&
        response.status < 500 &&
        ![408, 425, 429].includes(response.status)
      ) {
        throw new PermanentDeliveryError(message);
      }
      throw new Error(message);
    }
    return providerMessageId;
  }

  private safeError(error: unknown): string {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido de envio';
    const configuredToken = this.config.get<string>(
      'META_WHATSAPP_ACCESS_TOKEN',
    );
    const redacted = configuredToken
      ? message.split(configuredToken).join('[REDACTED]')
      : message;

    return redacted
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/access_token(?:=|:)\s*[^&\s]+/gi, 'access_token=[REDACTED]')
      .replace(/[\r\n\t]/g, ' ')
      .slice(0, 500);
  }
}
