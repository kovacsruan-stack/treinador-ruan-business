import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';

describe('WhatsAppOutboxService', () => {
  it('rejects enqueue when transactional WhatsApp consent is absent', async () => {
    const findUnique = jest.fn().mockResolvedValue({
      id: 'conversation-no-consent',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappOptInAt: null,
        whatsappMarketingOptOutAt: null,
      },
    });
    const service = new WhatsAppOutboxService(
      { whatsAppConversation: { findUnique } } as never,
      { get: jest.fn() } as never,
    );
    await expect(
      service.enqueue({
        conversationId: 'conversation-no-consent',
        idempotencyKey: 'consent-required',
        body: 'Mensagem transacional de teste',
      }),
    ).rejects.toThrow(/autom/);
  });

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

  it('only recovers stale outbox leases when Meta acceptance is confirmed', async () => {
    let recoveryArgs:
      | {
          where: {
            status: string;
            lockedAt: { lt: Date };
            providerMessageId: { not: null };
          };
          data: {
            status: string;
            lockedAt: null;
            leaseToken: null;
            nextAttemptAt: Date;
          };
        }
      | undefined;
    const updateMany = jest.fn((args: NonNullable<typeof recoveryArgs>) => {
      recoveryArgs = args;
      return Promise.resolve({ count: 0 });
    });
    const findMany = jest.fn().mockResolvedValue([]);
    const processPrisma = {
      whatsAppOutbox: { updateMany, findMany },
    } as unknown as PrismaService;
    const processService = new WhatsAppOutboxService(processPrisma, config);

    await expect(processService.processBatch()).resolves.toEqual({
      claimed: 0,
      sent: 0,
      retrying: 0,
      failed: 0,
      dead: 0,
    });

    expect(recoveryArgs?.where.status).toBe('PROCESSING');
    expect(recoveryArgs?.where.lockedAt.lt).toBeInstanceOf(Date);
    expect(recoveryArgs?.where.providerMessageId.not).toBeNull();
    expect(recoveryArgs?.data.status).toBe('PENDING');
    expect(recoveryArgs?.data.lockedAt).toBeNull();
    expect(recoveryArgs?.data.leaseToken).toBeNull();
    expect(recoveryArgs?.data.nextAttemptAt).toBeInstanceOf(Date);
  });
  it('redacts credentials and personal identifiers from delivery errors', () => {
    const safe = service['safeError'](
      new Error(
        'Bearer meta-configured-secret sk_test_secret whsec_secret client@example.com +5511999999999',
      ),
    );

    expect(safe).not.toContain('meta-configured-secret');
    expect(safe).not.toContain('sk_test_secret');
    expect(safe).not.toContain('whsec_secret');
    expect(safe).not.toContain('client@example.com');
    expect(safe).not.toContain('+5511999999999');
    expect(safe).toContain('[REDACTED]');
    expect(safe).toContain('[EMAIL]');
    expect(safe).toContain('[PHONE]');
  });

  it('rejects enqueue when the last inbound timestamp is in the future', async () => {
    findUnique.mockResolvedValueOnce({
      id: 'conversation-future-inbound',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(Date.now() + 60_000),
      customer: {
        phoneE164: '+5511999999999',
        whatsappOptInAt: new Date(),
        whatsappMarketingOptOutAt: null,
      },
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-future-inbound',
        idempotencyKey: 'future-inbound',
        body: 'Mensagem de teste',
      }),
    ).rejects.toThrow(/24 horas/);

    expect(upsert).not.toHaveBeenCalled();
  });

  it('marks queued messages as failed without retry after opt-out', async () => {
    const now = new Date();
    const update = jest.fn().mockResolvedValue({});
    let leaseToken: string | null = null;
    const updateMany = jest.fn(
      (args: { data?: { leaseToken?: string | null; status?: string } }) => {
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
        customer: {
          whatsappOptInAt: new Date(),
          whatsappMarketingOptOutAt: now,
        },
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
      (args: { data?: { leaseToken?: string | null; status?: string } }) => {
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
        customer: {
          whatsappOptInAt: new Date(),
          whatsappMarketingOptOutAt: null,
        },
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
          APP_ENVIRONMENT: 'production',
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
          'Bearer test-token-secret; access_token=other-secret; refresh_token: refresh-secret; client_secret="client-secret"; authorization: Basic abc123; test-token-secret',
        ),
      ),
    ).toBe(
      'Bearer [REDACTED] access_token=[REDACTED]; refresh_token=[REDACTED]; client_secret=[REDACTED]; authorization=[REDACTED]; [REDACTED]',
    );
  });

  it('rejects messages after opt-out', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(),
      customer: {
        phoneE164: '+5511999999999',
        whatsappOptInAt: new Date(),
        whatsappMarketingOptOutAt: new Date(),
      },
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'reply-1',
        body: 'Ola!',
      }),
    ).rejects.toThrow(/permite envio autom/);
  });

  it('rejects free-form messages outside the 24-hour window', async () => {
    findUnique.mockResolvedValue({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      lastInboundAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      customer: {
        phoneE164: '+5511999999999',
        whatsappOptInAt: new Date(),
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
        whatsappOptInAt: new Date(),
        whatsappMarketingOptOutAt: null,
      },
    });
    upsert.mockResolvedValue({
      id: 'outbox-1',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Ola!',
      messageType: 'text',
      mediaUrl: null,
      mediaFilename: null,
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
        whatsappOptInAt: new Date(),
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
        whatsappOptInAt: new Date(),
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
        whatsappOptInAt: new Date(),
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
      messageType: 'text',
      mediaUrl: null,
      mediaFilename: null,
      origin: 'HUMAN',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-1',
        body: 'Resposta humana',
        messageType: 'text',
        mediaUrl: null,
        mediaFilename: null,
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
        whatsappOptInAt: new Date(),
        whatsappMarketingOptOutAt: null,
      },
    });
    transactionFindUnique.mockResolvedValue({
      id: 'outbox-human-existing',
      status: 'PENDING',
      conversationId: 'conversation-1',
      recipientE164: '+5511999999999',
      body: 'Resposta humana',
      messageType: 'text',
      mediaUrl: null,
      mediaFilename: null,
      origin: 'HUMAN',
    });

    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-existing',
        body: 'Resposta humana',
        messageType: 'text',
        mediaUrl: null,
        mediaFilename: null,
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
        whatsappOptInAt: new Date(),
        whatsappMarketingOptOutAt: null,
      },
    });
    await expect(
      service.enqueue({
        conversationId: 'conversation-1',
        idempotencyKey: 'human:reply-2',
        body: 'Resposta humana',
        messageType: 'text',
        mediaUrl: null,
        mediaFilename: null,
        origin: 'HUMAN',
      }),
    ).rejects.toThrow(/atendimento humano/);
    expect(upsert).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });
});
