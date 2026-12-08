import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { ConversationOrchestratorService } from './conversation-orchestrator.service';
import { MetaWhatsAppWebhookService } from './meta-whatsapp-webhook.service';
import { MetaWhatsAppDeliveryStatusService } from './meta-whatsapp-delivery-status.service';

describe('MetaWhatsAppWebhookService security and payload boundaries', () => {
  const appSecret = 's'.repeat(32);
  const verifyToken = 'v'.repeat(32);

  function createService(
    receiveInboundMessage = jest
      .fn()
      .mockResolvedValue({ outcome: 'PROCESSED' }),
    configValues: Record<string, string | undefined> = {
      META_APP_SECRET: appSecret,
      META_WHATSAPP_VERIFY_TOKEN: verifyToken,
    },
  ) {
    const config = {
      get: (key: string) => configValues[key],
    } as unknown as ConfigService;
    const orchestrator = {
      receiveInboundMessage,
    } as unknown as ConversationOrchestratorService;

    const applyDeliveryStatus = jest.fn().mockResolvedValue(0);
    const deliveryStatuses = {
      persistAndApply: applyDeliveryStatus,
    } as unknown as MetaWhatsAppDeliveryStatusService;

    return {
      service: new MetaWhatsAppWebhookService(
        config,
        orchestrator,
        deliveryStatuses,
      ),
      receiveInboundMessage,
      applyDeliveryStatus,
    };
  }

  function signedRequest(payload: unknown) {
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature =
      'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');
    return { rawBody, signature };
  }

  function message(overrides: Record<string, unknown> = {}) {
    return {
      from: '5511999999999',
      id: 'wamid.test',
      timestamp: String(Math.floor(Date.now() / 1000)),
      type: 'text',
      text: { body: 'Mensagem de teste' },
      ...overrides,
    };
  }

  function payload(messages: unknown[]) {
    return {
      entry: [
        {
          changes: [{ value: { messages } }],
        },
      ],
    };
  }

  it('fails closed when the verification token is missing or too short', () => {
    const { service } = createService(jest.fn(), {
      META_WHATSAPP_VERIFY_TOKEN: 'short',
    });

    expect(() =>
      service.verifyChallenge('subscribe', 'short', 'challenge'),
    ).toThrow(ServiceUnavailableException);
  });

  it.each([
    ['wrong mode', 'unsubscribe', verifyToken, 'challenge'],
    ['wrong token', 'subscribe', 'wrong-token', 'challenge'],
    ['empty challenge', 'subscribe', verifyToken, ''],
    ['oversized challenge', 'subscribe', verifyToken, 'x'.repeat(257)],
  ])('rejects %s during verification', (_label, mode, token, challenge) => {
    const { service } = createService();

    expect(() => service.verifyChallenge(mode, token, challenge)).toThrow(
      UnauthorizedException,
    );
  });

  it('fails closed when the application secret is missing or too short', async () => {
    const { service } = createService(jest.fn(), {
      META_APP_SECRET: 'short',
    });

    await expect(
      service.processWebhook(Buffer.from('{}'), 'sha256=' + '0'.repeat(64)),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('rejects missing, empty and oversized raw request bodies', async () => {
    const { service } = createService();
    const signature = 'sha256=' + '0'.repeat(64);

    await expect(service.processWebhook(undefined, signature)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      service.processWebhook(Buffer.alloc(0), signature),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.processWebhook(Buffer.alloc(1_048_577), signature),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects missing and malformed HMAC signatures', async () => {
    const { service } = createService();
    const body = Buffer.from('{}');

    await expect(service.processWebhook(body, undefined)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      service.processWebhook(body, 'sha256=invalid'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a validly signed request containing malformed JSON', async () => {
    const { service } = createService();
    const rawBody = Buffer.from('{invalid-json');
    const signature =
      'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');

    await expect(service.processWebhook(rawBody, signature)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('counts malformed messages and duplicate inbound events as ignored', async () => {
    const receiveInboundMessage = jest
      .fn()
      .mockResolvedValue({ outcome: 'DUPLICATE' });
    const { service } = createService(receiveInboundMessage);
    const request = signedRequest(
      payload([
        message(),
        message({ from: 'invalid-phone', id: 'wamid.bad-phone' }),
        message({ id: 'wamid.empty', text: { body: '   ' } }),
      ]),
    );

    await expect(
      service.processWebhook(request.rawBody, request.signature),
    ).resolves.toEqual({
      processed: 0,
      ignored: 3,
      deliveryStatusesUpdated: 0,
    });

    expect(receiveInboundMessage).toHaveBeenCalledTimes(1);
    expect(receiveInboundMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneE164: '+5511999999999',
        providerMessageId: 'wamid.test',
        body: 'Mensagem de teste',
      }),
    );
  });

  it('rejects payloads containing more than 100 text messages', async () => {
    const receiveInboundMessage = jest.fn();
    const { service } = createService(receiveInboundMessage);
    const request = signedRequest(
      payload(Array.from({ length: 101 }, () => message())),
    );

    await expect(
      service.processWebhook(request.rawBody, request.signature),
    ).rejects.toThrow(UnauthorizedException);
    expect(receiveInboundMessage).not.toHaveBeenCalled();
  });

  it('processes signed delivery status callbacks without inbound messages', async () => {
    const { service, receiveInboundMessage, applyDeliveryStatus } =
      createService();
    applyDeliveryStatus.mockResolvedValue(1);
    const request = signedRequest({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  {
                    id: 'wamid.status-123',
                    status: 'delivered',
                    timestamp: String(Math.floor(Date.now() / 1000)),
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    await expect(
      service.processWebhook(request.rawBody, request.signature),
    ).resolves.toEqual({
      processed: 0,
      ignored: 0,
      deliveryStatusesUpdated: 1,
    });

    expect(receiveInboundMessage).not.toHaveBeenCalled();
    expect(applyDeliveryStatus).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'wamid.status-123',
        status: 'delivered',
      }),
    ]);
  });

  it('rejects payloads with more than 100 combined messages and statuses', async () => {
    const { service } = createService();
    const request = signedRequest({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: Array.from({ length: 101 }, (_, index) => ({
                  id: 'wamid.status-' + index,
                  status: 'delivered',
                  timestamp: String(Math.floor(Date.now() / 1000)),
                })),
              },
            },
          ],
        },
      ],
    });

    await expect(
      service.processWebhook(request.rawBody, request.signature),
    ).rejects.toThrow(UnauthorizedException);
  });
});
