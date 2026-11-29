require('dotenv').config();

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/techshop',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim().replace(/\/$/, ''))
    .filter(Boolean),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  // Devise d'affichage et de stockage des prix.
  currency: (process.env.CURRENCY || 'tnd').toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cartTtlDays: toInt(process.env.CART_TTL_DAYS, 7),
};

/*
 * Devise de débit Stripe. Stripe n'accepte pas le TND : les prix restent
 * affichés et stockés en dinars, mais le paiement est converti en euros à un
 * taux fixe. CHARGE_EXCHANGE_RATE = combien d'unités de la devise d'affichage
 * valent 1 unité de la devise de débit (1 EUR = 3,40 TND → 3.40).
 */
env.chargeCurrency = (process.env.CHARGE_CURRENCY || (env.currency === 'tnd' ? 'eur' : env.currency)).toLowerCase();
env.chargeExchangeRate =
  env.chargeCurrency === env.currency ? 1 : Number.parseFloat(process.env.CHARGE_EXCHANGE_RATE || '3.40');

if (!(env.chargeExchangeRate > 0)) {
  throw new Error('CHARGE_EXCHANGE_RATE doit être un nombre positif');
}

env.isProduction = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';

if (env.isProduction) {
  const missing = ['MONGODB_URI', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'JWT_SECRET'].filter(
    (key) => !process.env[key],
  );
  if (missing.length > 0) {
    throw new Error(`Variables d'environnement manquantes : ${missing.join(', ')}`);
  }
}

module.exports = env;
