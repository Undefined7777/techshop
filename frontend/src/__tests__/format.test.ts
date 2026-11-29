import { decimalsOf, formatPrice } from '../utils/format';

// Intl insère des espaces insécables (U+00A0 / U+202F) : on les normalise.
const plain = (s: string) => s.replace(/[  ]/g, ' ');

describe('formatPrice', () => {
  it('utilise le TND par défaut, en millimes', () => {
    expect(plain(formatPrice(4599000))).toBe('4 599 DT');
  });

  it('affiche les millimes seulement quand le montant n’est pas rond', () => {
    expect(plain(formatPrice(12500, 'tnd'))).toBe('12,500 DT');
    expect(plain(formatPrice(259980, 'tnd'))).toBe('259,980 DT');
  });

  it('reste compatible avec les devises à 2 décimales', () => {
    expect(plain(formatPrice(129900, 'eur'))).toBe('1 299,00 €');
  });

  it('connaît les décimales des devises', () => {
    expect(decimalsOf('TND')).toBe(3);
    expect(decimalsOf('eur')).toBe(2);
  });
});
