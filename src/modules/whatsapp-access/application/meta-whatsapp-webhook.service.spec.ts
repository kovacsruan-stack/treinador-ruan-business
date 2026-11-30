import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { MetaWhatsAppWebhookService } from './meta-whatsapp-webhook.service';
import { ConversationOrchestratorService } from './conversation-orchestrator.service';
import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';

describe('MetaWhatsAppWebhookService', () => {
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'META_APP_SECRET') return 's'.repeat(32);
      if (key === 'META_WHATSAPP_VERIFY_TOKEN') return 'v'.repeat(32);
      return undefined;
    }),
  } as unknown as ConfigService;
  const receivedMessages: unknown[] = [];
  const receiveInboundMessage = jest.fn((input: unknown) => {
    receivedMessages.push(input);
    return Promise.resolve({ outcome: 'PROCESSED' });
  });
  const orchestrator = {
    receiveInboundMessage,
  } as unknown as ConversationOrchestratorService;
  const deliveryStatuses = {
    persistAndApply: jest.fn().mockResolvedValue(0),
  } as unknown as MetaWhatsAppDeliveryStatusService;
  const service = new MetaWhatsAppWebhookService(
    config,
    orchestrator,
    deliveryStatuses,
  );

  beforeEach(() => jest.clearAllMocks());

  it('validates Meta webhook challenge using configured token', () => {
    expect(
      service.verifyChallenge('subscribe', 'v'.repeat(32), 'challenge'),
    ).toBe('challenge');
  });

  it('rejects invalid verification challenge', () => {
    expect(() =>
      service.verifyChallenge('subscribe', 'wrong-token', 'challenge'),
    ).toThrow(UnauthorizedException);
  });

  it('validates HMAC and dispatches text messages to the orchestrator', async () => {
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.1',
                      timestamp: '1795440000',
                      type: 'text',
                      text: { body: 'Oi, tudo bem?' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');
    await expect(service.processWebhook(rawBody, signature)).resolves.toEqual({
      processed: 1,
      ignored: 0,
      deliveryStatusesUpdated: 0,
    });
    expect(receivedMessages[0]).toEqual(
      expect.objectContaining({
        phoneE164: '+5511999999999',
        providerMessageId: 'wamid.1',
        body: 'Oi, tudo bem?',
      }),
    );
  });

  it('retries AI processing for a duplicate inbound event after a transient failure', async () => {
    receiveInboundMessage.mockImplementationOnce(() =>
      Promise.resolve({
        outcome: 'DUPLICATE',
        conversationId: 'conversation-1',
      }),
    );
    const ai = { answerInbound: jest.fn().mockResolvedValue({ queued: true }) };
    const retryService = new MetaWhatsAppWebhookService(
      config,
      orchestrator,
      deliveryStatuses,
      ai as never,
    );
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.retry',
                      timestamp: '1795440000',
                      type: 'text',
                      text: { body: 'Oi, tudo bem?' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

    await expect(
      retryService.processWebhook(rawBody, signature),
    ).resolves.toEqual({
      processed: 0,
      ignored: 1,
      deliveryStatusesUpdated: 0,
    });
    expect(ai.answerInbound).toHaveBeenCalledWith({
      conversationId: 'conversation-1',
      inboundMessageId: 'wamid.retry',
    });
  });

  it('ignores inbound events with timestamps beyond the allowed future clock skew', async () => {
    receiveInboundMessage.mockClear();
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.future-timestamp',
                      timestamp: String(
                        Math.floor((Date.now() + 10 * 60 * 1000) / 1000),
                      ),
                      type: 'text',
                      text: { body: 'Oi, tudo bem?' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

    await expect(service.processWebhook(rawBody, signature)).resolves.toEqual({
      processed: 0,
      ignored: 1,
      deliveryStatusesUpdated: 0,
    });
    expect(receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('rejects invalid signatures before parsing the payload', async () => {
    await expect(
      service.processWebhook(Buffer.from('{}'), 'sha256=' + '0'.repeat(64)),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('validates the purchase token and strips it before forwarding the WhatsApp message', async () => {
    const accessLinks = {
      validateInboundToken: jest.fn().mockResolvedValue(true),
    };
    const ai = { answerInbound: jest.fn() };
    const linkedService = new MetaWhatsAppWebhookService(
      config,
      orchestrator,
      deliveryStatuses,
      ai as never,
      accessLinks as never,
    );
    receiveInboundMessage.mockResolvedValue({ outcome: 'PROCESSED' });
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.purchase',
                      timestamp: '1795440000',
                      type: 'text',
                      text: {
                        body: 'Olá! Quero iniciar meu atendimento. [TR-ACCESS:eyJ2ZXJzaW9uIjoxfQ.signature]',
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

    await expect(
      linkedService.processWebhook(rawBody, signature),
    ).resolves.toEqual({
      processed: 1,
      ignored: 0,
      deliveryStatusesUpdated: 0,
    });
    expect(accessLinks.validateInboundToken).toHaveBeenCalledWith(
      'eyJ2ZXJzaW9uIjoxfQ.signature',
      '+5511999999999',
    );
    expect(receiveInboundMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneE164: '+5511999999999',
        body: 'Olá! Quero iniciar meu atendimento.',
      }),
    );
  });

  it('ignores an invalid purchase token instead of passing it to the AI', async () => {
    const accessLinks = {
      validateInboundToken: jest.fn().mockResolvedValue(false),
    };
    const ai = { answerInbound: jest.fn() };
    const linkedService = new MetaWhatsAppWebhookService(
      config,
      orchestrator,
      deliveryStatuses,
      ai as never,
      accessLinks as never,
    );
    receiveInboundMessage.mockClear();
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.invalid-purchase',
                      timestamp: '1795440000',
                      type: 'text',
                      text: {
                        body: 'Olá [TR-ACCESS:eyJ2ZXJzaW9uIjoxfQ.signature]',
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

    await expect(
      linkedService.processWebhook(rawBody, signature),
    ).resolves.toEqual({
      processed: 0,
      ignored: 1,
      deliveryStatusesUpdated: 0,
    });
    expect(receiveInboundMessage).not.toHaveBeenCalled();
    expect(ai.answerInbound).not.toHaveBeenCalled();
  });

  it('ignores oversized inbound messages before CRM persistence', async () => {
    receiveInboundMessage.mockClear();
    const rawBody = Buffer.from(
      JSON.stringify({
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '5511999999999',
                      id: 'wamid.oversized',
                      timestamp: '1795440000',
                      type: 'text',
                      text: { body: 'x'.repeat(4097) },
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    );
    const signature =
      'sha256=' +
      createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

    await expect(service.processWebhook(rawBody, signature)).resolves.toEqual({
      processed: 0,
      ignored: 1,
      deliveryStatusesUpdated: 0,
    });
    expect(receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('rejects malformed or duplicated access markers without forwarding them', async () => {
    receiveInboundMessage.mockClear();
    const bodies = [
      'Olá [TR-ACCESS:malformed$token]',
      'Olá [TR-ACCESS:eyJ2ZXJzaW9uIjoxfQ.signature] [TR-ACCESS:eyJ2ZXJzaW9uIjoxfQ.signature]',
      'Olá [TR-ACCESS:eyJ2ZXJzaW9uIjoxfQ.signature] [TR-ACCESS:malformed$token]',
    ];

    for (const [index, body] of bodies.entries()) {
      const rawBody = Buffer.from(
        JSON.stringify({
          entry: [
            {
              changes: [
                {
                  value: {
                    messages: [
                      {
                        from: '5511999999999',
                        id: 'wamid.invalid-marker-' + index,
                        timestamp: '1795440000',
                        type: 'text',
                        text: { body },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        }),
      );
      const signature =
        'sha256=' +
        createHmac('sha256', 's'.repeat(32)).update(rawBody).digest('hex');

      await expect(service.processWebhook(rawBody, signature)).resolves.toEqual(
        {
          processed: 0,
          ignored: 1,
          deliveryStatusesUpdated: 0,
        },
      );
    }

    expect(receiveInboundMessage).not.toHaveBeenCalled();
  });
});
