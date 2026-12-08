import { createHash } from 'node:crypto';
import {
  ConversationMessageDirection,
  ConversationMessageStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';

describe('MetaWhatsAppDeliveryStatusService', () => {
  const findFirst = jest.fn();
  const updateMany = jest.fn<
    Promise<{ count: number }>,
    [Prisma.WhatsAppConversationMessageUpdateManyArgs]
  >();
  const webhookCreateMany = jest.fn<
    Promise<{ count: number }>,
    [Prisma.WebhookEventCreateManyArgs]
  >();
  const webhookFindMany = jest.fn();
  const webhookUpdateMany = jest.fn<
    Promise<{ count: number }>,
    [Prisma.WebhookEventUpdateManyArgs]
  >();
  const prisma = {
    whatsAppConversationMessage: { findFirst, updateMany },
    webhookEvent: {
      createMany: webhookCreateMany,
      findMany: webhookFindMany,
      updateMany: webhookUpdateMany,
    },
  } as unknown as PrismaService;
  const service = new MetaWhatsAppDeliveryStatusService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
    webhookCreateMany.mockResolvedValue({ count: 1 });
    webhookFindMany.mockResolvedValue([]);
    webhookUpdateMany.mockResolvedValue({ count: 1 });
  });

  it('updates an outbound message to delivered and preserves existing metadata', async () => {
    findFirst.mockResolvedValue({
      id: 'message-1',
      status: ConversationMessageStatus.SENT,
      metadata: { outboxId: 'outbox-1' },
    });

    await expect(
      service.apply([
        {
          id: 'wamid.message-1',
          status: 'delivered',
          timestamp: '1795440000',
        },
      ]),
    ).resolves.toBe(1);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        providerMessageId: 'wamid.message-1',
        direction: ConversationMessageDirection.OUTBOUND,
      },
      select: { id: true, status: true, metadata: true },
    });
    expect(updateMany.mock.calls[0]?.[0]).toMatchObject({
      where: { id: 'message-1', status: ConversationMessageStatus.SENT },
      data: {
        status: ConversationMessageStatus.DELIVERED,
        metadata: {
          outboxId: 'outbox-1',
          deliveryStatus: 'delivered',
        },
      },
    });
  });

  it('does not regress a read message when an older delivered event arrives', async () => {
    findFirst.mockResolvedValue({
      id: 'message-1',
      status: ConversationMessageStatus.READ,
      metadata: { deliveryStatusAt: '2026-11-23T12:00:00.000Z' },
    });

    await expect(
      service.apply([
        {
          id: 'wamid.message-1',
          status: 'delivered',
          timestamp: '1795430000',
        },
      ]),
    ).resolves.toBe(0);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('does not overwrite a newer delivery status with an older callback', async () => {
    findFirst.mockResolvedValue({
      id: 'message-1',
      status: ConversationMessageStatus.DELIVERED,
      metadata: { deliveryStatusAt: '2026-11-23T12:00:00.000Z' },
    });

    await expect(
      service.apply([
        {
          id: 'wamid.message-1',
          status: 'read',
          timestamp: '1795430000',
        },
      ]),
    ).resolves.toBe(0);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('retries an optimistic update when a concurrent callback advances the message', async () => {
    const deliveredAt = new Date();
    const readAt = new Date(deliveredAt.getTime() + 10_000);
    findFirst
      .mockResolvedValueOnce({
        id: 'message-1',
        status: ConversationMessageStatus.SENT,
        metadata: { outboxId: 'outbox-1' },
      })
      .mockResolvedValueOnce({
        id: 'message-1',
        status: ConversationMessageStatus.DELIVERED,
        metadata: {
          outboxId: 'outbox-1',
          deliveryStatusAt: deliveredAt.toISOString(),
        },
      });
    updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });

    await expect(
      service.apply([
        {
          id: 'wamid.message-1',
          status: 'read',
          timestamp: String(Math.floor(readAt.getTime() / 1000)),
        },
      ]),
    ).resolves.toBe(1);

    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(updateMany.mock.calls[1]?.[0]).toMatchObject({
      where: {
        id: 'message-1',
        status: ConversationMessageStatus.DELIVERED,
      },
      data: { status: ConversationMessageStatus.READ },
    });
  });

  it('persists status callbacks idempotently before processing them', async () => {
    const status = {
      id: 'wamid.durable-1',
      status: 'delivered' as const,
      timestamp: '1795440000',
    };
    findFirst.mockResolvedValue({
      id: 'message-durable',
      status: ConversationMessageStatus.SENT,
      metadata: null,
    });
    webhookFindMany.mockResolvedValue([
      {
        id: 'event-1',
        payload: status,
      },
    ]);

    await expect(service.persistAndApply([status])).resolves.toBe(1);

    expect(webhookCreateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            provider: 'meta_whatsapp',
            eventType: 'message.status',
            payload: status,
            providerEventId: createHash('sha256')
              .update([status.id, status.status, status.timestamp].join('|'))
              .digest('hex'),
          }),
        ],
        skipDuplicates: true,
      }),
    );
    expect(webhookUpdateMany).toHaveBeenCalledTimes(1);
    expect(webhookUpdateMany.mock.calls[0]?.[0].where).toMatchObject({
      id: 'event-1',
      processedAt: null,
    });
    expect(
      webhookUpdateMany.mock.calls[0]?.[0].data.processedAt,
    ).toBeInstanceOf(Date);
  });

  it('keeps orphan callbacks pending until the outbound message exists', async () => {
    webhookFindMany.mockResolvedValue([
      {
        id: 'event-orphan',
        payload: {
          id: 'wamid.not-yet-persisted',
          status: 'read',
          timestamp: '1795440000',
        },
      },
    ]);
    findFirst.mockResolvedValue(null);

    await expect(service.processPending()).resolves.toBe(0);

    expect(webhookUpdateMany).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('ignores delivery callbacks with timestamps beyond the allowed clock skew', async () => {
    const futureTimestamp = String(
      Math.floor((Date.now() + 10 * 60 * 1000) / 1000),
    );

    await expect(
      service.persistAndApply([
        {
          id: 'wamid.future-status',
          status: 'delivered',
          timestamp: futureTimestamp,
        },
      ]),
    ).resolves.toBe(0);

    expect(webhookCreateMany).not.toHaveBeenCalled();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('ignores invalid, inbound and unknown provider message IDs', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.apply([
        { id: 'invalid', status: 'sent', timestamp: '1795440000' },
        { id: 'wamid.unknown', status: 'read', timestamp: 'invalid' },
        { id: 'wamid.missing', status: 'failed', timestamp: '1795440000' },
      ]),
    ).resolves.toBe(0);

    expect(findFirst).toHaveBeenCalledTimes(3);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
