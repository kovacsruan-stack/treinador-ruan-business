import {
  marketLanguage,
  priceForCountry,
  resolveMarket,
} from './market-pricing';

describe('world pricing', () => {
  const keys = [
    'APP_ENV',
    'STRIPE_MODE',
    'STRIPE_PRICE_TREINO_ESSENCIAL_USD',
    'STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_USD',
  ];
  beforeEach(() => keys.forEach((k) => delete process.env[k]));
  afterEach(() => keys.forEach((k) => delete process.env[k]));
  it.each(['BR', 'PT', 'DE', 'US', 'CA', 'JP', null])(
    'essential is USD 29.90 for %s',
    (c) => {
      expect(priceForCountry('TREINO-ESSENCIAL', c)).toMatchObject({
        currency: 'USD',
        amount: '29.90',
        billingType: 'one_time',
      });
      expect(priceForCountry('TREINO-ESSENCIAL', c)).not.toHaveProperty(
        'upgradeCouponId',
      );
    },
  );
  it.each(['BR', 'PT', 'DE', 'US', 'CA', 'JP', null])(
    'consultoria is USD 89/month without credit for %s',
    (c) => {
      expect(priceForCountry('CONSULTORIA-ACOMPANHADA', c)).toMatchObject({
        currency: 'USD',
        amount: '89.00',
        billingType: 'recurring_month',
      });
    },
  );
  it('country only resolves language/market label', () => {
    expect(resolveMarket('DE')).toBe('EU');
    expect(marketLanguage('PT')).toBe('pt');
    expect(marketLanguage('DE')).toBe('en');
  });
  it('homologation fails closed without explicit test price', () => {
    process.env.APP_ENV = 'homologation';
    expect(() => priceForCountry('TREINO-ESSENCIAL', 'BR')).toThrow(
      'Homologação exige',
    );
    process.env.STRIPE_MODE = 'test';
    process.env.STRIPE_PRICE_TREINO_ESSENCIAL_USD = 'price_test_essencial';
    expect(priceForCountry('TREINO-ESSENCIAL', 'BR').stripePriceId).toBe(
      'price_test_essencial',
    );
  });
});
