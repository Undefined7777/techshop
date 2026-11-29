/**
 * Règles de montant par devise. Les montants circulent toujours en unité
 * mineure (entier) : centimes pour l'EUR, millimes pour le TND (1 DT = 1000).
 *
 * Stripe impose pour les devises à 3 décimales (TND, KWD, BHD, JOD, OMR) que
 * le dernier chiffre soit 0 : on travaille donc par pas de 10 millimes.
 */
const DECIMALS = { tnd: 3, kwd: 3, bhd: 3, jod: 3, omr: 3, jpy: 0, krw: 0 };

// Minimum accepté par Stripe (≈ 0,50 USD), exprimé en unité mineure.
const MIN_AMOUNT = { tnd: 2000, eur: 50, usd: 50, gbp: 30 };

const decimalsOf = (currency) => DECIMALS[currency.toLowerCase()] ?? 2;

/** Pas minimal autorisé : 10 pour les devises à 3 décimales, 1 sinon. */
const stepOf = (currency) => (decimalsOf(currency) === 3 ? 10 : 1);

const minAmountOf = (currency) => MIN_AMOUNT[currency.toLowerCase()] ?? 50;

/** Un prix unitaire est valide s'il est entier, positif et respecte le pas. */
const isValidUnitAmount = (amount, currency) =>
  Number.isInteger(amount) && amount >= 0 && amount % stepOf(currency) === 0;

/** Un montant de paiement doit en plus atteindre le minimum Stripe. */
const isValidChargeAmount = (amount, currency) =>
  isValidUnitAmount(amount, currency) && amount >= minAmountOf(currency);

/**
 * Convertit un montant en unité mineure d'une devise vers une autre.
 * `rate` = nombre d'unités (majeures) de `from` pour 1 unité de `to`.
 *   convertMinor(1728000, 'tnd', 'eur', 3.4) → 50824 (1 728 DT ≈ 508,24 €)
 * Le résultat est arrondi au pas autorisé de la devise cible.
 */
function convertMinor(amount, from, to, rate) {
  if (from.toLowerCase() === to.toLowerCase()) return amount;
  const major = amount / 10 ** decimalsOf(from) / rate;
  const step = stepOf(to);
  return Math.round((major * 10 ** decimalsOf(to)) / step) * step;
}

module.exports = { decimalsOf, stepOf, minAmountOf, isValidUnitAmount, isValidChargeAmount, convertMinor };
