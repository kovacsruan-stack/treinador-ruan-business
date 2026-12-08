import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ConversationOrchestratorService } from '../application/conversation-orchestrator.service';
import { AiProviderGateway } from '../application/ai-provider.gateway';
import { WhatsAppAdminController } from './whatsapp-admin.controller';

describe('WhatsAppAdminController knowledge governance', () => {
  const tx = {
    whatsAppKnowledgeEntry: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    auditLog: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
    whatsAppConversation: { findMany: jest.fn(), findUnique: jest.fn() },
    whatsAppConversationMessage: { findMany: jest.fn() },
    whatsAppKnowledgeEntry: { findMany: jest.fn() },
  };
  const conversations = {
    takeOver: jest.fn(),
    resumeAutomation: jest.fn(),
  };
  const aiProviders = { getProviderReadiness: jest.fn() };
  const controller = new WhatsAppAdminController(
    prisma as unknown as PrismaService,
    conversations as unknown as ConversationOrchestratorService,
    aiProviders as unknown as AiProviderGateway,
  );

  const validEntry = {
    title: 'Progressão de treino',
    category: 'treinamento',
    content: 'Aumente a carga somente mantendo a execução adequada.',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    tx.auditLog.create.mockResolvedValue({ id: 'audit-1' });
  });

  it('returns provider readiness without exposing credentials', () => {
    const readiness = {
      primary: {
        provider: 'openai',
        model: 'gpt-6-luna',
        credentialConfigured: true,
        enabled: true,
      },
      fallbackPolicy: {
        enabled: false,
        dataSharingApproved: false,
        active: false,
      },
      fallbacks: [
        {
          provider: 'gemini',
          model: 'gemini-3.5-flash',
          credentialConfigured: true,
          modelConfigured: true,
          enabled: false,
        },
      ],
    };
    aiProviders.getProviderReadiness.mockReturnValue(readiness);

    expect(controller.getAiProviderReadiness()).toEqual(readiness);
    expect(JSON.stringify(readiness)).not.toContain('apiKey');
    expect(JSON.stringify(readiness)).not.toContain('secret');
  });

  it('creates knowledge entries and audit records in the same transaction', async () => {
    const created = {
      id: 'knowledge-1',
      category: 'TREINAMENTO',
      version: 1,
      status: 'DRAFT',
    };
    tx.whatsAppKnowledgeEntry.create.mockResolvedValue(created);

    await expect(controller.createKnowledge(validEntry)).resolves.toBe(created);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.whatsAppKnowledgeEntry.create).toHaveBeenCalledWith({
      data: {
        title: validEntry.title,
        category: 'TREINAMENTO',
        content: validEntry.content,
        createdBy: 'internal-admin',
        updatedBy: 'internal-admin',
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'WHATSAPP_KNOWLEDGE_CREATED',
        entityType: 'WhatsAppKnowledgeEntry',
        entityId: 'knowledge-1',
      }),
    });
  });

  it('moves edited published knowledge back to draft and audits the version change', async () => {
    tx.whatsAppKnowledgeEntry.findUnique.mockResolvedValue({
      id: 'knowledge-1',
      version: 4,
    });
    const updated = {
      id: 'knowledge-1',
      version: 5,
      status: 'DRAFT',
      category: 'TREINAMENTO',
    };
    tx.whatsAppKnowledgeEntry.update.mockResolvedValue(updated);

    await expect(
      controller.updateKnowledge('knowledge-1', validEntry),
    ).resolves.toBe(updated);

    expect(tx.whatsAppKnowledgeEntry.update).toHaveBeenCalledWith({
      where: { id: 'knowledge-1' },
      data: {
        title: validEntry.title,
        category: 'TREINAMENTO',
        content: validEntry.content,
        status: 'DRAFT',
        version: { increment: 1 },
        updatedBy: 'internal-admin',
        publishedAt: null,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'WHATSAPP_KNOWLEDGE_UPDATED',
        entityId: 'knowledge-1',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        metadata: expect.objectContaining({
          previousVersion: 4,
          version: 5,
          status: 'DRAFT',
        }),
      }),
    });
  });

  it('audits publication and increments the knowledge version', async () => {
    tx.whatsAppKnowledgeEntry.findUnique.mockResolvedValue({
      id: 'knowledge-1',
      version: 2,
      status: 'DRAFT',
    });
    const publishedAt = new Date();
    tx.whatsAppKnowledgeEntry.update.mockImplementation(
      ({ data }: { data: { publishedAt: Date | null } }) =>
        Promise.resolve({
          id: 'knowledge-1',
          version: 3,
          status: 'PUBLISHED',
          publishedAt: data.publishedAt,
        }),
    );

    const result = (await controller.updateKnowledgeStatus('knowledge-1', {
      status: 'PUBLISHED',
    })) as { version: number; status: string; publishedAt: Date };

    expect(result).toMatchObject({ version: 3, status: 'PUBLISHED' });
    expect(result.publishedAt).toBeInstanceOf(Date);
    expect(result.publishedAt.getTime()).toBeGreaterThanOrEqual(
      publishedAt.getTime(),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'WHATSAPP_KNOWLEDGE_PUBLISHED',
        entityId: 'knowledge-1',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        metadata: expect.objectContaining({
          previousStatus: 'DRAFT',
          status: 'PUBLISHED',
          previousVersion: 2,
          version: 3,
        }),
      }),
    });
  });

  it('does not create a new version or audit entry for an idempotent status update', async () => {
    const current = {
      id: 'knowledge-1',
      version: 3,
      status: 'PUBLISHED',
    };
    tx.whatsAppKnowledgeEntry.findUnique.mockResolvedValue(current);

    await expect(
      controller.updateKnowledgeStatus('knowledge-1', {
        status: 'PUBLISHED',
      }),
    ).resolves.toBe(current);

    expect(tx.whatsAppKnowledgeEntry.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('rejects edits to missing knowledge entries without writing audit data', async () => {
    tx.whatsAppKnowledgeEntry.findUnique.mockResolvedValue(null);

    await expect(
      controller.updateKnowledge('missing-id', validEntry),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.whatsAppKnowledgeEntry.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('rejects invalid knowledge content before opening a transaction', async () => {
    await expect(
      controller.createKnowledge({
        ...validEntry,
        content: 'short',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('propagates audit failures so the knowledge change transaction rolls back', async () => {
    const auditError = new Error('audit database unavailable');
    tx.whatsAppKnowledgeEntry.create.mockResolvedValue({
      id: 'knowledge-1',
      category: 'TREINAMENTO',
      version: 1,
      status: 'DRAFT',
    });
    tx.auditLog.create.mockRejectedValue(auditError);

    await expect(controller.createKnowledge(validEntry)).rejects.toBe(
      auditError,
    );
  });
});
