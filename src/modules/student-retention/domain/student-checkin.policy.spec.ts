import {
  calculateCheckInDate,
  canTransitionCheckInStatus,
  classifyCheckInFeedback,
  DEFAULT_CHECKIN_CONFIGS,
  generateCheckInIdempotencyKey,
} from './student-checkin.policy';

describe('StudentCheckInPolicy', () => {
  describe('calculateCheckInDate and generateCheckInIdempotencyKey', () => {
    it('calculates scheduled dates based on offset days and fixed UTC hour', () => {
      const paidAt = new Date('2026-11-01T10:00:00.000Z');
      const d7 = calculateCheckInDate(paidAt, 7);
      expect(d7.toISOString()).toBe('2026-11-08T14:00:00.000Z');

      const d15 = calculateCheckInDate(paidAt, 15);
      expect(d15.toISOString()).toBe('2026-11-16T14:00:00.000Z');

      const d30 = calculateCheckInDate(paidAt, 30);
      expect(d30.toISOString()).toBe('2026-12-01T14:00:00.000Z');
    });

    it('generates consistent and deterministic idempotency keys', () => {
      const key1 = generateCheckInIdempotencyKey(
        'JOURNEY-123',
        'DAY_7_ONBOARDING',
      );
      const key2 = generateCheckInIdempotencyKey(
        ' journey-123 ',
        'DAY_7_ONBOARDING',
      );
      expect(key1).toBe('checkin:journey-123:DAY_7_ONBOARDING');
      expect(key1).toBe(key2);
    });

    it('has 7, 15 and 30 days enabled by default and 45, 60, 90 available', () => {
      const enabled = DEFAULT_CHECKIN_CONFIGS.filter((c) => c.enabledByDefault);
      expect(enabled.map((c) => c.offsetDays)).toEqual([7, 15, 30]);

      const all = DEFAULT_CHECKIN_CONFIGS.map((c) => c.offsetDays);
      expect(all).toContain(45);
      expect(all).toContain(60);
      expect(all).toContain(90);
    });
  });

  describe('canTransitionCheckInStatus', () => {
    it('allows valid transitions in check-in lifecycle', () => {
      expect(canTransitionCheckInStatus('SCHEDULED', 'READY')).toBe(true);
      expect(canTransitionCheckInStatus('READY', 'SENT')).toBe(true);
      expect(canTransitionCheckInStatus('SENT', 'RESPONDED')).toBe(true);
      expect(canTransitionCheckInStatus('RESPONDED', 'COMPLETED')).toBe(true);
      expect(canTransitionCheckInStatus('SCHEDULED', 'CANCELED')).toBe(true);
      expect(canTransitionCheckInStatus('CANCELED', 'SCHEDULED')).toBe(true); // Rescheduling
    });

    it('rejects invalid backwards or illegal transitions', () => {
      expect(canTransitionCheckInStatus('COMPLETED', 'SCHEDULED')).toBe(false);
      expect(canTransitionCheckInStatus('COMPLETED', 'READY')).toBe(false);
      expect(canTransitionCheckInStatus('SCHEDULED', 'RESPONDED')).toBe(false);
    });
  });

  describe('classifyCheckInFeedback', () => {
    it('identifies clinical / health signals and mandates immediate human review', () => {
      const result = classifyCheckInFeedback(
        'Estou sentindo uma dor aguda no ombro esquerdo ao fazer supino.',
      );
      expect(result.category).toBe('NEEDS_SUPPORT');
      expect(result.isClinicalSignal).toBe(true);
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('CRITICAL');
    });

    it('identifies refund and chargeback requests with high priority', () => {
      const result = classifyCheckInFeedback(
        'Quero pedir meu reembolso, me arrependi da compra.',
      );
      expect(result.category).toBe('REFUND_REQUEST');
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('CRITICAL');
    });

    it('identifies cancellation requests', () => {
      const result = classifyCheckInFeedback(
        'Quero cancelar meu plano, não vou continuar.',
      );
      expect(result.category).toBe('CANCEL_REQUEST');
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('HIGH');
    });

    it('identifies access and login issues', () => {
      const result = classifyCheckInFeedback(
        'Não consigo entrar no app do MFIT, minha senha dá erro.',
      );
      expect(result.category).toBe('ACCESS_ISSUE');
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('HIGH');
    });

    it('identifies human handover requests', () => {
      const result = classifyCheckInFeedback(
        'Quero falar com o Ruan de verdade, não com robô.',
      );
      expect(result.category).toBe('HUMAN_REQUEST');
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('HIGH');
    });

    it('identifies dissatisfaction and frustration', () => {
      const result = classifyCheckInFeedback(
        'Não gostei da plataforma, achei muito ruim e difícil.',
      );
      expect(result.category).toBe('DISSATISFIED');
      expect(result.requiresHumanReview).toBe(true);
      expect(result.urgency).toBe('HIGH');
    });

    it('identifies technical training questions', () => {
      const result = classifyCheckInFeedback(
        'Tenho uma dúvida no treino: quantas séries e repetições faço no agachamento?',
      );
      expect(result.category).toBe('TRAINING_QUESTION');
      expect(result.requiresHumanReview).toBe(false);
      expect(result.urgency).toBe('MEDIUM');
    });

    it('identifies satisfaction and positive feedback', () => {
      const result = classifyCheckInFeedback(
        'O treino está excelente, muito bom mesmo! Estou adorando.',
      );
      expect(result.category).toBe('SATISFIED');
      expect(result.requiresHumanReview).toBe(false);
      expect(result.urgency).toBe('LOW');
    });

    it('identifies low engagement monosyllabic answers', () => {
      const result = classifyCheckInFeedback('ok');
      expect(result.category).toBe('LOW_ENGAGEMENT');
      expect(result.requiresHumanReview).toBe(false);
    });

    it('falls back to UNKNOWN for generic unstructured messages', () => {
      const result = classifyCheckInFeedback('talvez depois');
      expect(result.category).toBe('UNKNOWN');
      expect(result.requiresHumanReview).toBe(false);
    });
  });
});
