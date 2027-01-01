import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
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
import { isWithinWhatsAppCustomerServiceWindow } from '../domain/whatsapp-customer-service-window.policy';
import { calculateWhatsAppRetryDelayMs } from '../domain/retry-backoff.policy';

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
  messageType: string;
  mediaUrl: string | null;
  mediaFilename: string | null;
  attempts: number;
  origin: string;
  providerMessageId: string | null;
  leaseToken: string;
}

interface MetaSendResponse {
  messages?: Array<{ id?: string }>;
  error?: { message?: string };
}

interface EvolutionSendResponse {
  key?: { id?: string };
  message?: { key?: { id?: string } };
  messageRaw?: { key?: { id?: string } };
  data?: { key?: { id?: string } };
  messages?: Array<{ id?: string }>;
  error?: { message?: string | string[] };
  response?: { message?: string | string[] };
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
    document?: { url: string; filename: string };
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
      throw new TypeError('Dados de envio invÃƒÂ¡lidos.');
    if ((!body && !input.document) || body.length > 4096)
      throw new TypeError('Mensagem deve conter texto ou documento vÃ¡lido.');
    if (input.document) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(input.document.url);
      } catch {
        throw new TypeError('URL do documento invÃ¡lida.');
      }
      if (
        parsedUrl.protocol !== 'https:' ||
        parsedUrl.username ||
        parsedUrl.password ||
        !input.document.filename.trim() ||
        input.document.filename.length > 255 ||
        input.document.filename.includes('/') ||
        input.document.filename.includes('\\') ||
        /[\r\n]/.test(input.document.filename)
      )
        throw new TypeError(
          'Documento deve usar URL HTTPS e nome de arquivo seguro.',
        );
    }

    const conversation = await this.prisma.whatsAppConversation.findUnique({
      where: { id: input.conversationId },
      select: {
        id: true,
        status: true,
        lastInboundAt: true,
        customer: {
          select: {
            phoneE164: true,
            whatsappOptInAt: true,
            whatsappMarketingOptOutAt: true,
          },
        },
      },
    });
    if (!conversation) throw new TypeError('Conversa nÃƒÂ£o encontrada.');
    const origin = input.origin ?? 'AI';
    const expectedStatus = origin === 'HUMAN' ? 'HUMAN_ACTIVE' : 'BOT_ACTIVE';
    if (
      conversation.status !== expectedStatus ||
      !conversation.customer.whatsappOptInAt ||
      conversation.customer.whatsappMarketingOptOutAt
    )
      throw new TypeError(
        origin === 'HUMAN'
          ? 'A conversa nÃƒÂ£o estÃƒÂ¡ sob atendimento humano ou possui opt-out.'
          : 'A conversa nÃƒÂ£o permite envio automÃƒÂ¡tico.',
      );
    const withinWindow = isWithinWhatsAppCustomerServiceWindow(
      conversation.lastInboundAt,
    );
    if (!withinWindow)
      throw new TypeError(
        'Fora da janela de atendimento de 24 horas: use um template aprovado pela Meta.',
      );

    const messageData: {
      conversationId: string;
      idempotencyKey: string;
      recipientE164: string;
      body: string;
      messageType: string;
      mediaUrl: string | null;
      mediaFilename: string | null;
      origin: string;
      status: WhatsAppOutboxStatus;
    } = {
      conversationId: conversation.id,
      idempotencyKey: input.idempotencyKey,
      recipientE164: conversation.customer.phoneE164,
      body: body || input.document?.filename || 'Documento',
      messageType: input.document ? 'document' : 'text',
      mediaUrl: input.document?.url ?? null,
      mediaFilename: input.document?.filename ?? null,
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
                messageType: true,
                mediaUrl: true,
                mediaFilename: true,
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
                messageType: true,
                mediaUrl: true,
                mediaFilename: true,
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
              messageType: true,
              mediaUrl: true,
              mediaFilename: true,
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
        messageType: true,
        mediaUrl: true,
        mediaFilename: true,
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
      messageType: string;
      mediaUrl: string | null;
      mediaFilename: string | null;
      origin: string;
    },
    expected: {
      conversationId: string;
      recipientE164: string;
      body: string;
      messageType: string;
      mediaUrl: string | null;
      mediaFilename: string | null;
      origin: string;
    },
  ): void {
    if (
      existing.conversationId !== expected.conversationId ||
      existing.recipientE164 !== expected.recipientE164 ||
      existing.body !== expected.body ||
      existing.messageType !== expected.messageType ||
      existing.mediaUrl !== expected.mediaUrl ||
      existing.mediaFilename !== expected.mediaFilename ||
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
    // Recupera leases abandonadas apÃƒÂ³s queda do worker.
    await this.prisma.whatsAppOutbox.updateMany({
      where: {
        status: WhatsAppOutboxStatus.PROCESSING,
        lockedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) },
        // Never blindly retry a request whose Meta acceptance is unknown.
        providerMessageId: { not: null },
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
          messageType: true,
          mediaUrl: true,
          mediaFilename: true,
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
            customer: {
              select: {
                whatsappOptInAt: true,
                whatsappMarketingOptOutAt: true,
              },
            },
          },
        });
        const windowStillOpen = isWithinWhatsAppCustomerServiceWindow(
          conversation?.lastInboundAt,
        );
        if (
          !conversation ||
          conversation.status !==
            (message.origin === 'HUMAN' ? 'HUMAN_ACTIVE' : 'BOT_ACTIVE') ||
          !conversation.customer.whatsappOptInAt ||
          conversation.customer.whatsappMarketingOptOutAt ||
          !windowStillOpen
        ) {
          throw new PermanentDeliveryError(
            'Envio cancelado: consentimento ausente, conversa pausada, opt-out ou janela de atendimento encerrada.',
          );
        }
        // Persist the provider ID before local conversation finalization. If the
        // following transaction fails, a retry can reconcile without resending.
        const providerMessageId =
          message.providerMessageId ??
          (await this.sendThroughConfiguredProvider(message));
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
                calculateWhatsAppRetryDelayMs(message.attempts, message.id),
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

  async listAmbiguousDeliveries(staleAfterMs = 5 * 60 * 1000): Promise<
    Array<{
      id: string;
      conversationId: string;
      idempotencyKey: string;
      origin: string;
      attempts: number;
      lockedAt: Date | null;
      lastError: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>
  > {
    const safeWindow =
      Number.isFinite(staleAfterMs) && staleAfterMs >= 1_000
        ? Math.trunc(staleAfterMs)
        : 5 * 60 * 1000;
    const cutoff = new Date(Date.now() - safeWindow);
    return await this.prisma.whatsAppOutbox.findMany({
      where: {
        status: WhatsAppOutboxStatus.PROCESSING,
        lockedAt: { lt: cutoff },
        providerMessageId: null,
      },
      orderBy: { lockedAt: 'asc' },
      take: 100,
      select: {
        id: true,
        conversationId: true,
        idempotencyKey: true,
        origin: true,
        attempts: true,
        lockedAt: true,
        lastError: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async reconcileAmbiguousDelivery(input: {
    outboxId: string;
    resolution: 'CONFIRMED_SENT' | 'RETRY' | 'CANCEL';
    providerMessageId?: string;
    reason?: string;
    actorId?: string;
    staleAfterMs?: number;
  }): Promise<{
    id: string;
    status: WhatsAppOutboxStatus;
    resolution: 'CONFIRMED_SENT' | 'RETRY' | 'CANCEL';
    providerMessageId: string | null;
  }> {
    if (!input?.outboxId || typeof input.outboxId !== 'string') {
      throw new BadRequestException('Identificador da outbox invÃ¡lido.');
    }
    if (!['CONFIRMED_SENT', 'RETRY', 'CANCEL'].includes(input.resolution)) {
      throw new BadRequestException(
        'ResoluÃ§Ã£o de reconciliaÃ§Ã£o invÃ¡lida. Use CONFIRMED_SENT, RETRY ou CANCEL.',
      );
    }

    const providerMessageId = input.providerMessageId?.trim() ?? null;
    if (input.resolution === 'CONFIRMED_SENT') {
      if (
        !providerMessageId ||
        providerMessageId.length > 180 ||
        !/^wamid\.[A-Za-z0-9._=-]+$/.test(providerMessageId)
      ) {
        throw new BadRequestException(
          'providerMessageId vÃ¡lido (formato wamid.*) Ã© obrigatÃ³rio para confirmar entrega.',
        );
      }
    }

    const reason = input.reason?.trim() ?? '';
    if (
      (input.resolution === 'RETRY' || input.resolution === 'CANCEL') &&
      (reason.length < 5 || reason.length > 300)
    ) {
      throw new BadRequestException(
        'Motivo de reconciliaÃ§Ã£o obrigatÃ³rio (5 a 300 caracteres) antes de reenviar ou cancelar entrega ambÃ­gua.',
      );
    }

    const staleWindow =
      Number.isFinite(input.staleAfterMs) && (input.staleAfterMs ?? 0) >= 1_000
        ? Math.trunc(input.staleAfterMs!)
        : 5 * 60 * 1000;
    const staleCutoff = new Date(Date.now() - staleWindow);
    const actorId = input.actorId?.trim() || 'local-admin';

    const result = await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.whatsAppOutbox.findUnique({
          where: { id: input.outboxId },
          select: {
            id: true,
            conversationId: true,
            body: true,
            messageType: true,
            mediaUrl: true,
            mediaFilename: true,
            status: true,
            lockedAt: true,
            providerMessageId: true,
            attempts: true,
          },
        });
        if (!current) {
          throw new BadRequestException(
            'Mensagem da outbox nÃ£o encontrada para reconciliaÃ§Ã£o.',
          );
        }
        if (
          current.status !== WhatsAppOutboxStatus.PROCESSING ||
          current.providerMessageId !== null ||
          (current.lockedAt !== null && current.lockedAt >= staleCutoff)
        ) {
          throw new ConflictException(
            'Apenas entregas em estado ambÃ­guo (PROCESSING com lease expirado e sem providerMessageId) podem ser reconciliadas.',
          );
        }

        if (input.resolution === 'CONFIRMED_SENT') {
          const updated = await tx.whatsAppOutbox.updateMany({
            where: {
              id: current.id,
              status: WhatsAppOutboxStatus.PROCESSING,
              providerMessageId: null,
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
          if (updated.count !== 1) {
            throw new ConflictException(
              'O estado da mensagem mudou durante a reconciliaÃ§Ã£o.',
            );
          }

          const existingMsg = await tx.whatsAppConversationMessage.findUnique({
            where: { providerMessageId: providerMessageId! },
            select: { id: true },
          });
          if (!existingMsg) {
            await tx.whatsAppConversationMessage.create({
              data: {
                conversationId: current.conversationId,
                providerMessageId: providerMessageId!,
                direction: 'OUTBOUND',
                status: 'SENT',
                body: current.body,
                occurredAt: new Date(),
                metadata: { outboxId: current.id, reconciledAmbiguous: true },
              },
            });
          }

          await tx.whatsAppConversation.update({
            where: { id: current.conversationId },
            data: { lastOutboundAt: new Date(), lastMessageAt: new Date() },
          });

          await tx.auditLog.create({
            data: {
              actorType: 'STAFF',
              actorId,
              action: 'WHATSAPP_OUTBOX_AMBIGUOUS_RECONCILED_SENT',
              entityType: 'WhatsAppOutbox',
              entityId: current.id,
              metadata: {
                conversationId: current.conversationId,
                providerMessageId,
                previousAttempts: current.attempts,
                reason: reason || 'provider_delivery_confirmed',
              },
            },
          });

          return {
            id: current.id,
            status: WhatsAppOutboxStatus.SENT,
            resolution: input.resolution,
            providerMessageId,
          };
        }

        if (input.resolution === 'RETRY') {
          const updated = await tx.whatsAppOutbox.updateMany({
            where: {
              id: current.id,
              status: WhatsAppOutboxStatus.PROCESSING,
              providerMessageId: null,
            },
            data: {
              status: WhatsAppOutboxStatus.PENDING,
              lockedAt: null,
              leaseToken: null,
              nextAttemptAt: new Date(),
              lastError: ('Reconciliado para reenvio: ' + reason).slice(0, 500),
            },
          });
          if (updated.count !== 1) {
            throw new ConflictException(
              'O estado da mensagem mudou durante a reconciliaÃ§Ã£o.',
            );
          }

          await tx.auditLog.create({
            data: {
              actorType: 'STAFF',
              actorId,
              action: 'WHATSAPP_OUTBOX_AMBIGUOUS_RECONCILED_RETRY',
              entityType: 'WhatsAppOutbox',
              entityId: current.id,
              metadata: {
                conversationId: current.conversationId,
                previousAttempts: current.attempts,
                reason,
              },
            },
          });

          return {
            id: current.id,
            status: WhatsAppOutboxStatus.PENDING,
            resolution: input.resolution,
            providerMessageId: null,
          };
        }

        const updated = await tx.whatsAppOutbox.updateMany({
          where: {
            id: current.id,
            status: WhatsAppOutboxStatus.PROCESSING,
            providerMessageId: null,
          },
          data: {
            status: WhatsAppOutboxStatus.FAILED,
            lockedAt: null,
            leaseToken: null,
            lastError: (
              'Cancelado na reconciliaÃ§Ã£o de entrega ambÃ­gua: ' + reason
            ).slice(0, 500),
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException(
            'O estado da mensagem mudou durante a reconciliaÃ§Ã£o.',
          );
        }

        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId,
            action: 'WHATSAPP_OUTBOX_AMBIGUOUS_RECONCILED_CANCELED',
            entityType: 'WhatsAppOutbox',
            entityId: current.id,
            metadata: {
              conversationId: current.conversationId,
              previousAttempts: current.attempts,
              reason,
            },
          },
        });

        return {
          id: current.id,
          status: WhatsAppOutboxStatus.FAILED,
          resolution: input.resolution,
          providerMessageId: null,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (input.resolution === 'CONFIRMED_SENT') {
      await this.deliveryStatuses?.processPending().catch(() => {
        this.logger.warn(
          'Falha ao reconciliar callbacks Meta pendentes apÃ³s confirmaÃ§Ã£o.',
        );
      });
    }

    return result;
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

  private async sendThroughConfiguredProvider(
    message: ClaimedOutboxMessage,
  ): Promise<string> {
    // Trava de ambiente: fora de produção, WhatsApp só sai para números da
    // allowlist de teste (WHATSAPP_TEST_ALLOWLIST). Homologação com worker
    // ligado nunca manda mensagem real para cliente.
    const appEnvironment = (this.config.get<string>('APP_ENVIRONMENT') ?? '')
      .trim()
      .toLowerCase();
    if (appEnvironment !== 'production') {
      const allowlist = (
        this.config.get<string>('WHATSAPP_TEST_ALLOWLIST') ?? ''
      )
        .split(',')
        .map((entry) => entry.replace(/\D/g, ''))
        .filter(Boolean);
      const recipient = message.recipientE164.replace(/\D/g, '');
      if (!allowlist.includes(recipient)) {
        throw new PermanentDeliveryError(
          'WhatsApp bloqueado fora de produção: destinatário fora da WHATSAPP_TEST_ALLOWLIST.',
        );
      }
    }
    const provider = (
      this.config.get<string>('WHATSAPP_PROVIDER') ?? 'meta'
    ).toLowerCase();

    if (provider === 'evolution') return this.sendToEvolution(message);
    if (provider === 'meta') return this.sendToMeta(message);

    throw new ServiceUnavailableException(
      'Provedor de WhatsApp não suportado.',
    );
  }

  private async sendToEvolution(
    message: ClaimedOutboxMessage,
  ): Promise<string> {
    const baseUrl = this.config.get<string>('EVOLUTION_API_URL')?.trim();
    const apiKey = this.config.get<string>('EVOLUTION_API_KEY');
    const instance = this.config.get<string>('EVOLUTION_INSTANCE_NAME')?.trim();

    if (!baseUrl || !apiKey || apiKey.length < 32 || !instance) {
      throw new ServiceUnavailableException(
        'Configuração da Evolution API incompleta.',
      );
    }

    let parsedBaseUrl: URL;
    try {
      parsedBaseUrl = new URL(baseUrl);
    } catch {
      throw new ServiceUnavailableException('URL da Evolution API inválida.');
    }
    if (
      !['http:', 'https:'].includes(parsedBaseUrl.protocol) ||
      parsedBaseUrl.username ||
      parsedBaseUrl.password ||
      parsedBaseUrl.search ||
      parsedBaseUrl.hash
    ) {
      throw new ServiceUnavailableException(
        'URL da Evolution API deve ser HTTP(S), sem credenciais ou parâmetros.',
      );
    }

    const isProduction = this.config.get<string>('NODE_ENV') === 'production';
    if (isProduction && parsedBaseUrl.protocol !== 'https:') {
      throw new ServiceUnavailableException(
        'Evolution API deve usar HTTPS em produção.',
      );
    }

    const isDocument = message.messageType === 'document';
    const endpoint = isDocument ? 'sendMedia' : 'sendText';
    const url = new URL(
      '/message/' + endpoint + '/' + encodeURIComponent(instance),
      parsedBaseUrl,
    );
    const number = message.recipientE164.replace(/\D/g, '');
    if (!/^\d{8,15}$/.test(number)) {
      throw new PermanentDeliveryError(
        'Número de destino inválido para Evolution API.',
      );
    }

    const body = isDocument
      ? {
          number,
          mediatype: 'document',
          mimetype: message.mediaFilename?.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : 'application/octet-stream',
          media: message.mediaUrl,
          fileName: message.mediaFilename,
          caption: message.body,
        }
      : {
          number,
          text: message.body,
          delay: 0,
          linkPreview: false,
        };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });

    const payload = (await response
      .json()
      .catch(() => null)) as EvolutionSendResponse | null;
    const providerMessageId =
      payload?.key?.id ??
      payload?.message?.key?.id ??
      payload?.data?.key?.id ??
      payload?.messageRaw?.key?.id ??
      payload?.messages?.[0]?.id;

    if (!response.ok || !providerMessageId) {
      const rawMessage =
        payload?.response?.message ??
        payload?.error?.message ??
        payload?.message;
      const providerError = Array.isArray(rawMessage)
        ? rawMessage.filter((item) => typeof item === 'string').join('; ')
        : typeof rawMessage === 'string'
          ? rawMessage
          : 'resposta inválida';
      const errorMessage =
        'Evolution API HTTP ' + response.status + ': ' + providerError;

      if (
        response.status >= 400 &&
        response.status < 500 &&
        ![408, 425, 429].includes(response.status)
      ) {
        throw new PermanentDeliveryError(errorMessage);
      }
      throw new Error(errorMessage);
    }

    return providerMessageId;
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
        'Credenciais de envio da Meta nÃƒÂ£o configuradas corretamente.',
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
          type: message.messageType === 'document' ? 'document' : 'text',
          ...(message.messageType === 'document'
            ? {
                document: {
                  link: message.mediaUrl,
                  filename: message.mediaFilename,
                  caption: message.body,
                },
              }
            : { text: { preview_url: false, body: message.body } }),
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
        (payload?.error?.message ?? 'resposta invÃƒÂ¡lida');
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
    const evolutionKey = this.config.get<string>('EVOLUTION_API_KEY');
    const metaRedacted = configuredToken
      ? message.split(configuredToken).join('[REDACTED]')
      : message;
    const redacted = evolutionKey
      ? metaRedacted.split(evolutionKey).join('[REDACTED]')
      : metaRedacted;

    return redacted
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/(?:sk|rk|whsec)_[A-Za-z0-9_]+/g, '[REDACTED]')
      .replace(
        /\b(access_token|refresh_token|client_secret|authorization)\b\s*(?:=|:)\s*["']?[^&\s,;"'}]+(?:\s+[^&\s,;"'}]+)?["']?/gi,
        '$1=[REDACTED]',
      )
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\+?\d[\d ()-]{7,}\d/g, '[PHONE]')
      .replace(/[\r\n\t]/g, ' ')
      .slice(0, 500);
  }
}
