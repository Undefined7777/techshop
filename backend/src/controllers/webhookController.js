const env = require('../config/env');
const stripeService = require('../services/stripeService');
const orderService = require('../services/orderService');

/**
 * POST /api/webhooks/stripe
 * Monté AVANT express.json() avec express.raw() : la vérification de la
 * signature exige le corps brut, octet pour octet.
 */
async function handleStripeWebhook(req, res) {
  const event = stripeService.constructWebhookEvent(req.body, req.get('stripe-signature'));
  const paymentIntent = event.data.object;

  switch (event.type) {
    case 'payment_intent.succeeded':
      await orderService.markOrderPaid(paymentIntent.id);
      break;
    case 'payment_intent.payment_failed':
      await orderService.markOrderStatus(paymentIntent.id, 'failed');
      break;
    case 'payment_intent.canceled':
      await orderService.markOrderStatus(paymentIntent.id, 'canceled');
      break;
    default:
      // Les autres événements sont acquittés sans traitement.
      break;
  }

  if (!env.isTest) console.log(`[webhook] ${event.type} (${event.id})`);
  res.json({ received: true });
}

module.exports = { handleStripeWebhook };
