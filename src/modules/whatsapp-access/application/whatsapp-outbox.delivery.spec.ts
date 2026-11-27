/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { ConfigService } from '@nestjs/config';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';

describe('WhatsAppOutboxService delivery lifecycle', () => {
  const message = {
    id: 'outbox-1',
    conversationId: 'conversation-1',
    recipientE164: '+5531999999999',
    body: 'Sua consulta está confirmada.',
    attempts: 1,
    providerMessageId: null,
  };

  const activeConversation = {
    status: 'BOT_ACTIVE',
    lastInboundAt: new Date(),
    customer: { whatsappMarketingOptOutAt: null },
  };

  const configValues: Record<string, string | undefined> = {
    META_WHATSAPP_ACCESS_TOKEN: 'test-access-token',
    META_WHATSAPP_PHONE_NUMBER_ID: '12345678901',
    META_GRAPH_API_VERSION: 'v23.0',
  };

  function createConfig(): ConfigService {
    return {
      get: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;
  }

  function createPrisma(options?: {
    attempts?: number;
    conversation?: typeof activeConversation | null;
    claimCount?: number;
    providerMessageId?: string | null;
    loseLeaseOnPersist?: boolean;
  }) {
    const outboxUpdate = jest.fn().mockResolvedValue({});
    let claimedLeaseToken: string | null = null;
    let updateManyCall = 0;
    const updateMany = jest
      .fn()
      .mockImplementation((args: { data?: { leaseToken?: string } }) => {
        updateManyCall += 1;
        if (updateManyCall === 1) return { count: 0 };
        if (updateManyCall === 2) {
          claimedLeaseToken = args.data?.leaseToken ?? null;
          return { count: options?.claimCount ?? 1 };
        }
        if (options?.loseLeaseOnPersist && updateManyCall === 4)
          return { count: 0 };
        if (options?.loseLeaseOnPersist && updateManyCall === 6)
          return { count: 0 };
        return { count: 1 };
      });
    const tx = {
      whatsAppOutbox: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      whatsAppConversationMessage: { create: jest.fn().mockResolvedValue({}) },
      whatsAppConversation: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      whatsAppOutbox: {
        updateMany,
        findMany: jest.fn().mockResolvedValue([{ id: message.id }]),
        findUnique: jest.fn().mockImplementation(() => ({
          ...message,
          attempts: options?.attempts ?? message.attempts,
          providerMessageId:
            options?.providerMessageId ?? message.providerMessageId,
          leaseToken: claimedLeaseToken,
        })),
        update: outboxUpdate,
      },
      whatsAppConversation: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            options?.conversation === undefined
              ? activeConversation
              : options.conversation,
          ),
      },
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (transaction: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    };

    return { prisma, tx, updateMany, outboxUpdate };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(configValues, {
      META_WHATSAPP_ACCESS_TOKEN: 'test-access-token',
      META_WHATSAPP_PHONE_NUMBER_ID: '12345678901',
      META_GRAPH_API_VERSION: 'v23.0',
    });
  });

  it('sends a queued message and persists provider delivery atomically', async () => {
    const { prisma, tx } = createPrisma();
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ messages: [{ id: 'wamid.123' }] }),
    } as unknown as Response);

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch(10)).resolves.toEqual({
        claimed: 1,
        sent: 1,
        retrying: 0,
        failed: 0,
        dead: 0,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://graph.facebook.com/v23.0/12345678901/messages',
        expect.objectContaining({
          method: 'POST',
          // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
          headers: expect.objectContaining({
            Authorization: 'Bearer test-access-token',
          }),
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: '5531999999999',
            type: 'text',
            text: { preview_url: false, body: message.body },
          }),
        }),
      );
      expect(tx.whatsAppOutbox.updateMany).toHaveBeenCalledWith({
        where: {
          id: message.id,
          status: 'PROCESSING',
          leaseToken: expect.any(String),
        },
        data: expect.objectContaining({
          status: 'SENT',
          providerMessageId: 'wamid.123',
          sentAt: expect.any(Date),
          lockedAt: null,
          leaseToken: null,
          lastError: null,
        }),
      });
      expect(tx.whatsAppConversationMessage.create).toHaveBeenCalledWith({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        data: expect.objectContaining({
          conversationId: message.conversationId,
          providerMessageId: 'wamid.123',
          direction: 'OUTBOUND',
          status: 'SENT',
          body: message.body,
          metadata: { outboxId: message.id },
        }),
      });
      expect(tx.whatsAppConversation.update).toHaveBeenCalledWith({
        where: { id: message.conversationId },
        data: {
          // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
          lastOutboundAt: expect.any(Date),
          // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
          lastMessageAt: expect.any(Date),
        },
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('reconciles a persisted provider message ID without calling Meta again', async () => {
    const { prisma, tx } = createPrisma({
      providerMessageId: 'wamid.persisted',
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );
      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 1,
        retrying: 0,
        failed: 0,
        dead: 0,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(tx.whatsAppOutbox.updateMany).toHaveBeenCalledWith({
        where: {
          id: message.id,
          status: 'PROCESSING',
          leaseToken: expect.any(String),
        },
        data: expect.objectContaining({
          status: 'SENT',
          providerMessageId: 'wamid.persisted',
        }),
      });
      expect(tx.whatsAppConversationMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ providerMessageId: 'wamid.persisted' }),
      });
    } finally {
      fetchMock.mockRestore();
    }
  });
  it('schedules a retry for rate limiting and persists a sanitized error', async () => {
    const { prisma, updateMany } = createPrisma({ attempts: 2 });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 429,
      json: () =>
        Promise.resolve({
          error: { message: 'Bearer test-access-token; retry later' },
        }),
    } as unknown as Response);

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 1,
        failed: 0,
        dead: 0,
      });

      const updateCalls = updateMany.mock.calls as unknown as Array<
        [
          {
            data: {
              status: string;
              nextAttemptAt: Date;
              lockedAt: Date | null;
              lastError: string;
            };
          },
        ]
      >;
      const update = updateCalls[updateCalls.length - 1][0];
      expect(update.data.status).toBe('PENDING');
      expect(update.data.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
      expect(update.data.lockedAt).toBeNull();
      expect(update.data.lastError).not.toContain('test-access-token');
      expect(update.data.lastError).toContain('[REDACTED]');
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('moves a message to dead-letter status after exhausting retries', async () => {
    const { prisma, updateMany } = createPrisma({ attempts: 5 });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Network unavailable'));

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 0,
        failed: 0,
        dead: 1,
      });
      expect(updateMany).toHaveBeenLastCalledWith({
        where: {
          id: message.id,
          status: 'PROCESSING',
          leaseToken: expect.any(String),
        },
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        data: expect.objectContaining({
          status: 'DEAD',
          lockedAt: null,
          lastError: 'Network unavailable',
        }),
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('fails queued messages permanently when the conversation is no longer eligible', async () => {
    const { prisma, updateMany } = createPrisma({
      conversation: {
        status: 'PAUSED',
        lastInboundAt: new Date(),
        customer: { whatsappMarketingOptOutAt: null },
      },
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 0,
        failed: 1,
        dead: 0,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(updateMany).toHaveBeenLastCalledWith({
        where: {
          id: message.id,
          status: 'PROCESSING',
          leaseToken: expect.any(String),
        },
        data: expect.objectContaining({ status: 'FAILED' }),
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('does not call Meta when credentials are invalid', async () => {
    const { prisma, updateMany } = createPrisma();
    configValues.META_GRAPH_API_VERSION = 'https://attacker.example';
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 1,
        failed: 0,
        dead: 0,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(updateMany).toHaveBeenLastCalledWith({
        where: {
          id: message.id,
          status: 'PROCESSING',
          leaseToken: expect.any(String),
        },
        data: expect.objectContaining({ status: 'PENDING' }),
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('releases abandoned leases and skips messages claimed by another worker', async () => {
    const { prisma, updateMany } = createPrisma({ claimCount: 0 });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );

      await expect(service.processBatch(100)).resolves.toEqual({
        claimed: 0,
        sent: 0,
        retrying: 0,
        failed: 0,
        dead: 0,
      });
      expect(updateMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: {
            status: 'PROCESSING',
            // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
            lockedAt: { lt: expect.any(Date) },
          },
          data: {
            status: 'PENDING',
            lockedAt: null,
            leaseToken: null,
            // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
            nextAttemptAt: expect.any(Date),
          },
        }),
      );
      expect(prisma.whatsAppOutbox.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 }),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('does not finalize or release a message after losing its lease during Meta delivery', async () => {
    const { prisma, tx, updateMany } = createPrisma({
      loseLeaseOnPersist: true,
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ messages: [{ id: 'wamid.accepted' }] }),
    } as unknown as Response);

    try {
      const service = new WhatsAppOutboxService(
        prisma as never,
        createConfig(),
      );
      await expect(service.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 0,
        failed: 0,
        dead: 0,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(updateMany).toHaveBeenNthCalledWith(
        4,
        expect.objectContaining({
          where: expect.objectContaining({
            leaseToken: expect.any(String),
            providerMessageId: null,
          }),
        }),
      );
      expect(updateMany).toHaveBeenNthCalledWith(
        5,
        expect.objectContaining({
          where: {
            id: message.id,
            status: { in: ['PENDING', 'PROCESSING'] },
            providerMessageId: null,
          },
          data: { providerMessageId: 'wamid.accepted' },
        }),
      );
      expect(updateMany).toHaveBeenNthCalledWith(
        6,
        expect.objectContaining({
          where: expect.objectContaining({
            leaseToken: expect.any(String),
            status: 'PROCESSING',
          }),
        }),
      );
      expect(tx.whatsAppOutbox.updateMany).not.toHaveBeenCalled();
      expect(tx.whatsAppConversationMessage.create).not.toHaveBeenCalled();
      expect(tx.whatsAppConversation.update).not.toHaveBeenCalled();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('uses the safe default batch size for non-finite input', async () => {
    const { prisma } = createPrisma({ claimCount: 0 });
    const service = new WhatsAppOutboxService(prisma as never, createConfig());

    await expect(service.processBatch(Number.NaN)).resolves.toEqual({
      claimed: 0,
      sent: 0,
      retrying: 0,
      failed: 0,
      dead: 0,
    });

    expect(prisma.whatsAppOutbox.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 20 }),
    );
  });
});
