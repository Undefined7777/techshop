import { env } from '../config/env';
import type { Category, OrderStatus } from '../types';

/** Nombre de décimales de l'unité mineure (millimes pour le TND). */
const DECIMALS: Record<string, number> = { tnd: 3, kwd: 3, bhd: 3, jod: 3, omr: 3, jpy: 0 };
export const decimalsOf = (currency: string) => DECIMALS[currency.toLowerCase()] ?? 2;

// L'espace fine insécable (U+202F) d'Intl est quasi invisible avec nos polices :
// on la remplace par une espace insécable classique (U+00A0).
const groupFormatter = (fractionDigits: number) => {
  const nf = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return { format: (value: number) => nf.format(value).replace(/ /g, ' ') };
};

/**
 * Formate un montant exprimé en unité mineure.
 *   TND : 4599000 → « 4 599 DT », 12500 → « 12,500 DT » (usage tunisien)
 *   EUR : 129900  → « 1 299,00 € »
 */
export function formatPrice(minor: number, currency: string = env.currency): string {
  const code = currency.toLowerCase();
  const decimals = decimalsOf(code);
  const value = minor / 10 ** decimals;

  if (code === 'tnd') {
    const digits = Number.isInteger(value) ? 0 : 3;
    return `${groupFormatter(digits).format(value)} DT`;
  }
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: code.toUpperCase() }).format(value);
}

export const CATEGORY_LABELS: Record<Category, string> = {
  laptops: 'Portables',
  desktops: 'Ordinateurs fixes',
  components: 'Composants',
  peripherals: 'Périphériques',
  monitors: 'Écrans',
  storage: 'Stockage',
  networking: 'Réseau',
  accessories: 'Accessoires',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'En attente de paiement',
  paid: 'Payée',
  failed: 'Paiement refusé',
  canceled: 'Annulée',
};

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-TN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}
