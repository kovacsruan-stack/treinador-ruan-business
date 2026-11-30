import { isMarketingChannelAuthorized } from './consent.policy';

describe('isMarketingChannelAuthorized', () => {
  const date = (value: string) => new Date(value);

  it('does not treat a general opt-in as channel-specific permission', () => {
    expect(
      isMarketingChannelAuthorized(
        [
          {
            channel: 'UNSPECIFIED',
            action: 'GRANTED',
            occurredAt: date('2026-11-26T10:00:00.000Z'),
          },
        ],
        'WHATSAPP',
      ),
    ).toBe(false);
  });

  it('allows a channel only after an explicit grant for that channel', () => {
    expect(
      isMarketingChannelAuthorized(
        [
          {
            channel: 'WHATSAPP',
            action: 'GRANTED',
            occurredAt: date('2026-11-26T10:00:00.000Z'),
          },
        ],
        'WHATSAPP',
      ),
    ).toBe(true);
  });

  it('applies a later global revocation to all channels', () => {
    expect(
      isMarketingChannelAuthorized(
        [
          {
            channel: 'WHATSAPP',
            action: 'GRANTED',
            occurredAt: date('2026-11-26T10:00:00.000Z'),
          },
          {
            channel: 'UNSPECIFIED',
            action: 'REVOKED',
            occurredAt: date('2026-11-26T11:00:00.000Z'),
          },
        ],
        'WHATSAPP',
      ),
    ).toBe(false);
  });

  it('allows a new explicit channel grant after an older global revocation', () => {
    expect(
      isMarketingChannelAuthorized(
        [
          {
            channel: 'UNSPECIFIED',
            action: 'REVOKED',
            occurredAt: date('2026-11-26T10:00:00.000Z'),
          },
          {
            channel: 'EMAIL',
            action: 'GRANTED',
            occurredAt: date('2026-11-26T11:00:00.000Z'),
          },
        ],
        'EMAIL',
      ),
    ).toBe(true);
  });
});
