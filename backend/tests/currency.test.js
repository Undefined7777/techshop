const currency = require('../src/utils/currency');

describe('règles de devise', () => {
  it('connaît le nombre de décimales', () => {
    expect(currency.decimalsOf('tnd')).toBe(3);
    expect(currency.decimalsOf('TND')).toBe(3);
    expect(currency.decimalsOf('eur')).toBe(2);
  });

  it('impose un pas de 10 millimes pour le TND (exigence Stripe)', () => {
    expect(currency.stepOf('tnd')).toBe(10);
    expect(currency.isValidUnitAmount(4599000, 'tnd')).toBe(true);
    expect(currency.isValidUnitAmount(4599005, 'tnd')).toBe(false);
    expect(currency.isValidUnitAmount(4599005, 'eur')).toBe(true);
  });

  it('rejette les montants non entiers ou négatifs', () => {
    expect(currency.isValidUnitAmount(10.5, 'tnd')).toBe(false);
    expect(currency.isValidUnitAmount(-10, 'tnd')).toBe(false);
  });

  it('applique le minimum de paiement Stripe', () => {
    expect(currency.isValidChargeAmount(1990, 'tnd')).toBe(false);
    expect(currency.isValidChargeAmount(2000, 'tnd')).toBe(true);
    expect(currency.isValidChargeAmount(49, 'eur')).toBe(false);
  });
});
