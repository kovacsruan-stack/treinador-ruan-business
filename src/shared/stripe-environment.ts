/**
 * Separação homologação x produção do Stripe (fail-closed).
 *
 * APP_ENVIRONMENT: production | homologation | development | test
 * STRIPE_EXPECTED_LIVEMODE: true | false (opcional; se divergir do
 * APP_ENVIRONMENT production/homologation, a configuração é inválida).
 *
 * Regras:
 * - production exige livemode=true e chave sk_live_/rk_live_;
 * - homologation exige livemode=false e chave sk_test_/rk_test_;
 * - evento webhook com livemode divergente nunca é processado;
 * - sessão só é "paga" com payment_status === 'paid'.
 *   'no_payment_required' (cupom 100%, sessão gratuita) NÃO concede
 *   acesso, NÃO marca PAID e NÃO dispara Purchase.
 */
export type AppEnvironment =
  | 'production'
  | 'homologation'
  | 'development'
  | 'test';

export interface StripeEnvironmentConfig {
  appEnvironment: AppEnvironment;
  expectedLivemode: boolean;
  /** true em production/homologation ou com STRIPE_EXPECTED_LIVEMODE. */
  enforced: boolean;
}

type ConfigGetter = (key: string) => string | undefined;

export function resolveStripeEnvironment(
  get: ConfigGetter,
): StripeEnvironmentConfig {
    const configured = get('APP_ENVIRONMENT')?.trim().toLowerCase();
    if (!configured && get('NODE_ENV')?.trim().toLowerCase() === 'production') {
      throw new Error(
        'APP_ENVIRONMENT é obrigatória quando NODE_ENV=production ' +
          '(production ou homologation); sem ela o Stripe fica bloqueado.',
      );
    }
    const raw = configured || 'development';
    if (
      raw !== 'production' &&
      raw !== 'homologation' &&
      raw !== 'development' &&
      raw !== 'test'
    ) {
      throw new Error(
        'APP_ENVIRONMENT inválido: use production, homologation, development ou test.',
      );
    }
    const appEnvironment: AppEnvironment = raw;
    // Vocabulários legados só são aceitos se concordarem com a fonte única.
    const legacyAppEnv = get('APP_ENV')?.trim().toLowerCase();
    if (legacyAppEnv) {
      const legacyMapped =
        legacyAppEnv === 'staging' ? 'homologation' : legacyAppEnv;
      if (legacyMapped !== appEnvironment) {
        throw new Error(
          'APP_ENV diverge de APP_ENVIRONMENT; use só APP_ENVIRONMENT.',
        );
      }
    }
    const legacyStripeMode = get('STRIPE_MODE')?.trim().toLowerCase();
    if (legacyStripeMode) {
      const expectedMode = appEnvironment === 'production' ? 'live' : 'test';
      if (legacyStripeMode !== expectedMode) {
        throw new Error(
          'STRIPE_MODE diverge de APP_ENVIRONMENT; use só APP_ENVIRONMENT.',
        );
      }
    }
    const derived = appEnvironment === 'production';
    const explicit = get('STRIPE_EXPECTED_LIVEMODE')?.trim().toLowerCase();
    if (explicit !== undefined && explicit !== '') {
      if (explicit !== 'true' && explicit !== 'false') {
        throw new Error('STRIPE_EXPECTED_LIVEMODE deve ser true ou false.');
      }
      const expectedLivemode = explicit === 'true';
      if (
        (appEnvironment === 'production' || appEnvironment === 'homologation') &&
        expectedLivemode !== derived
      ) {
        throw new Error(
          'STRIPE_EXPECTED_LIVEMODE diverge de APP_ENVIRONMENT; ' +
            'homologação nunca usa live e produção nunca usa test.',
        );
      }
      return { appEnvironment, expectedLivemode, enforced: true };
    }
    return {
        appEnvironment,
        expectedLivemode: derived,
        enforced:
          appEnvironment === 'production' || appEnvironment === 'homologation',
    };
}

export function stripeKeyLivemode(secretKey: string): boolean | null {
  if (/^(sk|rk)_live_/.test(secretKey)) return true;
  if (/^(sk|rk)_test_/.test(secretKey)) return false;
  return null;
}

/** Lança se a chave não pertence ao ambiente esperado. */
export function assertStripeKeyMatchesEnvironment(
  secretKey: string,
  env: StripeEnvironmentConfig,
): void {
  const livemode = stripeKeyLivemode(secretKey.trim());
  if (livemode === null) {
    if (!env.enforced) return;
    throw new Error(
      'Chave Stripe com prefixo não reconhecido; checkout bloqueado.',
    );
  }
  if (!env.enforced) return;
  if (livemode !== env.expectedLivemode) {
    throw new Error(
      env.expectedLivemode
        ? 'Produção exige chave Stripe live; chave de teste recusada.'
        : 'Homologação exige chave Stripe de teste; chave live recusada.',
    );
  }
}

export function stripeEventMatchesEnvironment(
  eventLivemode: boolean,
  env: StripeEnvironmentConfig,
): boolean {
  return !env.enforced || eventLivemode === env.expectedLivemode;
}

/** Somente pagamento confirmado. Nunca 'no_payment_required'. */
export function isStripeSessionPaid(paymentStatus: string | null): boolean {
  return paymentStatus === 'paid';
}
