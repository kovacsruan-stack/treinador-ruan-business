import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';

describe('WhatsAppOutboxService', () => {
  const findUnique = jest.fn();
  const upsert = jest.fn();
  const auditCreate = jest.fn().mockResolvedValue({ id: 'audit-human-1' });
  const transactionFindUnique = jest.fn();
  const transactionCreate = jest.fn();
  const transaction = {
    whatsAppOutbox: {
      findUnique: transactionFindUnique,
      create: transactionCreate,
    },
    auditLog: { create: auditCreate },
  };
  const transactionRun = jest.fn(
    (callback: (tx: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  const prisma = {
    whatsAppConversation: { findUnique },
    whatsAppOutbox: { upsert },
    auditLog: { create: auditCreate },
    $transaction: transactionRun,
  } as unknown as PrismaService;
  const config = { get: jest.fn() } as unknown as ConfigService;
  const service = new WhatsAppOutboxService(prisma, config);

  beforeEach(() => jest.clearAllMocks());

  it('marks queued messages as failed without retry after opt-out', async () => {
    const now = new Date();
    const update = jest.fn().mockResolvedValue({});
    let leaseToken: string | null = null;
    const updateMany = jest.fn(
      (args: { data?: { leaseToken?: string | null } }) => {
        if (args.data?.leaseToken) leaseToken = args.data.leaseToken;
        return Promise.resolve({ count: 1 });
      },
    );
    const outbox = {
      updateMany,
      findMany: jest.fn().mockResolvedValue([{ id: 'outbox-1' }]),
      findUnique: jest.fn().mockImplementation(() => ({
        id: 'outbox-1',
        conversationId: 'conversation-1',
        recipientE164: '+5511999999999',
        body: 'Mensagem pendente',
        attempts: 1,
        leaseToken,
      })),
      update,
    };
    const conversations = {
      findUnique: jest.fn().mockResolvedValue({
        status: 'BOT_ACTIVE',
        lastInboundAt: now,
        customer: { whatsappMarketingOptOutAt: now },
      }),
    };
    const processPrisma = {
      whatsAppOutbox: outbox,
      whatsAppConversation: conversations,
    } as unknown as PrismaService;
    const processService = new WhatsAppOutboxService(processPrisma, config);

    await expect(processService.processBatch()).resolves.toEqual({
      claimed: 1,
      sent: 0,
      retrying: 0,
      failed: 1,
      dead: 0,
    });
    expect(updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          id: 'outbox-1',
          status: 'PROCESSING',
          // Jest matcher returns any; keep suppression scoped to this assertion.
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          leaseToken: expect.any(String),
        },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
  });

  it('does not retry permanent Meta API 4xx responses', async () => {
    const update = jest.fn().mockResolvedValue({});
    let leaseToken: string | null = null;
    const updateMany = jest.fn(
      (args: { data?: { leaseToken?: string | null } }) => {
        if (args.data?.leaseToken) leaseToken = args.data.leaseToken;
        return Promise.resolve({ count: 1 });
      },
    );
    const outbox = {
      updateMany,
      findMany: jest.fn().mockResolvedValue([{ id: 'outbox-400' }]),
      findUnique: jest.fn().mockImplementation(() => ({
        id: 'outbox-400',
        conversationId: 'conversation-1',
        recipientE164: '+5511999999999',
        body: 'Mensagem de teste',
        attempts: 1,
        leaseToken,
      })),
      update,
    };
    const conversations = {
      findUnique: jest.fn().mockResolvedValue({
        status: 'BOT_ACTIVE',
        lastInboundAt: new Date(),
        customer: { whatsappMarketingOptOutAt: null },
      }),
    };
    const processPrisma = {
      whatsAppOutbox: outbox,
      whatsAppConversation: conversations,
    } as unknown as PrismaService;
    const metaConfig = {
      get: jest.fn((key: string) => {
        const values: Record<string, string> = {
          META_WHATSAPP_ACCESS_TOKEN: 'test-token',
          META_WHATSAPP_PHONE_NUMBER_ID: '12345678901',
          META_GRAPH_API_VERSION: 'v23.0',
        };
        return values[key];
      }),
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error: { message: 'Invalid parameter' } }),
    } as unknown as Response);

    try {
      const processService = new WhatsAppOutboxService(
        processPrisma,
        metaConfig,
      );
      await expect(processService.processBatch()).resolves.toEqual({
        claimed: 1,
        sent: 0,
        retrying: 0,
        failed: 1,
        dead: 0,
      });
      expect(updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            id: 'outbox-400',
            status: 'PROCESSING',
            // Jest matcher returns any; keep suppression scoped to this assertion.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            leaseToken: expect.any(String),
          },
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          data: expect.objectContaining({ status: 'FAILED' }),
        }),
      );
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('redacts configured access tokens from persisted delivery errors', () => {
    const metaConfig = {
      get: jest.fn((key: string) =>
        key === 'META_WHATSAPP_ACCESS_TOKEN' ? 'test-token-secret' : undefined,
      ),
    } as unknown as ConfigService;
    const processService = new WhatsAppOutboxService(prisma, metaConfig);

    expect(
      processService['safeError'](
        new Error(
          'Bearer test-token-secret; access_token=other-secret; test-token-secret',
        ),
      ),
    ).toBe('Bearer [REDACTED] access_token=[REDACTED] [REDACTED]');
  });

  it('rejects messages after opt-out', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: new Date(),
      },
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-1',
        body: 'Ola!',
      }),
    ).rejects.toThrow('A conversa nÃ£o permite envio automÃ¡tico.');
  });

  it('rejects free-form messages outside the 24-hour window', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-2',
        body: 'Ola!',
      }),
    ).rejects.toThrow('template aprovado pela Meta');
  });

  it('queues a reply idempotently inside the service window', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    upsert.mockResolvedValue({
      id: 'outbox-1',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Ola!',
      origin: 'AI',
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-3',
        body: 'Ola!',
      }),
    ).resolves.toEqual({ id: 'outbox-1', status: 'PENDING' });
    expect(upsert).toHaveBeenCalled();
  });

  it('rejects reuse of an idempotency key after the recipient phone changes', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511888888888',
        whatsappMarketingOptOutAt: null,
      },
    });
    upsert.mockResolvedValue({
      id: 'outbox-1',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Ola!',
      origin: 'AI',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-phone-change',
        body: 'Ola!',
      }),
    ).rejects.toThrow('chave de idempotencia ja foi utilizada');
  });

  it('rejects reuse of an idempotency key with different content', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    upsert.mockResolvedValue({
      id: 'outbox-1',
      status: 'PENDING',
      conversationId: 'conversation-1',
      body: 'Mensagem original',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-3',
        body: 'ConteÃºdo diferente',
      }),
    ).rejects.toThrow('chave de idempotencia ja foi utilizada');
  });

  it('queues human replies and audits atomically without storing content', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'HUMAN_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    transactionFindUnique.mockResolvedValue(null);
    transactionCreate.mockResolvedValue({
      id: 'outbox-human-1',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Resposta humana',
      origin: 'HUMAN',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-1',
        body: 'Resposta humana',
        origin: 'HUMAN',
      }),
    ).resolves.toEqual({ id: 'outbox-human-1', status: 'PENDING' });

    expect(transactionRun).toHaveBeenCalled();
    expect(transactionCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ origin: 'HUMAN' }),
      }),
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          action: 'WHATSAPP_HUMAN_REPLY_QUEUED',
          entityId: 'outbox-human-1',
          metadata: { conversationId: 'conversation-1', bodyLength: 15 },
        }),
      }),
    );
    expect(upsert).not.toHaveBeenCalled();
  });

  it('does not duplicate audit when a human reply idempotency key already exists', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'HUMAN_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    transactionFindUnique.mockResolvedValue({
      id: 'outbox-human-existing',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Resposta humana',
      origin: 'HUMAN',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-existing',
        body: 'Resposta humana',
        origin: 'HUMAN',
      }),
    ).resolves.toEqual({ id: 'outbox-human-existing', status: 'PENDING' });

    expect(transactionCreate).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });
  it('rejects a human reply when the conversation is not in HUMAN_ACTIVE', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-2',
        body: 'Resposta humana',
        origin: 'HUMAN',
      }),
    ).rejects.toThrow('A conversa nÃ£o estÃ¡ sob atendimento humano');
    expect(upsert).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });
});
