import { ConversationIntent } from '../domain/conversation-policy';
import { WhatsAppAgentRouter } from './whatsapp-agent-router.service';

describe('WhatsAppAgentRouter', () => {
  const router = new WhatsAppAgentRouter();
  const now = new Date('2026-11-25T12:00:00.000Z');

  it('routes new prospects to the commercial agent', () => {
    expect(
      router.route({ intent: ConversationIntent.GENERAL, paidAt: null, now })
        .role,
    ).toBe('COMMERCIAL');
  });

  it('routes billing and access issues to support regardless of purchase age', () => {
    expect(
      router.route({
        intent: ConversationIntent.BILLING_OR_ACCESS,
        paidAt: new Date('2026-11-24T12:00:00.000Z'),
        now,
      }).role,
    ).toBe('SUPPORT');
  });

  it('routes recent buyers to onboarding for the first 14 days', () => {
    expect(
      router.route({
        intent: ConversationIntent.TRAINING_SUPPORT,
        paidAt: new Date('2026-11-20T12:00:00.000Z'),
        now,
      }).role,
    ).toBe('ONBOARDING');
  });

  it('routes older buyers to retention', () => {
    expect(
      router.route({
        intent: ConversationIntent.GENERAL,
        paidAt: new Date('2026-11-01T12:00:00.000Z'),
        now,
      }).role,
    ).toBe('RETENTION');
  });

  it('never returns empty instructions', () => {
    for (const paidAt of [null, new Date('2026-11-24T12:00:00.000Z')]) {
      expect(
        router.route({ intent: ConversationIntent.GENERAL, paidAt, now })
          .instructions.length,
      ).toBeGreaterThan(100);
    }
  });
  it('enforces least-privilege tool allowlists for every agent role', () => {
    const commercial = router.route({
      intent: ConversationIntent.GENERAL,
      paidAt: null,
      now,
    });
    const support = router.route({
      intent: ConversationIntent.BILLING_OR_ACCESS,
      paidAt: null,
      now,
    });
    const onboarding = router.route({
      intent: ConversationIntent.GENERAL,
      paidAt: new Date('2026-11-24T12:00:00.000Z'),
      now,
    });
    const retention = router.route({
      intent: ConversationIntent.GENERAL,
      paidAt: new Date('2026-11-01T12:00:00.000Z'),
      now,
    });

    expect(commercial.allowedTools).toEqual(['knowledge.read_published']);
    expect(support.allowedTools).toContain('customer.read_order_summary');
    expect(support.allowedTools).toContain('customer.read_access_status');
    expect(onboarding.allowedTools).toEqual(support.allowedTools);
    expect(retention.allowedTools).toContain('customer.read_order_summary');
    expect(retention.allowedTools).not.toContain('customer.read_access_status');
    expect(retention.allowedTools).not.toContain('commercial.sync_lead');
  });
});
