const env = require('../config/env');
const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const stripeService = require('../services/stripeService');
const { convertMinor, isValidChargeAmount } = require('../utils/currency');
const { findCart } = require('../services/cartService');

/**
 * Construit les lignes de commande à partir du panier en relisant les prix
 * en base : le client n'envoie jamais de montant, il ne peut donc pas le
 * falsifier.
 */
async function buildOrderLines(cart) {
  await cart.populate('items.product');

  const problems = [];
  const items = [];

  for (const line of cart.items) {
    const product = line.product;
    if (!product || !product.isActive) {
      problems.push({ productId: String(line.product?._id || line.product), reason: 'unavailable' });
      continue;
    }
    if (product.stock < line.quantity) {
      problems.push({ productId: product.id, reason: 'insufficient_stock', available: product.stock });
      continue;
    }
    items.push({
      product: product._id,
      name: product.name,
      image: product.image,
      unitPrice: product.price,
      quantity: line.quantity,
    });
  }

  if (problems.length > 0) {
    throw AppError.conflict('Certains articles ne sont plus disponibles', problems);
  }

  const totalAmount = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  return { items, totalAmount };
}

/**
 * POST /api/checkout/payment-intent
 * Crée (ou met à jour) une commande "pending" et le PaymentIntent associé.
 * Si l'utilisateur revient sur la page de paiement, on réutilise la commande
 * en attente au lieu d'en créer une nouvelle à chaque fois.
 */
async function createPaymentIntent(req, res) {
  const { email, shippingAddress } = req.validated.body;

  const cart = await findCart(req);
  if (!cart || cart.items.length === 0) {
    throw AppError.badRequest('Le panier est vide');
  }

  const { items, totalAmount } = await buildOrderLines(cart);

  // Montant réellement débité par Stripe (TND → EUR, Stripe n'acceptant pas le TND).
  const chargeAmount = convertMinor(totalAmount, env.currency, env.chargeCurrency, env.chargeExchangeRate);
  if (!isValidChargeAmount(chargeAmount, env.chargeCurrency)) {
    throw AppError.badRequest('Montant de commande trop faible pour un paiement par carte');
  }

  const orderFields = {
    user: req.user ? req.user._id : null,
    cart: cart._id,
    cartToken: cart.token,
    email,
    shippingAddress,
    items,
    totalAmount,
    currency: env.currency,
    chargeAmount,
    chargeCurrency: env.chargeCurrency,
    exchangeRate: env.chargeExchangeRate,
  };

  const responseBody = (order, paymentIntent) => ({
    orderId: order.id,
    clientSecret: paymentIntent.client_secret,
    amount: totalAmount,
    currency: env.currency,
    chargeAmount,
    chargeCurrency: env.chargeCurrency,
    exchangeRate: env.chargeExchangeRate,
  });

  const pendingOrder = await Order.findOne({ cart: cart._id, status: 'pending' }).sort({ createdAt: -1 });

  if (pendingOrder && pendingOrder.stripePaymentIntentId) {
    try {
      const paymentIntent = await stripeService.updatePaymentIntent(pendingOrder.stripePaymentIntentId, {
        amount: chargeAmount,
        receipt_email: email,
      });
      pendingOrder.set(orderFields);
      await pendingOrder.save();
      return res.json(responseBody(pendingOrder, paymentIntent));
    } catch (err) {
      if (err instanceof AppError) throw err;
      // PaymentIntent non modifiable (ex. déjà en cours de traitement) :
      // on abandonne l'ancienne commande et on repart sur une nouvelle.
      pendingOrder.status = 'canceled';
      await pendingOrder.save();
    }
  }

  const order = await Order.create(orderFields);

  let paymentIntent;
  try {
    paymentIntent = await stripeService.createPaymentIntent({
      amount: chargeAmount,
      currency: env.chargeCurrency,
      receiptEmail: email,
      metadata: {
        orderId: order.id,
        cartId: String(cart._id),
        displayTotal: `${totalAmount} ${env.currency}`,
        exchangeRate: String(env.chargeExchangeRate),
      },
    });
  } catch (err) {
    await order.deleteOne();
    throw err;
  }

  order.stripePaymentIntentId = paymentIntent.id;
  await order.save();

  return res.status(201).json(responseBody(order, paymentIntent));
}

module.exports = { createPaymentIntent, buildOrderLines };
