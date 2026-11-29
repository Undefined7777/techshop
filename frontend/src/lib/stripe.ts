import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { env } from '../config/env';

let stripePromise: Promise<Stripe | null> | null = null;

/** Charge Stripe.js une seule fois, à la première ouverture du paiement. */
export function getStripe(): Promise<Stripe | null> | null {
  if (!env.stripePublishableKey) return null;
  if (!stripePromise) stripePromise = loadStripe(env.stripePublishableKey);
  return stripePromise;
}
