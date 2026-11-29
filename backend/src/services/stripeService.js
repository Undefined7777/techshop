const Stripe = require('stripe');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { isValidChargeAmount } = require('../utils/currency');

/**
 * Façade autour du SDK Stripe : le reste de l'application ne dépend que de
 * ces fonctions, ce qui simplifie le mock dans les tests et isole l'API tierce.
 */
let client = null;

function getStripe() {
  if (!env.stripeSecretKey) {
    throw new AppError(503, "Le paiement n'est pas configuré (STRIPE_SECRET_KEY manquante)");
  }
  if (!client) {
    client = new Stripe(env.stripeSecretKey, { maxNetworkRetries: 2 });
  }
  return client;
}

async function createPaymentIntent({ amount, currency = env.currency, metadata = {}, receiptEmail }) {
  // Entier, au moins le minimum Stripe (≈ 0,50 USD) et, pour le TND,
  // multiple de 10 millimes (exigence Stripe des devises à 3 décimales).
  if (!isValidChargeAmount(amount, currency)) {
    throw AppError.badRequest('Montant de paiement invalide');
  }
  return getStripe().paymentIntents.create({
    amount,
    currency,
    metadata,
    receipt_email: receiptEmail,
    automatic_payment_methods: { enabled: true },
  });
}

async function updatePaymentIntent(id, params) {
  return getStripe().paymentIntents.update(id, params);
}

async function retrievePaymentIntent(id) {
  return getStripe().paymentIntents.retrieve(id);
}

async function cancelPaymentIntent(id) {
  return getStripe().paymentIntents.cancel(id);
}

/**
 * Vérifie la signature d'un événement webhook. `payload` doit être le corps
 * brut (Buffer) : toute ré-sérialisation JSON invaliderait la signature.
 */
function constructWebhookEvent(payload, signature) {
  if (!env.stripeWebhookSecret) {
    throw new AppError(503, 'STRIPE_WEBHOOK_SECRET manquante');
  }
  if (!signature) {
    throw AppError.badRequest('En-tête Stripe-Signature manquant');
  }
  try {
    return getStripe().webhooks.constructEvent(payload, signature, env.stripeWebhookSecret);
  } catch (err) {
    throw AppError.badRequest(`Signature webhook invalide : ${err.message}`);
  }
}

/** Réservé aux tests : réinitialise le client mis en cache. */
function resetClient() {
  client = null;
}

module.exports = {
  getStripe,
  createPaymentIntent,
  updatePaymentIntent,
  retrievePaymentIntent,
  cancelPaymentIntent,
  constructWebhookEvent,
  resetClient,
};
