import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  ConversationMessageDirection,
  ConversationMessageStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

const MAX_FUTURE_STATUS_CLOCK_SKEW_MS = 5 * 60 * 1000;

export interface MetaDeliveryStatus {
  id: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
}

@Injectable()
export class MetaWhatsAppDeliveryStatusService {
  constructor(private readonly prisma: PrismaService) {}

  async persistAndApply(statuses: MetaDeliveryStatus[]): Promise<number> {
    const validStatuses = statuses.filter((item) => this.isValid(item));
    if (validStatuses.length === 0) return 0;

    await this.prisma.webhookEvent.createMany({
      data: validStatuses.map((item) => ({
        provider: 'meta_whatsapp',
        providerEventId: createHash('sha256')
          .update([item.id, item.status, item.timestamp].join('|'))
          .digest('hex'),
        eventType: 'message.status',
        payload: {
          id: item.id,
          status: item.status,
          timestamp: item.timestamp,
        },
      })),
      skipDuplicates: true,
    });

    return this.processPending();
  }

  async processPending(batchSize = 100): Promise<number> {
    const limit = Math.min(Math.max(Math.trunc(batchSize) || 100, 1), 500);
    const events = await this.prisma.webhookEvent.findMany({
      where: {
        provider: 'meta_whatsapp',
        eventType: 'message.status',
        processedAt: null,
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { id: true, payload: true },
    });

    let updated = 0;
    for (const event of events) {
      const payload = event.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        continue;
      }

      const candidate = payload as Record<string, unknown>;
      if (
        typeof candidate.id !== 'string' ||
        typeof candidate.status !== 'string' ||
        typeof candidate.timestamp !== 'string' ||
        !['sent', 'delivered', 'read', 'failed'].includes(candidate.status)
      ) {
        continue;
      }

      const status: MetaDeliveryStatus = {
        id: candidate.id,
        status: candidate.status as MetaDeliveryStatus['status'],
        timestamp: candidate.timestamp,
      };
      if (!this.isValid(status)) continue;

      await this.apply([status]);
      const message = await this.prisma.whatsAppConversationMessage.findFirst({
        where: {
          providerMessageId: status.id,
          direction: ConversationMessageDirection.OUTBOUND,
        },
        select: { id: true },
      });

      // Evento sem mensagem correspondente permanece pendente para reconciliação.
      if (!message) continue;

      const marked = await this.prisma.webhookEvent.updateMany({
        where: { id: event.id, processedAt: null },
        data: { processedAt: new Date() },
      });
      if (marked.count === 1) updated += 1;
    }

    return updated;
  }

  async apply(statuses: MetaDeliveryStatus[]): Promise<number> {
    let updated = 0;

    for (const item of statuses) {
      if (!this.isValid(item)) continue;

      const occurredAt = new Date(Number(item.timestamp) * 1000);
      const nextStatus = this.mapStatus(item.status);
      if (!nextStatus) continue;

      // A concorrência entre callbacks (ex.: delivered/read) não pode descartar
      // uma transição mais avançada quando dois workers leem o mesmo estado.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const message = await this.prisma.whatsAppConversationMessage.findFirst(
          {
            where: {
              providerMessageId: item.id,
              direction: ConversationMessageDirection.OUTBOUND,
            },
            select: { id: true, status: true, metadata: true },
          },
        );
        if (!message) {
          // O callback pode chegar antes do commit que grava a resposta do envio.
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 50));
            continue;
          }
          break;
        }
        if (!this.canAdvance(message.status, nextStatus)) break;

        const metadata =
          message.metadata &&
          typeof message.metadata === 'object' &&
          !Array.isArray(message.metadata)
            ? (message.metadata as Record<string, Prisma.JsonValue>)
            : {};

        const previousStatusAt =
          typeof metadata.deliveryStatusAt === 'string'
            ? Date.parse(metadata.deliveryStatusAt)
            : Number.NaN;
        if (
          Number.isFinite(previousStatusAt) &&
          occurredAt.getTime() < previousStatusAt
        ) {
          break;
        }

        const result = await this.prisma.whatsAppConversationMessage.updateMany(
          {
            where: {
              id: message.id,
              status: message.status,
              metadata: { equals: message.metadata ?? Prisma.DbNull },
            },
            data: {
              status: nextStatus,
              metadata: {
                ...metadata,
                deliveryStatusAt: occurredAt.toISOString(),
                deliveryStatus: item.status,
              },
            },
          },
        );

        if (result.count === 1) {
          updated += 1;
          break;
        }
      }
    }

    return updated;
  }

  private isValid(item: MetaDeliveryStatus): boolean {
    return (
      typeof item.id === 'string' &&
      item.id.length <= 180 &&
      /^wamid\.[A-Za-z0-9._=-]+$/.test(item.id) &&
      typeof item.timestamp === 'string' &&
      /^\d{8,15}$/.test(item.timestamp) &&
      Number.isFinite(Number(item.timestamp)) &&
      !Number.isNaN(new Date(Number(item.timestamp) * 1000).getTime()) &&
      Number(item.timestamp) * 1000 <=
        Date.now() + MAX_FUTURE_STATUS_CLOCK_SKEW_MS
    );
  }

  private canAdvance(
    current: ConversationMessageStatus,
    next: ConversationMessageStatus,
  ): boolean {
    if (current === next) return false;
    if (
      current === ConversationMessageStatus.READ ||
      current === ConversationMessageStatus.FAILED
    ) {
      return false;
    }
    if (
      current === ConversationMessageStatus.DELIVERED &&
      next !== ConversationMessageStatus.READ
    ) {
      return false;
    }
    if (
      current === ConversationMessageStatus.SENT &&
      next === ConversationMessageStatus.SENT
    ) {
      return false;
    }
    return true;
  }

  private mapStatus(
    status: MetaDeliveryStatus['status'],
  ): ConversationMessageStatus | null {
    switch (status) {
      case 'sent':
        return ConversationMessageStatus.SENT;
      case 'delivered':
        return ConversationMessageStatus.DELIVERED;
      case 'read':
        return ConversationMessageStatus.READ;
      case 'failed':
        return ConversationMessageStatus.FAILED;
      default:
        return null;
    }
  }
}
