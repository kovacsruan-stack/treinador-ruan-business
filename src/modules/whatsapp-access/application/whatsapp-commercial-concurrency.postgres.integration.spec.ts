import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AiProviderGateway } from './ai-provider.gateway';
import { AiUsagePricingService } from './ai-usage-pricing.service';
import { CommercialQualificationService } from './commercial-qualification.service';
import { WhatsAppAgentToolExecutor } from './whatsapp-agent-tool-executor.service';
import { TreinadorRuanPromptBuilder } from './treinador-ruan-prompt.builder';
import { WhatsAppAgentRouter } from './whatsapp-agent-router.service';
import { WhatsAppAiService } from './whatsapp-ai.service';
import { WhatsAppInboundQueueService } from './whatsapp-inbound-queue.service';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
const databaseName = databaseUrl?.pathname.replace(/^\//, '');
const integrationEnabled =
  process.env.RUN_DB_INTEGRATION_TESTS === 'true' &&
  ['localhost', '127.0.0.1'].includes(databaseUrl?.hostname ?? '') &&
  databaseUrl?.port === '5432' &&
  databaseName === 'treinador_ruan_test';

(integrationEnabled ? describe : describe.skip)(
  'WhatsApp commercial concurrency PostgreSQL integration',
  () => {
    const prisma = new PrismaService();
    const makePhone = (prefix: string) =>
      prefix +
      String(randomBytes(4).readUInt32BE(0) % 100_000_000).padStart(8, '0');
    const phoneE164 = makePhone('+55119');
    const uniqueIndexPhoneE164 = makePhone('+55118');
    let customerId: string | null = null;
    let conversationId: string | null = null;

    beforeAll(async () => {
      await prisma.$connect();
      await prisma.whatsAppInboundJob.deleteMany({
        where: {
          message: {
            OR: [
              { providerMessageId: { startsWith: 'fifo-' } },
              { providerMessageId: { startsWith: 'integration-' } },
            ],
          },
        },
      });
      await prisma.whatsAppConversationMessage.deleteMany({
        where: {
          OR: [
            { providerMessageId: { startsWith: 'fifo-' } },
            { providerMessageId: { startsWith: 'integration-' } },
          ],
        },
      });
      const customer = await prisma.customer.create({
        data: {
          phoneE164,
          name: 'Concurrency Integration',
          whatsappOptInAt: new Date(),
        },
        select: { id: true },
      });
      customerId = customer.id;
      const conversation = await prisma.whatsAppConversation.create({
        data: { customerId: customer.id },
        select: { id: true },
      });
      conversationId = conversation.id;
    });

    afterAll(async () => {
      if (conversationId) {
        await prisma.whatsAppInboundJob.deleteMany({
          where: { conversationId },
        });
        await prisma.whatsAppOutbox.deleteMany({
          where: { conversationId },
        });
        await prisma.aiUsageRecord.deleteMany({
          where: { conversationId },
        });
        await prisma.whatsAppConversationMessage.deleteMany({
          where: { conversationId },
        });
        await prisma.whatsAppConversation.delete({
          where: { id: conversationId },
        });
      }
      if (customerId) {
        await prisma.customer.delete({ where: { id: customerId } });
      }
      await prisma.lead.deleteMany({
        where: {
          phoneE164: { in: [phoneE164, uniqueIndexPhoneE164] },
          source: 'whatsapp',
        },
      });
      await prisma.$disconnect();
    });

    it('serializes concurrent qualification merges without losing fields', async () => {
      if (!conversationId)
        throw new Error('Test conversation was not created.');

      const mergeField = async (field: string, value: string) =>
        prisma.$transaction(
          async (tx) => {
            const lockKey = 'conversation:' + conversationId;
            await tx.$queryRaw(
              Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text AS lock_acquired`,
            );
            const current = await tx.whatsAppConversation.findUniqueOrThrow({
              where: { id: conversationId as string },
              select: { qualificationData: true },
            });
            const previous =
              (current.qualificationData as Record<string, string> | null) ??
              {};
            await tx.whatsAppConversation.update({
              where: { id: conversationId as string },
              data: {
                qualificationData: { ...previous, [field]: value },
              },
            });
          },
          { maxWait: 15_000, timeout: 30_000 },
        );

      await Promise.all([
        mergeField('goal', 'WEIGHT_LOSS'),
        mergeField('modality', 'FUNCTIONAL'),
        mergeField('experience', 'BEGINNER'),
        mergeField('frequency', '3x_WEEK'),
      ]);

      const persisted = await prisma.whatsAppConversation.findUniqueOrThrow({
        where: { id: conversationId },
        select: { qualificationData: true },
      });
      expect(persisted.qualificationData).toEqual({
        goal: 'WEIGHT_LOSS',
        modality: 'FUNCTIONAL',
        experience: 'BEGINNER',
        frequency: '3x_WEEK',
      });
    });

    it('creates exactly one WhatsApp lead for concurrent first contact', async () => {
      const createOrUpdate = async () =>
        prisma.$transaction(
          async (tx) => {
            const lockKey = 'lead:' + phoneE164;
            await tx.$queryRaw(
              Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text AS lock_acquired`,
            );
            const existing = await tx.lead.findFirst({
              where: { phoneE164, source: 'whatsapp' },
              select: { id: true },
            });
            if (existing) return existing.id;

            const created = await tx.lead.create({
              data: {
                submissionKey: randomUUID(),
                name: 'Concurrency Integration',
                phoneE164,
                source: 'whatsapp',
                status: 'NEW',
              },
              select: { id: true },
            });
            return created.id;
          },
          { maxWait: 15_000, timeout: 30_000 },
        );

      const ids = await Promise.all(
        Array.from({ length: 3 }, () => createOrUpdate()),
      );
      const rows = await prisma.lead.findMany({
        where: { phoneE164, source: 'whatsapp' },
        select: { id: true },
      });

      expect(new Set(ids).size).toBe(1);
      expect(rows).toHaveLength(1);
    });

    it('runs the full inbound qualification flow with a mocked AI provider and real PostgreSQL', async () => {
      if (!conversationId)
        throw new Error('Test conversation was not created.');

      const inboundMessageId = 'integration-' + randomUUID();
      const idempotencyKey =
        'ai-response:' +
        createHash('sha256').update(inboundMessageId).digest('hex');
      const inboundText =
        'Quero emagrecer, treino funcional, sou iniciante, 3 vezes por semana, Ã  noite e tenho pouco tempo.';
      const now = new Date();

      await prisma.whatsAppConversation.update({
        where: { id: conversationId },
        data: {
          status: 'BOT_ACTIVE',
          automationEnabled: true,
          lastInboundAt: now,
          qualificationData: Prisma.DbNull,
          qualificationStage: null,
          lastQuestionKey: null,
        },
      });
      await prisma.whatsAppConversationMessage.create({
        data: {
          conversationId,
          providerMessageId: inboundMessageId,
          direction: 'INBOUND',
          status: 'RECEIVED',
          body: inboundText,
          intent: 'GENERAL',
          occurredAt: now,
        },
      });

      const config = {
        get: (key: string) => {
          if (key === 'OPENAI_API_KEY') return 'integration-only-key';
          if (key === 'OPENAI_MODEL') return 'gpt-6-luna';
          return undefined;
        },
      } as unknown as ConfigService;
      const outbox = new WhatsAppOutboxService(prisma, config);
      const ai = new WhatsAppAiService(
        prisma,
        outbox,
        new TreinadorRuanPromptBuilder(),
        new AiProviderGateway(config),
        new WhatsAppAgentRouter(),
        new AiUsagePricingService(config),
        new CommercialQualificationService(),
        new WhatsAppAgentToolExecutor(prisma),
      );
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            output: [
              {
                content: [
                  {
                    type: 'output_text',
                    text: 'Vamos organizar seu inÃ­cio com seguranÃ§a.',
                  },
                ],
              },
            ],
            usage: { input_tokens: 30, output_tokens: 12 },
          }),
      } as Response);

      try {
        await expect(
          ai.answerInbound({
            conversationId,
            inboundMessageId,
          }),
        ).resolves.toEqual({ queued: true });

        const conversation =
          await prisma.whatsAppConversation.findUniqueOrThrow({
            where: { id: conversationId },
            select: {
              qualificationData: true,
              qualificationStage: true,
              lastQuestionKey: true,
            },
          });
        expect(conversation.qualificationData).toEqual({
          goal: 'WEIGHT_LOSS',
          modality: 'FUNCTIONAL',
          experience: 'BEGINNER',
          frequency: '3x_WEEK',
          availability: 'EVENING',
          obstacle: 'TIME',
        });
        expect(conversation.qualificationStage).toBe('READY');
        expect(conversation.lastQuestionKey).toBeNull();

        const lead = await prisma.lead.findFirst({
          where: { phoneE164, source: 'whatsapp' },
        });
        expect(lead?.status).toBe('QUALIFIED');
        expect(lead?.qualificationData).toEqual(conversation.qualificationData);

        const queuedMessage = await prisma.whatsAppOutbox.findUnique({
          where: { idempotencyKey },
        });
        expect(queuedMessage?.status).toBe('PENDING');
        expect(queuedMessage?.body).toBe(
          'Vamos organizar seu inÃ­cio com seguranÃ§a.',
        );
        expect(fetchMock).toHaveBeenCalledTimes(1);
      } finally {
        fetchMock.mockRestore();
        await prisma.whatsAppOutbox.deleteMany({
          where: { idempotencyKey },
        });
        await prisma.aiUsageRecord.deleteMany({
          where: { conversationId },
        });
        await prisma.whatsAppConversationMessage.deleteMany({
          where: { providerMessageId: inboundMessageId },
        });
        await prisma.lead.deleteMany({
          where: { phoneE164, source: 'whatsapp' },
        });
        await prisma.whatsAppConversation.update({
          where: { id: conversationId },
          data: {
            qualificationData: Prisma.DbNull,
            qualificationStage: null,
            lastQuestionKey: null,
            lastInboundAt: null,
          },
        });
      }
    });

    it('processes queued inbound messages in strict per-conversation FIFO order', async () => {
      if (!conversationId)
        throw new Error('Test conversation was not created.');
      const olderId = 'fifo-older-' + randomUUID();
      const newerId = 'fifo-newer-' + randomUUID();
      const base = new Date(Date.now() - 30_000);
      const olderAt = new Date(base.getTime() + 1_000);
      const newerAt = new Date(base.getTime() + 2_000);
      await prisma.whatsAppConversationMessage.createMany({
        data: [
          {
            conversationId,
            providerMessageId: olderId,
            direction: 'INBOUND',
            status: 'RECEIVED',
            body: 'older',
            intent: 'GENERAL',
            occurredAt: olderAt,
          },
          {
            conversationId,
            providerMessageId: newerId,
            direction: 'INBOUND',
            status: 'RECEIVED',
            body: 'newer',
            intent: 'GENERAL',
            occurredAt: newerAt,
          },
        ],
      });
      const messages = await prisma.whatsAppConversationMessage.findMany({
        where: { providerMessageId: { in: [olderId, newerId] } },
        select: { id: true, providerMessageId: true },
      });
      const messageIds = new Map(
        messages.map((message) => [message.providerMessageId, message.id]),
      );
      await prisma.whatsAppInboundJob.createMany({
        data: [
          {
            messageId: messageIds.get(newerId) as string,
            conversationId,
            createdAt: new Date(),
          },
          {
            messageId: messageIds.get(olderId) as string,
            conversationId,
            createdAt: new Date(),
          },
        ],
      });
      const processed: string[] = [];
      const ai = {
        answerInbound: jest.fn((input: { inboundMessageId: string }) => {
          processed.push(input.inboundMessageId);
          return { queued: true };
        }),
      };
      const worker = new WhatsAppInboundQueueService(prisma, ai as never);
      try {
        await expect(worker.processPending(5)).resolves.toBe(2);
        expect(processed).toEqual([olderId, newerId]);
        const jobs = await prisma.whatsAppInboundJob.findMany({
          where: {
            conversationId,
            message: { providerMessageId: { in: [olderId, newerId] } },
          },
          orderBy: { createdAt: 'asc' },
          select: { status: true },
        });
        expect(jobs).toHaveLength(2);
        expect(jobs.every((job) => job.status === 'COMPLETED')).toBe(true);
      } finally {
        await prisma.whatsAppInboundJob.deleteMany({
          where: {
            conversationId,
            message: { providerMessageId: { in: [olderId, newerId] } },
          },
        });
        await prisma.whatsAppConversationMessage.deleteMany({
          where: { providerMessageId: { in: [olderId, newerId] } },
        });
      }
    });
    it('enforces the partial unique index even when a writer bypasses the lock', async () => {
      await prisma.lead.create({
        data: {
          submissionKey: randomUUID(),
          name: 'Unique Index Integration',
          phoneE164: uniqueIndexPhoneE164,
          source: 'whatsapp',
          status: 'NEW',
        },
      });

      await expect(
        prisma.lead.create({
          data: {
            submissionKey: randomUUID(),
            name: 'Duplicate Integration',
            phoneE164: uniqueIndexPhoneE164,
            source: 'whatsapp',
            status: 'NEW',
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });
  },
);
