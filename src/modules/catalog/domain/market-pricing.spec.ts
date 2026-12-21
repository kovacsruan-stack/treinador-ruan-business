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
