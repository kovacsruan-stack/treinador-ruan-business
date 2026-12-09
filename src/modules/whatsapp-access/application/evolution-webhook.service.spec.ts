import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { EvolutionWebhookService } from './evolution-webhook.service';

describe('EvolutionWebhookService', () => {
  const secret = 'webhook-secret-'.repeat(4);
  const configValues: Record<string, string> = {
    EVOLUTION_WEBHOOK_SECRET: secret,
    EVOLUTION_INSTANCE_NAME: 'Atendente',
  };

  const orchestrator = {
    receiveInboundMessage: jest.fn(),
  };
  const inboundQueue = {
    enqueueInbound: jest.fn(),
  };

  function createService(): EvolutionWebhookService {
    const config = {
      get: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;

    return new EvolutionWebhookService(
      config,
      orchestrator as never,
      inboundQueue as never,
    );
  }

  function createPayload(overrides?: {
    fromMe?: boolean;
    event?: string;
    message?: Record<string, unknown>;
    remoteJid?: string;
  }) {
    return {
      event: overrides?.event ?? 'messages.upsert',
      instance: 'Atendente',
      data: {
        key: {
          remoteJid: overrides?.remoteJid ?? '5531999999999@s.whatsapp.net',
          fromMe: overrides?.fromMe ?? false,
          id: 'BAE5E1A2B3C4D5F6',
        },
        message: overrides?.message ?? {
          conversation: 'Olá, quero conhecer os planos.',
        },
        messageTimestamp: Math.floor(Date.now() / 1000) - 2,
      },
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    orchestrator.receiveInboundMessage.mockResolvedValue({
      outcome: 'PROCESSED',
      conversationId: 'conversation-1',
      decision: { mode: 'AUTOMATED' },
    });
    inboundQueue.enqueueInbound.mockResolvedValue(undefined);
  });

  it('validates the webhook secret and forwards a text message to the existing orchestrator', async () => {
    const service = createService();

    await expect(service.receive(secret, createPayload())).resolves.toEqual({
      processed: 1,
      ignored: 0,
    });

    expect(orchestrator.receiveInboundMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneE164: '+5531999999999',
        providerMessageId: 'BAE5E1A2B3C4D5F6',
        body: 'Olá, quero conhecer os planos.',
      }),
    );
    expect(inboundQueue.enqueueInbound).toHaveBeenCalledWith(
      'conversation-1',
      'BAE5E1A2B3C4D5F6',
    );
  });

  it('rejects an invalid webhook secret before processing the payload', async () => {
    const service = createService();

    await expect(
      service.receive('incorrect-secret', createPayload()),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(orchestrator.receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('ignores messages sent by the business account to prevent loops', async () => {
    const service = createService();

    await expect(
      service.receive(secret, createPayload({ fromMe: true })),
    ).resolves.toEqual({ processed: 0, ignored: 1 });

    expect(orchestrator.receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('ignores group messages and unsupported event types', async () => {
    const service = createService();

    await expect(
      service.receive(
        secret,
        createPayload({ remoteJid: '120363000000000000@g.us' }),
      ),
    ).resolves.toEqual({ processed: 0, ignored: 1 });

    await expect(
      service.receive(secret, createPayload({ event: 'connection.update' })),
    ).resolves.toEqual({ processed: 0, ignored: 1 });

    expect(orchestrator.receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('does not queue a message requiring human handoff', async () => {
    orchestrator.receiveInboundMessage.mockResolvedValueOnce({
      outcome: 'PROCESSED',
      conversationId: 'conversation-1',
      decision: { mode: 'HUMAN_HANDOFF' },
    });
    const service = createService();

    await expect(service.receive(secret, createPayload())).resolves.toEqual({
      processed: 1,
      ignored: 0,
    });

    expect(inboundQueue.enqueueInbound).not.toHaveBeenCalled();
  });

  it('reconciles duplicate inbound messages through the durable queue', async () => {
    orchestrator.receiveInboundMessage.mockResolvedValueOnce({
      outcome: 'DUPLICATE',
      conversationId: 'conversation-1',
    });
    const service = createService();

    await expect(service.receive(secret, createPayload())).resolves.toEqual({
      processed: 0,
      ignored: 1,
    });

    expect(inboundQueue.enqueueInbound).toHaveBeenCalledWith(
      'conversation-1',
      'BAE5E1A2B3C4D5F6',
    );
  });
});
