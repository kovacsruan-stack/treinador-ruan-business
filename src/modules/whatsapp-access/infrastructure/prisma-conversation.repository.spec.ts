import { ResourceNotFoundError } from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { PrismaConversationRepository } from './prisma-conversation.repository';

describe('PrismaConversationRepository staff actions', () => {
  function createRepository(updateCount = 1) {
    const tx = {
      whatsAppConversation: {
        updateMany: jest.fn().mockResolvedValue({ count: updateCount }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };
    const transaction = jest
      .fn()
      .mockImplementation(
        async (callback: (transaction: typeof tx) => Promise<void>) =>
          callback(tx),
      );
    const prisma = {
      $transaction: transaction,
    } as unknown as PrismaService;

    return {
      repository: new PrismaConversationRepository(prisma),
      tx,
      transaction,
    };
  }

  it('persists inbound message, opt-out and audit data in one transaction', async () => {
    const occurredAt = new Date('2026-11-24T12:00:00.000Z');
    const conversation = {
      id: 'conversation-1',
      status: 'BOT_PAUSED',
      automationEnabled: false,
    };
    const tx = {
      whatsAppConversation: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue(conversation),
      },
      whatsAppConversationMessage: {
        create: jest.fn().mockResolvedValue({ id: 'message-1' }),
      },
      customer: {
        update: jest.fn().mockResolvedValue({
          whatsappMarketingOptOutAt: occurredAt,
        }),
        findUnique: jest
          .fn()
          .mockResolvedValue({ whatsappMarketingOptOutAt: null }),
      },
      customerConsentEvent: {
        create: jest.fn().mockResolvedValue({ id: 'consent-event-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };
    const transaction = jest
      .fn()
      .mockImplementation(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
    const prisma = {
      $transaction: transaction,
    } as unknown as PrismaService;
    const repository = new PrismaConversationRepository(prisma);

    await expect(
      repository.persistInboundMessage({
        customerId: 'customer-1',
        providerMessageId: 'wamid-opt-out',
        body: 'PARAR',
        occurredAt,
        intent: 'OPT_OUT',
        status: 'BOT_PAUSED',
        automationEnabled: false,
        optOut: true,
      }),
    ).resolves.toEqual({
      duplicate: false,
      conversationId: 'conversation-1',
      customerId: 'customer-1',
      status: 'BOT_PAUSED',
      automationEnabled: false,
      optedOutAt: occurredAt,
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.whatsAppConversation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customerId: 'customer-1' },
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({
          customerId: 'customer-1',
          status: 'BOT_PAUSED',
          automationEnabled: false,
          lastInboundAt: occurredAt,
        }),
      }),
    );
    expect(tx.whatsAppConversationMessage.create).toHaveBeenCalledWith({
      data: {
        conversationId: 'conversation-1',
        providerMessageId: 'wamid-opt-out',
        direction: 'INBOUND',
        status: 'RECEIVED',
        body: 'PARAR',
        intent: 'OPT_OUT',
        occurredAt,
      },
    });
    expect(tx.customer.update).toHaveBeenCalledWith({
      where: { id: 'customer-1' },
      data: { whatsappMarketingOptOutAt: occurredAt },
      select: { whatsappMarketingOptOutAt: true },
    });
    expect(tx.customerConsentEvent.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        customerId: 'customer-1',
        purpose: 'MARKETING_COMMUNICATION',
        channel: 'WHATSAPP',
        action: 'REVOKED',
        source: 'whatsapp_inbound',
        policyVersion: 'marketing-v1',
        consentText: 'Solicitação de revogação recebida por mensagem PARAR.',
        occurredAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        idempotencyKey: expect.stringMatching(/^whatsapp-optout:[a-f0-9]{64}$/),
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'WHATSAPP_OPT_OUT_RECORDED',
        entityId: 'conversation-1',
      }),
    });
  });
  it('does not let stale inbound events move conversation or opt-out timestamps backwards', async () => {
    const staleOccurredAt = new Date('2026-11-20T12:00:00.000Z');
    const latestInboundAt = new Date('2026-11-24T12:00:00.000Z');
    const latestMessageAt = new Date('2026-11-24T13:00:00.000Z');
    const latestOptOutAt = new Date('2026-11-23T12:00:00.000Z');
    const tx = {
      whatsAppConversation: {
        findUnique: jest.fn().mockResolvedValue({
          lastInboundAt: latestInboundAt,
          lastMessageAt: latestMessageAt,
        }),
        upsert: jest.fn().mockResolvedValue({
          id: 'conversation-1',
          status: 'BOT_PAUSED',
          automationEnabled: false,
        }),
      },
      whatsAppConversationMessage: {
        create: jest.fn().mockResolvedValue({ id: 'message-stale' }),
      },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          whatsappMarketingOptOutAt: latestOptOutAt,
        }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const transaction = jest
      .fn()
      .mockImplementation(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
    const prisma = { $transaction: transaction } as unknown as PrismaService;
    const repository = new PrismaConversationRepository(prisma);

    await expect(
      repository.persistInboundMessage({
        customerId: 'customer-1',
        providerMessageId: 'wamid-stale-opt-out',
        body: 'PARAR',
        occurredAt: staleOccurredAt,
        intent: 'OPT_OUT',
        status: 'BOT_PAUSED',
        automationEnabled: false,
        optOut: true,
      }),
    ).resolves.toMatchObject({
      optedOutAt: latestOptOutAt,
      status: 'BOT_PAUSED',
    });

    expect(tx.whatsAppConversation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        update: expect.objectContaining({
          lastInboundAt: latestInboundAt,
          lastMessageAt: latestMessageAt,
        }),
      }),
    );
    expect(tx.customer.update.mock.calls).toHaveLength(0);
  });
  it('updates human takeover and writes its audit record in one transaction', async () => {
    const { repository, tx, transaction } = createRepository();
    const at = new Date();

    await repository.takeOver('conversation-1', 'staff-1', at);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.whatsAppConversation.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'conversation-1',
        status: { not: 'CLOSED' },
      },
      data: {
        status: 'HUMAN_ACTIVE',
        automationEnabled: false,
        humanAssignedTo: 'staff-1',
        humanTakenOverAt: at,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorType: 'STAFF',
        actorId: 'staff-1',
        action: 'WHATSAPP_HUMAN_TAKEOVER',
        entityType: 'WhatsAppConversation',
        entityId: 'conversation-1',
      },
    });
  });

  it('does not write a takeover audit record when no active conversation is updated', async () => {
    const { repository, tx } = createRepository(0);

    await expect(
      repository.takeOver('conversation-closed', 'staff-1', new Date()),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);

    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('resumes automation and writes its audit record in one transaction', async () => {
    const { repository, tx, transaction } = createRepository();
    const at = new Date();

    await repository.resumeAutomation('conversation-1', 'staff-1', at);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.whatsAppConversation.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'conversation-1',
        status: 'HUMAN_ACTIVE',
        automationEnabled: false,
      },
      data: {
        status: 'BOT_ACTIVE',
        automationEnabled: true,
        humanAssignedTo: null,
        humanTakenOverAt: null,
        lastMessageAt: at,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorType: 'STAFF',
        actorId: 'staff-1',
        action: 'WHATSAPP_AUTOMATION_RESUMED',
        entityType: 'WhatsAppConversation',
        entityId: 'conversation-1',
      },
    });
  });

  it('does not write a resume audit record when the conversation is not under human control', async () => {
    const { repository, tx } = createRepository(0);

    await expect(
      repository.resumeAutomation('conversation-1', 'staff-1', new Date()),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);

    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('rolls back the state transition when audit persistence fails', async () => {
    const { repository, tx } = createRepository();
    const auditError = new Error('Audit storage unavailable');
    tx.auditLog.create.mockRejectedValue(auditError);

    await expect(
      repository.takeOver('conversation-1', 'staff-1', new Date()),
    ).rejects.toBe(auditError);
  });
});
