export type MarketCode = 'BR' | 'PT' | 'EU' | 'US' | 'CA' | 'OTHER';
export type ProductCode = 'TREINO-ESSENCIAL' | 'CONSULTORIA-ACOMPANHADA';
export interface MarketPrice {
  market: MarketCode;
  currency: string;
  amount: string;
  stripePriceId: string;
  lookupKey: string;
  upgradeCouponId?: string;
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
const ESSENTIAL: Record<MarketCode, MarketPrice> = {
  BR: {
    market: 'BR',
    currency: 'BRL',
    amount: '47.90',
    stripePriceId: 'price_1UlzbXJKSqr8gbEaaSDsRPTL',
    lookupKey: 'protocolo_essencial_brl_4790',
  },
  PT: {
    market: 'PT',
    currency: 'EUR',
    amount: '29.90',
    stripePriceId: 'price_1Um3MJJKSqr8gbEapajU2X1d',
    lookupKey: 'protocolo_essencial_eur_2990_pt',
  },
  EU: {
    market: 'EU',
    currency: 'EUR',
    amount: '29.90',
    stripePriceId: 'price_1Um3MJJKSqr8gbEapajU2X1d',
    lookupKey: 'protocolo_essencial_eur_2990_pt',
  },
  US: {
    market: 'US',
    currency: 'USD',
    amount: '29.90',
    stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
    lookupKey: 'protocolo_essencial_usd_2990_us',
  },
  CA: {
    market: 'CA',
    currency: 'CAD',
    amount: '39.90',
    stripePriceId: 'price_1UpBk3JKSqr8gbEaTgNPzKra',
    lookupKey: 'protocolo_essencial_cad_3990_ca',
  },
  OTHER: {
    market: 'OTHER',
    currency: 'USD',
    amount: '29.90',
    stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
    lookupKey: 'protocolo_essencial_usd_2990_us',
  },
};
const COACHING: Record<MarketCode, MarketPrice> = {
  BR: {
    market: 'BR',
    currency: 'BRL',
    amount: '197.00',
    stripePriceId: 'price_1Um3NlJKSqr8gbEazKA0MrlF',
    lookupKey: 'consultoria_acompanhada_brl_19700_month_br',
    upgradeCouponId: '3OBXzbt7',
  },
  PT: {
    market: 'PT',
    currency: 'EUR',
    amount: '69.00',
    stripePriceId: 'price_1Um3MQJKSqr8gbEaazfanwBH',
    lookupKey: 'consultoria_acompanhada_eur_6900_month_pt',
    upgradeCouponId: 'stYMeYb3',
  },
  EU: {
    market: 'EU',
    currency: 'EUR',
    amount: '69.00',
    stripePriceId: 'price_1UpEGTJKSqr8gbEakrW5BWra',
    lookupKey: 'consultoria_acompanhada_eur_6900_month_eu',
    upgradeCouponId: 'stYMeYb3',
  },
  US: {
    market: 'US',
    currency: 'USD',
    amount: '89.00',
    stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
    lookupKey: 'consultoria_acompanhada_usd_8900_month_us',
    upgradeCouponId: 'cUsp7zmI',
  },
  CA: {
    market: 'CA',
    currency: 'CAD',
    amount: '119.00',
    stripePriceId: 'price_1UpEGSJKSqr8gbEa2pQVM78u',
    lookupKey: 'consultoria_acompanhada_cad_11900_month_ca',
    upgradeCouponId: 'X3rbqJ7Q',
  },
  OTHER: {
    market: 'OTHER',
    currency: 'USD',
    amount: '89.00',
    stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
    lookupKey: 'consultoria_acompanhada_usd_8900_month_us',
    upgradeCouponId: 'cUsp7zmI',
  },
};
export const MARKET_PRICES: Record<
  ProductCode,
  Record<MarketCode, MarketPrice>
> = {
  'TREINO-ESSENCIAL': ESSENTIAL,
  'CONSULTORIA-ACOMPANHADA': COACHING,
};
export function priceForCountry(
  product: ProductCode,
  countryCode?: string | null,
): MarketPrice {
  const market = resolveMarket(countryCode);
  const base = MARKET_PRICES[product][market];
  const suffix = `${product.replace(/-/g, '_')}_${market}`;
  const priceOverride = process.env[`STRIPE_PRICE_${suffix}`]?.trim();
  const couponOverride = process.env[`STRIPE_COUPON_${suffix}`]?.trim();
  return {
    ...base,
    stripePriceId: priceOverride?.startsWith('price_')
      ? priceOverride
      : base.stripePriceId,
    upgradeCouponId: couponOverride ? couponOverride : base.upgradeCouponId,
  };
}
