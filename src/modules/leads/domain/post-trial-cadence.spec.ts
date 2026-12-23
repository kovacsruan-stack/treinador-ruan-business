import {
  buildPostTrialCadence,
  evaluatePostTrialEligibility,
  postTrialIdempotencyKey,
} from './post-trial-cadence';

describe('post-trial cadence', () => {
  it('agenda D+1, D+3 e D+7 às 10h de São Paulo', () => {
    const cadence = buildPostTrialCadence(new Date('2026-12-23T15:00:00.000Z'));
    expect(
      cadence.map((step) => [step.code, step.scheduledAt.toISOString()]),
    ).toEqual([
      ['POST_TRIAL_D1', '2026-12-24T13:00:00.000Z'],
      ['POST_TRIAL_D3', '2026-12-26T13:00:00.000Z'],
      ['POST_TRIAL_D7', '2026-12-30T13:00:00.000Z'],
    ]);
  });

  it('move domingo para segunda-feira', () => {
    const cadence = buildPostTrialCadence(new Date('2026-12-26T15:00:00.000Z'));
    expect(cadence[0].scheduledAt.toISOString()).toBe(
      '2026-12-28T13:00:00.000Z',
    );
  });

  it('rejeita data inválida e gera chave idempotente estável', () => {
    expect(() => buildPostTrialCadence(new Date('invalid'))).toThrow(
      'trialStartedAt inválido',
    );
    expect(
      postTrialIdempotencyKey(
        'lead-1',
        new Date('2026-12-23T15:00:00.000Z'),
        'POST_TRIAL_D1',
      ),
    ).toBe('post-trial:lead-1:2026-12-23T15:00:00.000Z:POST_TRIAL_D1');
  });

  it('exige consentimento e bloqueia opt-out e status terminal', () => {
    const consent = new Date('2026-12-23T15:00:00.000Z');
    expect(
      evaluatePostTrialEligibility({
        status: 'NEW',
        marketingConsentAt: consent,
        marketingRevoked: false,
      }),
    ).toEqual({ eligible: true, reason: null });
    expect(
      evaluatePostTrialEligibility({
        status: 'NEW',
        marketingConsentAt: null,
        marketingRevoked: false,
      }),
    ).toEqual({ eligible: false, reason: 'MISSING_MARKETING_CONSENT' });
    expect(
      evaluatePostTrialEligibility({
        status: 'NEW',
        marketingConsentAt: consent,
        marketingRevoked: true,
      }),
    ).toEqual({ eligible: false, reason: 'MARKETING_REVOKED' });
    expect(
      evaluatePostTrialEligibility({
        status: 'CONVERTED',
        marketingConsentAt: consent,
        marketingRevoked: false,
      }),
    ).toEqual({ eligible: false, reason: 'TERMINAL_STATUS' });
    expect(
      evaluatePostTrialEligibility({
        status: 'LOST',
        marketingConsentAt: consent,
        marketingRevoked: false,
      }),
    ).toEqual({ eligible: false, reason: 'TERMINAL_STATUS' });
  });
});
