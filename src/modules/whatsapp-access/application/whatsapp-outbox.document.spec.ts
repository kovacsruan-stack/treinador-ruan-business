import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';

describe('WhatsAppOutboxService document delivery', () => {
  const conversation = {
    id: 'conversation-document',
    status: 'BOT_ACTIVE',
    lastInboundAt: new Date(),
    customer: {
      phoneE164: '+5511999999999',
      whatsappOptInAt: new Date(),
      whatsappMarketingOptOutAt: null,
    },
  };

  it('queues a public HTTPS document with a stable idempotency key', async () => {
    const upsert = jest.fn((args: { create: Record<string, unknown> }) =>
      Promise.resolve({
        id: 'outbox-document-1',
        status: 'PENDING',
        ...args.create,
      }),
    );
    const prisma = {
      whatsAppConversation: {
        findUnique: jest.fn().mockResolvedValue(conversation),
      },
      whatsAppOutbox: { upsert },
    } as unknown as PrismaService;
    const service = new WhatsAppOutboxService(prisma, {
      get: jest.fn(),
    } as unknown as ConfigService);

    await expect(
      service.enqueue({
        conversationId: conversation.id,
        idempotencyKey: 'order:order-123:student-guide:v1',
        body: 'Guia de acesso em anexo.',
        document: {
          url: 'https://api.example.com/assets/guia-acesso-aluno.pdf',
          filename: 'guia-acesso-aluno.pdf',
        },
      }),
    ).resolves.toEqual({ id: 'outbox-document-1', status: 'PENDING' });

    expect(upsert).toHaveBeenCalledTimes(1);
    const call = upsert.mock.calls[0]?.[0];
    expect(call?.create).toMatchObject({
      messageType: 'document',
      mediaUrl: 'https://api.example.com/assets/guia-acesso-aluno.pdf',
      mediaFilename: 'guia-acesso-aluno.pdf',
      body: 'Guia de acesso em anexo.',
      idempotencyKey: 'order:order-123:student-guide:v1',
    });
  });

  it.each([
    'http://api.example.com/guide.pdf',
    'https://user:password@api.example.com/guide.pdf',
    'javascript:alert(1)',
  ])('rejects unsafe document URL %s', async (url) => {
    const findUnique = jest.fn();
    const prisma = {
      whatsAppConversation: { findUnique },
      whatsAppOutbox: { upsert: jest.fn() },
    } as unknown as PrismaService;
    const service = new WhatsAppOutboxService(prisma, {
      get: jest.fn(),
    } as unknown as ConfigService);

    await expect(
      service.enqueue({
        conversationId: conversation.id,
        idempotencyKey: 'unsafe-document-url',
        body: 'Guia',
        document: { url, filename: 'guia.pdf' },
      }),
    ).rejects.toThrow(/URL HTTPS|URL do documento/);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects unsafe document filenames', async () => {
    const findUnique = jest.fn();
    const prisma = {
      whatsAppConversation: { findUnique },
      whatsAppOutbox: { upsert: jest.fn() },
    } as unknown as PrismaService;
    const service = new WhatsAppOutboxService(prisma, {
      get: jest.fn(),
    } as unknown as ConfigService);

    await expect(
      service.enqueue({
        conversationId: conversation.id,
        idempotencyKey: 'unsafe-document-filename',
        body: 'Guia',
        document: {
          url: 'https://api.example.com/guide.pdf',
          filename: '../private.pdf',
        },
      }),
    ).rejects.toThrow('nome de arquivo seguro');
    expect(findUnique).not.toHaveBeenCalled();
  });
});
