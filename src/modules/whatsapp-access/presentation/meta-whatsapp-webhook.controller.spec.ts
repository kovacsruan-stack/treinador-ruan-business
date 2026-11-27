import { MetaWhatsAppWebhookService } from '../application/meta-whatsapp-webhook.service';
import { MetaWhatsAppWebhookController } from './meta-whatsapp-webhook.controller';

describe('MetaWhatsAppWebhookController', () => {
  const verifyChallenge = jest.fn();
  const processWebhook = jest.fn();
  const controller = new MetaWhatsAppWebhookController({
    verifyChallenge,
    processWebhook,
  } as unknown as MetaWhatsAppWebhookService);

  beforeEach(() => jest.clearAllMocks());

  it('delegates Meta verification challenge values', () => {
    verifyChallenge.mockReturnValue('challenge-value');

    expect(
      controller.verify('subscribe', 'verify-token', 'challenge-value'),
    ).toBe('challenge-value');
    expect(verifyChallenge).toHaveBeenCalledWith(
      'subscribe',
      'verify-token',
      'challenge-value',
    );
  });

  it('passes the raw request body and signature to the webhook service', async () => {
    const rawBody = Buffer.from('{"object":"whatsapp_business_account"}');
    const result = { processed: 1, ignored: 0 };
    processWebhook.mockResolvedValue(result);

    await expect(
      controller.receive({ rawBody } as never, 'sha256=signature'),
    ).resolves.toBe(result);
    expect(processWebhook).toHaveBeenCalledWith(rawBody, 'sha256=signature');
  });
});
