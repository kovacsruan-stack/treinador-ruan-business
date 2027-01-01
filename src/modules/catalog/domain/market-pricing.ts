export type MarketCode = 'BR' | 'PT' | 'EU' | 'US' | 'CA' | 'OTHER';
export type ProductCode = 'TREINO-ESSENCIAL' | 'CONSULTORIA-ACOMPANHADA';
export interface MarketPrice {
  market: MarketCode;
  currency: string;
  amount: string;
  stripePriceId: string;
  lookupKey: string;
  billingType: 'one_time' | 'recurring_month';
}
const EUROZONE = new Set([
  'AT',
  'BE',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'SI',
  'SK',
]);
const LUSOPHONE = new Set(['AO', 'CV', 'GW', 'MZ', 'ST', 'TL']);
export function resolveMarket(countryCode?: string | null): MarketCode {
  const c = countryCode?.trim().toUpperCase();
  if (!c) return 'OTHER';
  if (c === 'BR') return 'BR';
  if (c === 'PT') return 'PT';
  if (c === 'US') return 'US';
  if (c === 'CA') return 'CA';
  if (EUROZONE.has(c)) return 'EU';
  return 'OTHER';
}
export function marketLanguage(countryCode?: string | null): 'pt' | 'en' {
  const c = countryCode?.trim().toUpperCase();
  return c === 'BR' || c === 'PT' || (c !== undefined && LUSOPHONE.has(c))
    ? 'pt'
    : 'en';
}
const WORLD_PRICES: Record<ProductCode, Omit<MarketPrice, 'market'>> = {
  'TREINO-ESSENCIAL': {
    currency: 'USD',
    amount: '29.90',
    stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
    lookupKey: 'protocolo_essencial_usd_2990_world',
    billingType: 'one_time',
  },
  'CONSULTORIA-ACOMPANHADA': {
    currency: 'USD',
    amount: '89.00',
    stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
    lookupKey: 'consultoria_acompanhada_usd_8900_month_world',
    billingType: 'recurring_month',
  },
};

export const CHECKOUT_METADATA = {
  protocol_expiration: 'none',
  support_days: '15',
  support_scope: 'simple_questions',
  upgrade_credit: 'none',
} as const;

export function priceForCountry(
  product: ProductCode,
  countryCode?: string | null,
): MarketPrice {
  const market = resolveMarket(countryCode);
  const base = WORLD_PRICES[product];
  const envKey =
    product === 'TREINO-ESSENCIAL'
      ? 'STRIPE_PRICE_TREINO_ESSENCIAL_USD'
      : 'STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_USD';
  const override = process.env[envKey]?.trim();
  // Fonte única: APP_ENVIRONMENT (legado APP_ENV/STRIPE_MODE só se concordar).
  const appEnvironment = (process.env.APP_ENVIRONMENT ?? '')
    .trim()
    .toLowerCase();
  const legacyAppEnv = (process.env.APP_ENV ?? '').trim().toLowerCase();
  if (legacyAppEnv) {
    const mapped = legacyAppEnv === 'staging' ? 'homologation' : legacyAppEnv;
    if (mapped !== appEnvironment) {
      throw new Error('APP_ENV diverge de APP_ENVIRONMENT.');
    }
  }
  const legacyStripeMode = (process.env.STRIPE_MODE ?? '').trim().toLowerCase();
  if (legacyStripeMode) {
    const expectedMode = appEnvironment === 'production' ? 'live' : 'test';
    if (legacyStripeMode !== expectedMode) {
      throw new Error('STRIPE_MODE diverge de APP_ENVIRONMENT.');
    }
  }
  const isHomologation = ['homologation', 'test'].includes(appEnvironment);
  if (isHomologation && !override?.startsWith('price_')) {
    throw new Error(
      'Homologação exige APP_ENVIRONMENT=homologation e price ID USD de teste explícito.',
    );
  }
  if (override && !override.startsWith('price_')) {
    throw new Error(`${envKey} inválido.`);
  }
  return { market, ...base, stripePriceId: override ?? base.stripePriceId };
}
