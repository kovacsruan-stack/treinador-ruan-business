import { WhatsAppOutboxService } from '../application/whatsapp-outbox.service';
import { WhatsAppOutboxController } from './whatsapp-outbox.controller';

describe('WhatsAppOutboxController', () => {
  const processBatch = jest.fn();
  const controller = new WhatsAppOutboxController({
    processBatch,
  } as unknown as WhatsAppOutboxService);

  beforeEach(() => jest.clearAllMocks());

  it('runs a bounded batch through the outbox service', async () => {
    const result = {
      claimed: 20,
      sent: 18,
      retrying: 1,
      failed: 1,
      dead: 0,
    };
    processBatch.mockResolvedValue(result);

    await expect(controller.process()).resolves.toBe(result);
    expect(processBatch).toHaveBeenCalledWith(20);
  });
});
