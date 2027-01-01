import {
  assertStripeKeyMatchesEnvironment,
  isStripeSessionPaid,
  resolveStripeEnvironment,
  stripeEventMatchesEnvironment,
} from './stripe-environment';

const from = (vars: Record<string, string>) => (key: string) => vars[key];

describe('stripe-environment (homologação x produção)', () => {
  it('homologação espera livemode=false; produção espera true', () => {
    expect(
      resolveStripeEnvironment(from({ APP_ENVIRONMENT: 'homologation' })),
    ).toEqual({
      appEnvironment: 'homologation',
      expectedLivemode: false,
      enforced: true,
    });
    expect(
      resolveStripeEnvironment(from({ APP_ENVIRONMENT: 'production' })),
    ).toEqual({
      appEnvironment: 'production',
      expectedLivemode: true,
      enforced: true,
    });
  });

  it('divergência explícita homologação/live é configuração inválida', () => {
    expect(() =>
      resolveStripeEnvironment(
        from({
          APP_ENVIRONMENT: 'homologation',
          STRIPE_EXPECTED_LIVEMODE: 'true',
        }),
      ),
    ).toThrow(/diverge/);
  });

  it('chave live é recusada em homologação e chave test em produção', () => {
    const homolog = resolveStripeEnvironment(
      from({ APP_ENVIRONMENT: 'homologation' }),
    );
    const prod = resolveStripeEnvironment(
      from({ APP_ENVIRONMENT: 'production' }),
    );
    expect(() =>
      assertStripeKeyMatchesEnvironment('sk_live_exemplo', homolog),
    ).toThrow(/live recusada/);
    expect(() =>
      assertStripeKeyMatchesEnvironment('sk_test_exemplo', prod),
    ).toThrow(/teste recusada/);
    expect(() =>
      assertStripeKeyMatchesEnvironment('sk_test_exemplo', homolog),
    ).not.toThrow();
    expect(() =>
      assertStripeKeyMatchesEnvironment('chave-desconhecida', homolog),
    ).toThrow(/não reconhecido/);
  });

  it('evento test não processa em produção e evento live não processa em homologação', () => {
    const homolog = resolveStripeEnvironment(
      from({ APP_ENVIRONMENT: 'homologation' }),
    );
    const prod = resolveStripeEnvironment(
      from({ APP_ENVIRONMENT: 'production' }),
    );
    expect(stripeEventMatchesEnvironment(true, homolog)).toBe(false);
    expect(stripeEventMatchesEnvironment(false, prod)).toBe(false);
    expect(stripeEventMatchesEnvironment(false, homolog)).toBe(true);
  });

  it('APP_ENVIRONMENT é obrigatória com NODE_ENV=production (homologação no Render)', () => {
    expect(() =>
      resolveStripeEnvironment(from({ NODE_ENV: 'production' })),
    ).toThrow(/APP_ENVIRONMENT é obrigatória/);
    expect(
      resolveStripeEnvironment(
        from({ NODE_ENV: 'production', APP_ENVIRONMENT: 'homologation' }),
      ).expectedLivemode,
    ).toBe(false);
  });

  it('legado APP_ENV/STRIPE_MODE divergente é recusado', () => {
    expect(() =>
      resolveStripeEnvironment(
        from({ APP_ENVIRONMENT: 'homologation', APP_ENV: 'production' }),
      ),
    ).toThrow(/APP_ENV diverge/);
    expect(() =>
      resolveStripeEnvironment(
        from({ APP_ENVIRONMENT: 'homologation', STRIPE_MODE: 'live' }),
      ),
    ).toThrow(/STRIPE_MODE diverge/);
  });

  it("só 'paid' é pago; 'no_payment_required' nunca concede acesso", () => {
    expect(isStripeSessionPaid('paid')).toBe(true);
    expect(isStripeSessionPaid('no_payment_required')).toBe(false);
    expect(isStripeSessionPaid('unpaid')).toBe(false);
    expect(isStripeSessionPaid(null)).toBe(false);
  });
});
