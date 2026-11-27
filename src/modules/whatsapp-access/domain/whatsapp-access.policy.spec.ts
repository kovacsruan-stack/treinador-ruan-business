import {
  buildRecoverySchedule,
  resolveWhatsAppAccess,
  WhatsAppAccessStatus,
} from './whatsapp-access.policy';

describe('WhatsApp access policy', () => {
  const now = new Date('2026-11-23T12:00:00.000Z');

  it('keeps member features active while subscription is active', () => {
    expect(
      resolveWhatsAppAccess({
        subscriptionActive: true,
        paidThrough: null,
        now,
        marketingConsentAt: null,
        marketingOptOutAt: null,
      }),
    ).toEqual({
      status: WhatsAppAccessStatus.ACTIVE,
      canUseMemberFeatures: true,
      canReceiveRecoveryMessages: false,
    });
  });

  it('keeps access until the already-paid period ends after cancellation', () => {
    const result = resolveWhatsAppAccess({
      subscriptionActive: false,
      paidThrough: new Date('2026-11-24T12:00:00.000Z'),
      now,
      marketingConsentAt: new Date('2026-10-01T12:00:00.000Z'),
      marketingOptOutAt: null,
    });
    expect(result.status).toBe(WhatsAppAccessStatus.ACTIVE);
    expect(result.canUseMemberFeatures).toBe(true);
    expect(result.canReceiveRecoveryMessages).toBe(false);
  });

  it('allows recovery messages only with valid marketing consent', () => {
    const result = resolveWhatsAppAccess({
      subscriptionActive: false,
      paidThrough: null,
      now,
      marketingConsentAt: new Date('2026-10-01T12:00:00.000Z'),
      marketingOptOutAt: null,
    });
    expect(result.status).toBe(WhatsAppAccessStatus.RECOVERY);
    expect(result.canUseMemberFeatures).toBe(false);
    expect(result.canReceiveRecoveryMessages).toBe(true);
  });

  it('blocks recovery after opt-out', () => {
    const result = resolveWhatsAppAccess({
      subscriptionActive: false,
      paidThrough: null,
      now,
      marketingConsentAt: new Date('2026-10-01T12:00:00.000Z'),
      marketingOptOutAt: new Date('2026-11-01T12:00:00.000Z'),
    });
    expect(result.status).toBe(WhatsAppAccessStatus.BLOCKED);
    expect(result.canReceiveRecoveryMessages).toBe(false);
  });

  it('schedules exactly three recovery attempts at 7, 15 and 30 days', () => {
    expect(buildRecoverySchedule(now)).toEqual([
      { attemptNumber: 1, scheduledAt: new Date('2026-11-30T12:00:00.000Z') },
      { attemptNumber: 2, scheduledAt: new Date('2026-12-08T12:00:00.000Z') },
      { attemptNumber: 3, scheduledAt: new Date('2026-12-23T12:00:00.000Z') },
    ]);
  });
});
