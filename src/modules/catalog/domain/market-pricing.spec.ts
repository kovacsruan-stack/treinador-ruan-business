import {
  marketLanguage,
  priceForCountry,
  resolveMarket,
} from './market-pricing';
describe('market pricing', () => {
  it.each([
    ['BR', 'BR'],
    ['PT', 'PT'],
    ['DE', 'EU'],
    ['US', 'US'],
    ['CA', 'CA'],
    ['JP', 'OTHER'],
    [null, 'OTHER'],
  ])('%s -> %s', (c, m) => expect(resolveMarket(c as string)).toBe(m));
  it('essential prices by market', () => {
    expect(priceForCountry('TREINO-ESSENCIAL', 'BR')).toMatchObject({
      currency: 'BRL',
      amount: '47.90',
    });
    expect(priceForCountry('TREINO-ESSENCIAL', 'DE')).toMatchObject({
      currency: 'EUR',
      amount: '29.90',
    });
    expect(priceForCountry('TREINO-ESSENCIAL', 'CA')).toMatchObject({
      currency: 'CAD',
      amount: '39.90',
    });
    expect(priceForCountry('TREINO-ESSENCIAL', 'JP')).toMatchObject({
      currency: 'USD',
      amount: '29.90',
    });
  });
  it('coaching prices and upgrade coupons', () => {
    expect(priceForCountry('CONSULTORIA-ACOMPANHADA', 'US')).toMatchObject({
      amount: '89.00',
      upgradeCouponId: 'cUsp7zmI',
    });
    expect(priceForCountry('CONSULTORIA-ACOMPANHADA', 'CA')).toMatchObject({
      amount: '119.00',
      upgradeCouponId: 'X3rbqJ7Q',
    });
    expect(priceForCountry('CONSULTORIA-ACOMPANHADA', 'FR')).toMatchObject({
      currency: 'EUR',
      amount: '69.00',
    });
  });
  it('language', () => {
    expect(marketLanguage('PT')).toBe('pt');
    expect(marketLanguage('DE')).toBe('en');
  });
});
describe('price IDs por ambiente', () => {
  const keys = [
    'STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_BR',
    'STRIPE_COUPON_CONSULTORIA_ACOMPANHADA_BR',
    'STRIPE_PRICE_TREINO_ESSENCIAL_US',
    'STRIPE_PRICE_TREINO_ESSENCIAL_BR',
  ];
  const clearEnvs = () => keys.forEach((key) => delete process.env[key]);
  beforeEach(clearEnvs);
  afterEach(clearEnvs);

  it('override troca price e cupom da Consultoria BR', () => {
    process.env.STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_BR =
      'price_test_consultoria_br';
    process.env.STRIPE_COUPON_CONSULTORIA_ACOMPANHADA_BR =
      'coupon_test_consultoria_br';
    expect(priceForCountry('CONSULTORIA-ACOMPANHADA', 'BR')).toMatchObject({
      stripePriceId: 'price_test_consultoria_br',
      upgradeCouponId: 'coupon_test_consultoria_br',
      currency: 'BRL',
      amount: '197.00',
    });
  });

  it('override troca price do Essencial US mantendo amount e moeda', () => {
    process.env.STRIPE_PRICE_TREINO_ESSENCIAL_US = 'price_test_essencial_us';
    expect(priceForCountry('TREINO-ESSENCIAL', 'US')).toMatchObject({
      stripePriceId: 'price_test_essencial_us',
      currency: 'USD',
      amount: '29.90',
    });
  });

  it('mercado sem override mantem IDs live', () => {
    process.env.STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_BR =
      'price_test_consultoria_br';
    expect(priceForCountry('CONSULTORIA-ACOMPANHADA', 'PT')).toMatchObject({
      stripePriceId: 'price_1Um3MQJKSqr8gbEaazfanwBH',
      upgradeCouponId: 'stYMeYb3',
      currency: 'EUR',
      amount: '69.00',
    });
  });

  it('override invalido sem prefixo price_ cai no fallback live', () => {
    process.env.STRIPE_PRICE_TREINO_ESSENCIAL_BR = 'invalido';
    expect(priceForCountry('TREINO-ESSENCIAL', 'BR')).toMatchObject({
      stripePriceId: 'price_1UlzbXJKSqr8gbEaaSDsRPTL',
      currency: 'BRL',
      amount: '47.90',
    });
  });
});
