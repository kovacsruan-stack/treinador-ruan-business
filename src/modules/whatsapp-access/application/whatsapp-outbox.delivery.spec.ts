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
    customer: { whatsappOptInAt: new Date(), whatsappMarketingOptOutAt: null },
  };

  const configValues: Record<string, string | undefined> = {
    META_WHATSAPP_ACCESS_TOKEN: 'test-access-token',
    APP_ENVIRONMENT: 'production',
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

  it('does not call Meta when transactional consent was revoked before delivery', async () => {
    const { prisma } = createPrisma({
      conversation: {
        ...activeConversation,
        customer: {
          whatsappOptInAt: null,
          whatsappMarketingOptOutAt: null,
        },
      },
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const service = new WhatsAppOutboxService(prisma as never, createConfig());
    const result = await service.processBatch(10);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({ sent: 0, failed: 1 });
    fetchMock.mockRestore();
  });

  it('does not call Meta when the last inbound timestamp is in the future', async () => {
    const { prisma, updateMany } = createPrisma({
      conversation: {
        ...activeConversation,
        lastInboundAt: new Date(Date.now() + 60_000),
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
      expect(updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'FAILED' }),
        }),
      );
    } finally {
      fetchMock.mockRestore();
    }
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
        customer: {
          whatsappOptInAt: new Date(),
          whatsappMarketingOptOutAt: null,
        },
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
            providerMessageId: { not: null },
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

  it('sends queued messages through the configured Evolution API adapter', async () => {
    Object.assign(configValues, {
      WHATSAPP_PROVIDER: 'evolution',
      EVOLUTION_API_URL: 'http://127.0.0.1:8080',
      EVOLUTION_API_KEY: 'e'.repeat(48),
      EVOLUTION_INSTANCE_NAME: 'Atendente',
    });
    const { prisma, tx } = createPrisma();
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      json: () =>
        Promise.resolve({
          key: { id: 'BAE5E1A2B3C4D5F6' },
          status: 'PENDING',
        }),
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
        new URL('http://127.0.0.1:8080/message/sendText/Atendente'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            apikey: 'e'.repeat(48),
          }),
          body: JSON.stringify({
            number: '5531999999999',
            text: message.body,
            delay: 0,
            linkPreview: false,
          }),
        }),
      );
      expect(tx.whatsAppOutbox.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'SENT',
            providerMessageId: 'BAE5E1A2B3C4D5F6',
          }),
        }),
      );
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('lists and reconciles ambiguous deliveries (CONFIRMED_SENT, RETRY, CANCEL) without blind automatic resends', async () => {
    const expiredLock = new Date(Date.now() - 10 * 60 * 1000);
    const ambiguousRecord = {
      id: 'outbox-ambiguous-1',
      conversationId: 'conversation-1',
      idempotencyKey: 'key-ambiguous-1',
      origin: 'AI',
      body: 'Mensagem de confirmação',
      status: 'PROCESSING',
      attempts: 1,
      lockedAt: expiredLock,
      providerMessageId: null,
      lastError: null,
      createdAt: expiredLock,
      updatedAt: expiredLock,
    };

    const tx = {
      whatsAppOutbox: {
        findUnique: jest.fn().mockResolvedValue(ambiguousRecord),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      whatsAppConversationMessage: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      whatsAppConversation: {
        update: jest.fn().mockResolvedValue({}),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-reconcile' }),
      },
    };

    const prisma = {
      whatsAppOutbox: {
        findMany: jest.fn().mockResolvedValue([ambiguousRecord]),
      },
      $transaction: jest.fn(
        async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
      ),
    };

    const service = new WhatsAppOutboxService(prisma as never, createConfig());

    const list = await service.listAmbiguousDeliveries();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('outbox-ambiguous-1');

    // Reconcile as CONFIRMED_SENT when Meta actually accepted the message
    const confirmed = await service.reconcileAmbiguousDelivery({
      outboxId: 'outbox-ambiguous-1',
      resolution: 'CONFIRMED_SENT',
      providerMessageId: 'wamid.HBgNNTUzMTk5OTk5OTk5ORUCABEYEjA',
      reason: 'Confirmado via webhook de status da Meta',
    });
    expect(confirmed).toEqual({
      id: 'outbox-ambiguous-1',
      status: 'SENT',
      resolution: 'CONFIRMED_SENT',
      providerMessageId: 'wamid.HBgNNTUzMTk5OTk5OTk5ORUCABEYEjA',
    });
    expect(tx.whatsAppConversationMessage.create).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'WHATSAPP_OUTBOX_AMBIGUOUS_RECONCILED_SENT',
        }),
      }),
    );

    // Reconcile as RETRY when confirmed that Meta did not receive the message
    const retried = await service.reconcileAmbiguousDelivery({
      outboxId: 'outbox-ambiguous-1',
      resolution: 'RETRY',
      reason: 'Confirmado timeout local antes do handshake TLS com a Meta',
    });
    expect(retried.status).toBe('PENDING');

    // Reconcile as CANCEL when operator cancels ambiguous message
    const canceled = await service.reconcileAmbiguousDelivery({
      outboxId: 'outbox-ambiguous-1',
      resolution: 'CANCEL',
      reason: 'Atendimento assumido manualmente pelo treinador',
    });
    expect(canceled.status).toBe('FAILED');
  });
});
