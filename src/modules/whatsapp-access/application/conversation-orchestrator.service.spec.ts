import { ConversationStatus } from '@prisma/client';
import { ConversationOrchestratorService } from './conversation-orchestrator.service';
import type { StudentRetentionService } from '../../student-retention/application/student-retention.service';
import {
  ConversationIntent,
  ConversationMode,
} from '../domain/conversation-policy';
import type { ConversationRepository } from './conversation.repository';

describe('ConversationOrchestratorService', () => {
  const repository: jest.Mocked<ConversationRepository> = {
    findOrCreateCustomerIdByPhone: jest.fn(),
    persistInboundMessage: jest.fn(),
    takeOver: jest.fn(),
    resumeAutomation: jest.fn(),
  };
  const service = new ConversationOrchestratorService(repository);

  beforeEach(() => jest.clearAllMocks());

  const activeContext = {
    humanTakeoverActive: false,
    automationEnabled: true,
    optedOut: false,
  };

  it('keeps a natural automated flow for general messages', () => {
    const result = service.evaluateInboundMessage({
      message: 'Oi, tudo bem por aÃ­?',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.AUTOMATED);
    expect(result.intent).toBe(ConversationIntent.GENERAL);
    expect(result.responseStyle).toBe('BRAND_VOICE');
  });

  it('prioritizes opt-out and blocks further automated replies', () => {
    const result = service.evaluateInboundMessage({
      message: 'nao quero receber mensagens',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.BLOCKED);
    expect(result.intent).toBe(ConversationIntent.OPT_OUT);
    expect(result.responseStyle).toBe('NO_RESPONSE');
  });

  it('does not confuse subscription cancellation with marketing opt-out', () => {
    const result = service.evaluateInboundMessage({
      message: 'quero cancelar minha assinatura',
      context: activeContext,
    });
    expect(result.intent).toBe(ConversationIntent.BILLING_OR_ACCESS);
    expect(result.requiresBackendVerification).toBe(true);
  });

  it('does not automate when the customer already opted out', () => {
    const result = service.evaluateInboundMessage({
      message: 'Tenho uma dÃºvida sobre treino',
      context: { ...activeContext, optedOut: true },
    });
    expect(result.mode).toBe(ConversationMode.BLOCKED);
  });

  it('hands off pain and injury messages to a human', () => {
    const result = service.evaluateInboundMessage({
      message: 'Estou sentindo dor no joelho durante o exercÃ­cio',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.intent).toBe(ConversationIntent.HEALTH_OR_INJURY);
    expect(result.responseStyle).toBe('HUMAN_ONLY');
  });

  it('hands off explicit human requests', () => {
    const result = service.evaluateInboundMessage({
      message: 'Quero falar com uma pessoa',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.intent).toBe(ConversationIntent.HUMAN_REQUEST);
  });

  it('requires backend verification for billing and access questions', () => {
    const result = service.evaluateInboundMessage({
      message: 'Meu pagamento foi aprovado? Preciso do acesso MFIT',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.AUTOMATED);
    expect(result.intent).toBe(ConversationIntent.BILLING_OR_ACCESS);
    expect(result.requiresBackendVerification).toBe(true);
  });

  it('never lets the bot reply while a human has taken over', () => {
    const result = service.evaluateInboundMessage({
      message: 'Qual o melhor treino para mim?',
      context: { ...activeContext, humanTakeoverActive: true },
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.responseStyle).toBe('HUMAN_ONLY');
  });

  it('keeps the conversation human-only when automation is disabled', () => {
    const result = service.evaluateInboundMessage({
      message: 'OlÃ¡',
      context: { ...activeContext, automationEnabled: false },
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
  });

  it('persists inbound messages and classifies known customers', async () => {
    repository.findOrCreateCustomerIdByPhone.mockResolvedValue('customer-1');
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: false,
      conversationId: 'conversation-1',
      customerId: 'customer-1',
      status: ConversationStatus.BOT_ACTIVE,
      automationEnabled: true,
      optedOutAt: null,
    });

    const result = await service.receiveInboundMessage({
      phoneE164: '+5511999999999',
      providerMessageId: 'wamid.123',
      body: 'Oi, gostaria de saber sobre o treino',
    });

    expect(result.outcome).toBe('PROCESSED');
    expect(result.conversationId).toBe('conversation-1');
    expect(result.decision?.mode).toBe(ConversationMode.AUTOMATED);
    expect(repository.persistInboundMessage.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        customerId: 'customer-1',
        providerMessageId: 'wamid.123',
        status: ConversationStatus.BOT_ACTIVE,
      }),
    );
  });

  it('registers an inbound prospect as a CRM contact without granting access', async () => {
    repository.findOrCreateCustomerIdByPhone.mockResolvedValue('new-lead');
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: false,
      conversationId: 'conversation-lead',
      customerId: 'new-lead',
      status: ConversationStatus.BOT_ACTIVE,
      automationEnabled: true,
      optedOutAt: null,
    });
    const result = await service.receiveInboundMessage({
      phoneE164: '+5511999999999',
      providerMessageId: 'wamid.lead',
      body: 'Olá, gostaria de conhecer os planos',
    });
    expect(result.outcome).toBe('PROCESSED');
    expect(repository.findOrCreateCustomerIdByPhone.mock.calls[0]?.[0]).toBe(
      '+5511999999999',
    );
  });

  it('persists opt-out and never schedules an automated response', async () => {
    repository.findOrCreateCustomerIdByPhone.mockResolvedValue('customer-1');
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: false,
      conversationId: 'conversation-1',
      customerId: 'customer-1',
      status: ConversationStatus.BOT_PAUSED,
      automationEnabled: false,
      optedOutAt: new Date(),
    });
    const result = await service.receiveInboundMessage({
      phoneE164: '+5511999999999',
      providerMessageId: 'wamid.stop',
      body: 'PARAR',
    });
    expect(result.decision?.mode).toBe(ConversationMode.BLOCKED);
    expect(repository.persistInboundMessage.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ optOut: true }),
    );
  });

  it('returns duplicate without generating a response', async () => {
    repository.findOrCreateCustomerIdByPhone.mockResolvedValue('customer-1');
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: true,
      conversationId: 'conversation-1',
      customerId: 'customer-1',
      status: ConversationStatus.BOT_ACTIVE,
      automationEnabled: false,
      optedOutAt: null,
    });
    const result = await service.receiveInboundMessage({
      phoneE164: '+5511999999999',
      providerMessageId: 'wamid.duplicate',
      body: 'Oi',
    });
    expect(result).toEqual({
      outcome: 'DUPLICATE',
      conversationId: 'conversation-1',
      customerId: 'customer-1',
    });
  });

  it('rejects malformed phone numbers and oversized messages', async () => {
    await expect(
      service.receiveInboundMessage({
        phoneE164: '11999999999',
        providerMessageId: 'wamid.invalid',
        body: 'Oi',
      }),
    ).rejects.toThrow('Telefone deve estar no formato E.164.');

    await expect(
      service.receiveInboundMessage({
        phoneE164: '+5511999999999',
        providerMessageId: 'wamid.large',
        body: 'x'.repeat(4097),
      }),
    ).rejects.toThrow('A mensagem deve conter entre 1 e 4096 caracteres.');
  });

  it('delegates human takeover and automation resumption to the repository', async () => {
    await service.takeOver('conversation-1', 'staff-1');
    await service.resumeAutomation('conversation-1', 'staff-1');
    expect(repository.takeOver.mock.calls[0]).toEqual([
      'conversation-1',
      'staff-1',
      expect.any(Date),
    ]);
    expect(repository.resumeAutomation.mock.calls[0]).toEqual([
      'conversation-1',
      'staff-1',
      expect.any(Date),
    ]);
  });

  it('validates the event timestamp before creating a CRM customer', async () => {
    await expect(
      service.receiveInboundMessage({
        phoneE164: '+5511999999999',
        providerMessageId: 'wamid.invalid-date',
        body: 'Oi',
        occurredAt: new Date(Number.NaN),
      }),
    ).rejects.toThrow('Data da mensagem inválida.');

    expect(repository.findOrCreateCustomerIdByPhone.mock.calls).toHaveLength(0);
    expect(repository.persistInboundMessage.mock.calls).toHaveLength(0);
  });

  it('rejects blank provider message IDs before touching the repository', async () => {
    await expect(
      service.receiveInboundMessage({
        phoneE164: '+5511999999999',
        providerMessageId: '   ',
        body: 'Oi',
      }),
    ).rejects.toThrow('Identificador da mensagem inválido.');

    expect(repository.findOrCreateCustomerIdByPhone.mock.calls).toHaveLength(0);
  });

  it('trims provider message IDs before persistence', async () => {
    repository.findOrCreateCustomerIdByPhone.mockResolvedValue('customer-1');
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: false,
      conversationId: 'conversation-1',
      customerId: 'customer-1',
      status: ConversationStatus.BOT_ACTIVE,
      automationEnabled: true,
      optedOutAt: null,
    });

    await service.receiveInboundMessage({
      phoneE164: '+5511999999999',
      providerMessageId: ' wamid.trimmed ',
      body: ' Oi ',
    });

    expect(
      repository.persistInboundMessage.mock.calls[0]?.[0].providerMessageId,
    ).toBe('wamid.trimmed');
  });

  it('validates conversation and agent identifiers before takeover or resumption', async () => {
    await expect(service.takeOver(' ', 'staff-1')).rejects.toThrow(
      'Identificador da conversa inválido.',
    );
    await expect(
      service.resumeAutomation('conversation-1', ' '),
    ).rejects.toThrow('Identificador do atendente inválido.');
    await expect(
      service.takeOver('conversation-1', 'x'.repeat(121)),
    ).rejects.toThrow('Identificador do atendente inválido.');

    expect(repository.takeOver.mock.calls).toHaveLength(0);
    expect(repository.resumeAutomation.mock.calls).toHaveLength(0);
  });
  it.each([
    'Tenho tendinite no ombro.',
    'Estou no pós-operatório de uma cirurgia.',
    'Tenho hérnia de disco.',
    'Sinto dormência na mão.',
    'Meu médico impôs restrição médica para treinar.',
  ])('classifies health signals as human-only: %s', (message) => {
    const result = service.evaluateInboundMessage({
      message,
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.intent).toBe(ConversationIntent.HEALTH_OR_INJURY);
    expect(result.responseStyle).toBe('HUMAN_ONLY');
  });
  it('does not hand off an explicitly denied health condition', () => {
    const result = service.evaluateInboundMessage({
      message: 'Não tenho nenhuma dor ou lesão.',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.AUTOMATED);
    expect(result.intent).toBe(ConversationIntent.GENERAL);
  });

  it('does not let a denial hide a separate positive health signal', () => {
    const result = service.evaluateInboundMessage({
      message: 'Não tenho tendinite, mas sinto dor no joelho.',
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.intent).toBe(ConversationIntent.HEALTH_OR_INJURY);
  });

  it.each([
    'Quero conversar diretamente com o Ruan',
    'Quero falar com o Ruan',
    'Quero falar diretamente com uma pessoa',
  ])('hands off human requests phrased as "%s"', (message) => {
    const result = service.evaluateInboundMessage({
      message,
      context: activeContext,
    });
    expect(result.mode).toBe(ConversationMode.HUMAN_HANDOFF);
    expect(result.intent).toBe(ConversationIntent.HUMAN_REQUEST);
    expect(result.responseStyle).toBe('HUMAN_ONLY');
  });

  it('notifies studentRetention service when inbound message is processed', async () => {
    const mockRetention = {
      processStudentInboundFeedback: jest.fn().mockResolvedValue({
        processed: true,
        checkInId: 'ck-1',
        classification: { category: 'SATISFIED', urgency: 'LOW' },
      }),
    };
    const orchestratorWithRetention = new ConversationOrchestratorService(
      repository,
      mockRetention as unknown as StudentRetentionService,
    );

    repository.findOrCreateCustomerIdByPhone.mockResolvedValue(
      'cust-retention',
    );
    repository.persistInboundMessage.mockResolvedValue({
      duplicate: false,
      conversationId: 'conv-retention',
      customerId: 'cust-retention',
      status: ConversationStatus.BOT_ACTIVE,
      automationEnabled: true,
      optedOutAt: null,
    });

    const result = await orchestratorWithRetention.receiveInboundMessage({
      phoneE164: '+5511999990000',
      providerMessageId: 'msg-retention-1',
      body: 'Treino excelente!',
    });

    expect(result.outcome).toBe('PROCESSED');
    const calls = mockRetention.processStudentInboundFeedback.mock
      .calls as unknown[][];
    expect(calls).toHaveLength(1);
    const callArg = calls[0][0] as {
      customerId: string;
      messageBody: string;
      occurredAt: Date;
    };
    expect(callArg.customerId).toBe('cust-retention');
    expect(callArg.messageBody).toBe('Treino excelente!');
    expect(callArg.occurredAt).toBeInstanceOf(Date);
  });
});
