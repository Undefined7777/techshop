const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const env = require('./config/env');
const { handleStripeWebhook } = require('./controllers/webhookController');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const asyncHandler = require('./utils/asyncHandler');
const { CART_TOKEN_HEADER } = require('./services/cartService');

const authRoutes = require('./routes/authRoutes');
const cartRoutes = require('./routes/cartRoutes');
const checkoutRoutes = require('./routes/checkoutRoutes');
const orderRoutes = require('./routes/orderRoutes');
const productRoutes = require('./routes/productRoutes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1); // Render / Railway sont derrière un proxy
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requêtes sans origine (curl, Stripe, health checks) acceptées.
        if (!origin || env.clientUrls.includes(origin.replace(/\/$/, ''))) return callback(null, true);
        return callback(null, false);
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Cart-Token'],
      exposedHeaders: ['X-Cart-Token'],
    }),
  );
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  // ⚠ Le webhook Stripe doit recevoir le corps brut : à déclarer avant express.json().
  app.post(
    '/api/webhooks/stripe',
    express.raw({ type: 'application/json' }),
    asyncHandler(handleStripeWebhook),
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      stripe: Boolean(env.stripeSecretKey),
      uptime: Math.round(process.uptime()),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/checkout', checkoutRoutes);
  app.use('/api/orders', orderRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp, CART_TOKEN_HEADER };
