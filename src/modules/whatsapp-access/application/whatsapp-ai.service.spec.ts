import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppOutboxService } from './whatsapp-outbox.service';
import { TreinadorRuanPromptBuilder } from './treinador-ruan-prompt.builder';
import { WhatsAppAiService } from './whatsapp-ai.service';
import { AiProviderGateway } from './ai-provider.gateway';
import { WhatsAppAgentRouter } from './whatsapp-agent-router.service';
import { AiUsagePricingService } from './ai-usage-pricing.service';
import { CommercialQualificationService } from './commercial-qualification.service';
import { WhatsAppAgentToolExecutor } from './whatsapp-agent-tool-executor.service';

describe('WhatsAppAiService', () => {
  const config = { get: jest.fn() };
  let persistedQualificationData: unknown = null;
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    whatsAppConversation: { findUnique: jest.fn(), update: jest.fn() },
    lead: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    whatsAppConversationMessage: { findFirst: jest.fn() },
    whatsAppOutbox: { findUnique: jest.fn() },
    whatsAppKnowledgeEntry: { findMany: jest.fn() },
    order: { findFirst: jest.fn() },
    whatsAppAccess: { findUnique: jest.fn() },
    aiUsageRecord: { create: jest.fn() },
  };
  const outbox = { enqueue: jest.fn() };
  const promptBuilder = new TreinadorRuanPromptBuilder();
  const service = new WhatsAppAiService(
    prisma as unknown as PrismaService,
    outbox as unknown as WhatsAppOutboxService,
    promptBuilder,
    new AiProviderGateway(config as unknown as ConfigService),
    new WhatsAppAgentRouter(),
    new AiUsagePricingService(config as unknown as ConfigService),
    new CommercialQualificationService(),
    new WhatsAppAgentToolExecutor(prisma as unknown as PrismaService),
  );

  beforeEach(() => {
    jest.clearAllMocks();
    persistedQualificationData = null;
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    );
    prisma.whatsAppConversation.findUnique.mockImplementation(() => ({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      lastQuestionKey: 'STUDIO_GOAL',
      qualificationData: persistedQualificationData,
      customer: {
        id: 'customer-1',
        name: 'Marina',
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'Como melhorar meu treino?',
          occurredAt: new Date(),
          intent: 'GENERAL',
        },
      ],
    }));
    prisma.whatsAppConversation.update.mockImplementation(
      (args: { data: { qualificationData?: unknown } }) => {
        persistedQualificationData = args.data.qualificationData ?? null;
        return Promise.resolve({});
      },
    );
    config.get.mockImplementation((key: string) => {
      if (key === 'OPENAI_API_KEY') return 'sk-test-key';
      if (key === 'OPENAI_MODEL') return 'gpt-6-luna';
      return undefined;
    });
    prisma.whatsAppOutbox.findUnique.mockResolvedValue(null);
    prisma.lead.findFirst.mockResolvedValue(null);
    prisma.lead.create.mockResolvedValue({ id: 'lead-created' });
    prisma.order.findFirst.mockResolvedValue(null);
    prisma.whatsAppAccess.findUnique.mockResolvedValue(null);
    prisma.aiUsageRecord.create.mockResolvedValue({ id: 'usage-1' });
    prisma.whatsAppConversationMessage.findFirst.mockImplementation(
      (args: { where: { providerMessageId?: string } }) =>
        Promise.resolve(
          args.where.providerMessageId
            ? {
                createdAt: new Date('2026-11-25T12:00:00.000Z'),
                occurredAt: new Date('2026-11-25T12:00:00.000Z'),
                intent: 'GENERAL',
                body: 'Como melhorar meu treino?',
              }
            : null,
        ),
    );
    prisma.whatsAppKnowledgeEntry.findMany.mockResolvedValue([
      {
        title: 'ProgressÃ£o de treino',
        category: 'TREINAMENTO',
        content: 'Aumente a carga somente mantendo a execuÃ§Ã£o adequada.',
        version: 1,
      },
    ]);
    outbox.enqueue.mockResolvedValue({ queued: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('skips stale inbound messages when a newer customer message already exists', async () => {
    prisma.whatsAppConversationMessage.findFirst
      .mockResolvedValueOnce({
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
        occurredAt: new Date('2026-11-25T12:00:00.000Z'),
        intent: 'GENERAL',
      })
      .mockResolvedValueOnce({ id: 'newer-inbound-message' });

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.stale',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversation.findUnique).not.toHaveBeenCalled();
    expect(outbox.enqueue).not.toHaveBeenCalled();
    expect(prisma.whatsAppKnowledgeEntry.findMany).not.toHaveBeenCalled();
  });

  it('suppresses a generated reply if a newer inbound arrives during generation', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            {
              content: [
                { type: 'output_text', text: 'Resposta que ficou obsoleta.' },
              ],
            },
          ],
        }),
    } as Response);
    prisma.whatsAppConversationMessage.findFirst
      .mockResolvedValueOnce({
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
        occurredAt: new Date('2026-11-25T12:00:00.000Z'),
        intent: 'GENERAL',
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'newer-inbound-message' });

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.becomes-stale',
      }),
    ).resolves.toEqual({ queued: false });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('persists commercial qualification when no AI provider is configured', async () => {
    config.get.mockReturnValue(undefined);
    const fetchMock = jest.spyOn(global, 'fetch');
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      lastQuestionKey: null,
      qualificationData: null,
      customer: {
        id: 'customer-1',
        name: 'Marina',
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'Quero emagrecer, funcional, iniciante, 3 vezes por semana, à noite, tenho pouco tempo.',
          occurredAt: new Date(),
          intent: 'GENERAL',
        },
      ],
    });

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.no-provider',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversation.update).toHaveBeenCalledWith({
      where: { id: 'conversation-1' },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        qualificationStage: 'READY',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        qualificationData: expect.objectContaining({
          goal: 'WEIGHT_LOSS',
          modality: 'FUNCTIONAL',
          frequency: '3x_WEEK',
        }),
      }),
    });
    expect(prisma.lead.create).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('does not answer conversations paused for human takeover or opt-out', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: false,
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [],
    });
    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.2',
      }),
    ).resolves.toEqual({ queued: false });
    expect(prisma.whatsAppKnowledgeEntry.findMany).not.toHaveBeenCalled();
  });

  it('uses Ruan IA persona and published knowledge before enqueueing the reply', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            {
              content: [
                {
                  type: 'output_text',
                  text: 'Vamos avaliar sua rotina e evoluÃ§Ã£o.',
                },
              ],
            },
          ],
        }),
    } as Response);

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.3',
      }),
    ).resolves.toEqual({ queued: true });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected a JSON request body.');
    const body = JSON.parse(request.body) as {
      instructions: string;
      input: Array<{ role: string; content: string }>;
      tools?: Array<{ name?: string }>;
    };
    expect(body.instructions).toContain('voz comercial da marca');
    expect(body.instructions).toContain('Marina');
    expect(body.instructions).toContain('"lastQuestionKey":"goal"');
    expect(body.instructions).toContain('AGENTE COMERCIAL -');
    expect(body.instructions).toContain('IDENTIDADE E VOZ DA MARCA');
    expect(body.instructions).toContain('RESPOSTAS EDUCATIVAS');
    expect(body.tools?.map((tool) => tool.name)).toContain(
      'knowledge_read_published',
    );
    expect(body.input).toEqual([
      { role: 'user', content: 'Como melhorar meu treino?' },
    ]);
    expect(outbox.enqueue).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      idempotencyKey:
        'ai-response:' + createHash('sha256').update('wamid.3').digest('hex'),
      body: 'Vamos avaliar sua rotina e evoluÃ§Ã£o.',
    });
  });

  it('persists completed commercial qualification and synchronizes the CRM lead', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      lastQuestionKey: null,
      qualificationData: null,
      customer: {
        id: 'customer-1',
        name: 'Marina',
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'Quero emagrecer, funcional, iniciante, 3 vezes por semana, Ã  noite, tenho pouco tempo.',
          occurredAt: new Date(),
          intent: 'GENERAL',
        },
      ],
    });
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            {
              content: [
                { type: 'output_text', text: 'Vamos organizar seu inÃ­cio.' },
              ],
            },
          ],
        }),
    } as Response);

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.qualification',
      }),
    ).resolves.toEqual({ queued: true });

    expect(prisma.whatsAppConversation.update).toHaveBeenCalledWith({
      where: { id: 'conversation-1' },
      data: {
        qualificationData: {
          goal: 'WEIGHT_LOSS',
          modality: 'FUNCTIONAL',
          experience: 'BEGINNER',
          frequency: '3x_WEEK',
          availability: 'EVENING',
          obstacle: 'TIME',
        },
        qualificationStage: 'READY',
        lastQuestionKey: null,
      },
    });
    expect(prisma.lead.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        name: 'Marina',
        phoneE164: '+5511999999999',
        source: 'whatsapp',
        status: 'QUALIFIED',
      }),
    });
  });

  it('never downgrades a converted CRM lead after qualification completes', async () => {
    prisma.lead.findFirst.mockResolvedValueOnce({
      id: 'lead-converted',
      status: 'CONVERTED',
    });
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Vamos avanÃ§ar.' }] },
          ],
        }),
    } as Response);

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.converted',
      }),
    ).resolves.toEqual({ queued: true });

    expect(prisma.lead.update).toHaveBeenCalledTimes(1);
    const updateCall = prisma.lead.update.mock.calls[0] as unknown as [
      { data: Record<string, unknown> },
    ];
    expect(updateCall[0].data).toHaveProperty('qualificationData');
    expect(updateCall[0].data).not.toHaveProperty('status');
  });

  it('keeps the AI reply available when CRM synchronization fails', async () => {
    prisma.lead.create.mockRejectedValueOnce(
      new Error('simulated CRM persistence failure'),
    );
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Posso ajudar.' }] },
          ],
        }),
    } as Response);

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.crm-failure',
      }),
    ).resolves.toEqual({ queued: true });

    expect(outbox.enqueue).toHaveBeenCalledTimes(1);
  });

  it('routes billing support with backend-verified order context', async () => {
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce({
      createdAt: new Date(),
      intent: 'BILLING_OR_ACCESS',
    });
    prisma.order.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      status: 'PENDING',
      paidAt: null,
      items: [
        {
          productNameSnapshot: 'Treino Essencial',
          productCodeSnapshot: 'TREINO-ESSENCIAL',
        },
      ],
    });
    prisma.whatsAppAccess.findUnique.mockResolvedValueOnce({
      status: 'LIMITED',
      supportExpiresAt: null,
    });
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            output: [
              {
                type: 'function_call',
                call_id: 'call-order',
                name: 'customer_read_order_summary',
                arguments: '{}',
              },
              {
                type: 'function_call',
                call_id: 'call-access',
                name: 'customer_read_access_status',
                arguments: '{}',
              },
            ],
          }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            output: [
              { content: [{ type: 'output_text', text: 'Vou verificar.' }] },
            ],
          }),
      } as Response);
    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.support',
    });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected JSON body.');
    const body = JSON.parse(request.body) as {
      instructions: string;
      tools?: Array<{ name?: string }>;
    };
    expect(body.instructions).toContain('AGENTE DE SUPORTE');
    expect(body.tools?.map((tool) => tool.name)).toEqual([
      'knowledge_read_published',
      'customer_read_order_summary',
      'customer_read_access_status',
      'student_read_checkin_history',
    ]);
    const followUpRequest = fetchMock.mock.calls[1][1] as RequestInit;
    if (typeof followUpRequest.body !== 'string')
      throw new Error('Expected tool output request.');
    const followUpBody = JSON.parse(followUpRequest.body) as {
      input: Array<{ type?: string; output?: string }>;
    };
    expect(
      followUpBody.input.filter((item) => item.type === 'function_call_output'),
    ).toHaveLength(2);
    expect(JSON.stringify(followUpBody.input)).toContain('Treino Essencial');
    expect(prisma.whatsAppConversation.update).not.toHaveBeenCalled();
    expect(prisma.lead.findFirst).not.toHaveBeenCalled();
    expect(prisma.lead.create).not.toHaveBeenCalled();
  });
  it('routes a recent paying customer to onboarding instructions', async () => {
    prisma.order.findFirst.mockResolvedValueOnce({ paidAt: new Date() });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [{ content: [{ type: 'output_text', text: 'Bem-vindo!' }] }],
        }),
    } as Response);
    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.onboarding',
    });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected JSON body.');
    const body = JSON.parse(request.body) as {
      instructions: string;
      tools?: Array<{ name?: string }>;
    };
    expect(body.instructions).toContain('AGENTE DE ONBOARDING');
    expect(body.tools?.map((tool) => tool.name)).toContain(
      'customer_read_order_summary',
    );
    expect(prisma.whatsAppConversation.update).not.toHaveBeenCalled();
    expect(prisma.lead.findFirst).not.toHaveBeenCalled();
    expect(prisma.lead.create).not.toHaveBeenCalled();
  });
  it('sends only allowlisted commercial fields after a human health handoff', async () => {
    persistedQualificationData = {
      goal: 'WEIGHT_LOSS',
      modality: 'FUNCTIONAL',
      obstacle: 'HEALTH_REVIEW_REQUIRED',
      clinicalNotes: 'Relatou tendinite no ombro durante atendimento humano.',
    };
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce({
      createdAt: new Date(),
      occurredAt: new Date(),
      intent: 'BILLING_OR_ACCESS',
      body: 'Preciso de ajuda com meu acesso.',
    });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Vou verificar.' }] },
          ],
        }),
    } as Response);

    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.sanitized-after-handoff',
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected a JSON request body.');
    const body = JSON.parse(request.body) as { instructions: string };
    expect(body.instructions).toContain('WEIGHT_LOSS');
    expect(body.instructions).toContain('FUNCTIONAL');
    expect(body.instructions).not.toContain('HEALTH_REVIEW_REQUIRED');
    expect(body.instructions).not.toContain('clinicalNotes');
    expect(body.instructions).not.toContain('tendinite');
  });

  it('does not expose customer order or access tools to the commercial agent', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Posso ajudar.' }] },
          ],
        }),
    } as Response);

    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.commercial-least-privilege',
    });

    expect(prisma.order.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.whatsAppAccess.findUnique).not.toHaveBeenCalled();
  });
  it('never sends messages classified as health or injury to the AI provider', async () => {
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce({
      createdAt: new Date(),
      intent: 'HEALTH_OR_INJURY',
    });
    const fetchMock = jest.spyOn(global, 'fetch');
    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.4',
      }),
    ).resolves.toEqual({ queued: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(prisma.whatsAppConversation.findUnique).not.toHaveBeenCalled();
    expect(prisma.whatsAppKnowledgeEntry.findMany).not.toHaveBeenCalled();
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('blocks AI when a human-request message also contains a health signal', async () => {
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce({
      createdAt: new Date('2026-11-25T12:00:00.000Z'),
      occurredAt: new Date('2026-11-25T12:00:00.000Z'),
      intent: 'HUMAN_REQUEST',
      body: 'Quero falar com o Ruan, também estou com dor no joelho.',
    });
    const fetchMock = jest.spyOn(global, 'fetch');

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.human-and-health',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversation.findUnique).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('filters health content from historical messages even when their intent was classified differently', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      lastQuestionKey: null,
      qualificationData: null,
      customer: {
        id: 'customer-1',
        name: 'Marina',
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'Quero falar com o Ruan porque sinto dor no joelho.',
          occurredAt: new Date('2026-11-25T11:00:00.000Z'),
          intent: 'HUMAN_REQUEST',
        },
        {
          direction: 'INBOUND',
          body: 'Quero saber os horários disponíveis.',
          occurredAt: new Date('2026-11-25T12:00:00.000Z'),
          intent: 'GENERAL',
        },
      ],
    });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Posso ajudar.' }] },
          ],
        }),
    } as Response);

    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.current-commercial',
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string')
      throw new Error('Expected a JSON request body.');
    const body = JSON.parse(request.body) as {
      input: Array<{ content: string }>;
    };
    expect(JSON.stringify(body.input)).not.toContain('dor no joelho');
    expect(JSON.stringify(body.input)).toContain('horários disponíveis');
  });

  it('forces human handoff when commercial qualification detects an unclassified health signal', async () => {
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce({
      createdAt: new Date('2026-11-25T12:00:00.000Z'),
      occurredAt: new Date('2026-11-25T12:00:00.000Z'),
      intent: 'GENERAL',
      body: 'Quero emagrecer, mas estou com tendinite no ombro.',
    });
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      lastQuestionKey: null,
      qualificationData: null,
      customer: {
        id: 'customer-1',
        name: 'Marina',
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'Quero emagrecer, mas estou com tendinite no ombro.',
          occurredAt: new Date(),
          intent: 'GENERAL',
        },
      ],
    });
    const fetchMock = jest.spyOn(global, 'fetch');

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.health-qualification',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversation.update).toHaveBeenCalledWith({
      where: { id: 'conversation-1' },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        qualificationStage: 'REVIEW_REQUIRED',
        status: 'HUMAN_PENDING',
        automationEnabled: false,
      }),
    });
    expect(prisma.lead.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({ status: 'NEW' }),
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('does not answer when the inbound message does not exist in the conversation', async () => {
    prisma.whatsAppConversationMessage.findFirst.mockResolvedValueOnce(null);
    const fetchMock = jest.spyOn(global, 'fetch');

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.missing',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversation.findUnique).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not spend an AI request when a reply is already present in the outbox', async () => {
    prisma.whatsAppOutbox.findUnique.mockResolvedValueOnce({ id: 'outbox-1' });
    const fetchMock = jest.spyOn(global, 'fetch');

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.already-answered',
      }),
    ).resolves.toEqual({ queued: false });

    expect(prisma.whatsAppConversationMessage.findFirst).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('persists provider, token and latency usage without storing message content', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [{ content: [{ type: 'output_text', text: 'Resposta.' }] }],
          usage: { input_tokens: 120, output_tokens: 24 },
        }),
    } as Response);
    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.usage',
    });
    expect(prisma.aiUsageRecord.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        conversationId: 'conversation-1',
        provider: 'openai',
        model: 'gpt-6-luna',
        inputTokens: 120,
        cachedInputTokens: 0,
        outputTokens: 24,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        latencyMs: expect.any(Number),
      }),
    });
    const stored = JSON.stringify(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      prisma.aiUsageRecord.create.mock.calls[0]?.[0] as
        | { data: Record<string, unknown> }
        | undefined,
    );
    expect(stored).not.toContain('Como melhorar meu treino?');
  });
  it('does not expose upstream provider errors to webhook callers', async () => {
    const providerSecret = 'internal-provider-detail';
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: { message: providerSecret } }),
    } as Response);

    await expect(
      service.answerInbound({
        conversationId: 'conversation-1',
        inboundMessageId: 'wamid.provider-error',
      }),
    ).rejects.toThrow(
      'Atendimento temporariamente indisponível. Tente novamente.',
    );

    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('limits conversation history and exposes knowledge as an authorized tool', async () => {
    prisma.whatsAppConversation.findUnique.mockResolvedValueOnce({
      id: 'conversation-1',
      status: 'BOT_ACTIVE',
      automationEnabled: true,
      customer: {
        phoneE164: '+5511999999999',
        whatsappMarketingOptOutAt: null,
      },
      messages: [
        {
          direction: 'INBOUND',
          body: 'x'.repeat(20_000),
          occurredAt: new Date(),
          intent: 'GENERAL',
        },
      ],
    });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Resposta breve.' }] },
          ],
        }),
    } as Response);

    await service.answerInbound({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.bounded',
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    if (typeof request.body !== 'string') {
      throw new Error('Expected a JSON request body.');
    }
    const body = JSON.parse(request.body) as {
      instructions: string;
      input: Array<{ content: string }>;
      tools?: Array<{ name?: string }>;
    };
    expect(
      body.input.reduce((total, message) => total + message.content.length, 0),
    ).toBeLessThanOrEqual(12_000);
    expect(body.tools?.map((tool) => tool.name)).toContain(
      'knowledge_read_published',
    );
    expect(prisma.whatsAppKnowledgeEntry.findMany).not.toHaveBeenCalled();
  });
});
