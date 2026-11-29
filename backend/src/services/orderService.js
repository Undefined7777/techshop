const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const stripeService = require('./stripeService');

/**
 * Passe une commande en "paid" de manière idempotente : Stripe peut livrer
 * plusieurs fois le même événement, et la page de confirmation peut aussi
 * déclencher une synchronisation. Seule la première transition décrémente
 * le stock et vide le panier.
 */
async function markOrderPaid(paymentIntentId) {
  const order = await Order.findOneAndUpdate(
    { stripePaymentIntentId: paymentIntentId, status: { $in: ['pending', 'failed'] } },
    { $set: { status: 'paid', paidAt: new Date() } },
    { new: true },
  );

  if (!order) {
    // Déjà traitée (ou inconnue) : rien à faire.
    return Order.findOne({ stripePaymentIntentId: paymentIntentId });
  }

  await decrementStock(order);

  if (order.cart) {
    await Cart.updateOne({ _id: order.cart }, { $set: { items: [] } });
  }

  return order;
}

async function decrementStock(order) {
  // Le drapeau stockDecremented garantit qu'on ne décrémente qu'une fois.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDecremented: false },
    { $set: { stockDecremented: true } },
    { new: true },
  );
  if (!claimed) return;

  await Product.bulkWrite(
    order.items.map((item) => ({
      updateOne: {
        filter: { _id: item.product },
        // Pipeline d'agrégation : le stock ne descend jamais sous 0.
        update: [{ $set: { stock: { $max: [0, { $subtract: ['$stock', item.quantity] }] } } }],
      },
    })),
  );
  order.stockDecremented = true;
}

async function markOrderStatus(paymentIntentId, status) {
  return Order.findOneAndUpdate(
    { stripePaymentIntentId: paymentIntentId, status: 'pending' },
    { $set: { status } },
    { new: true },
  );
}

/**
 * Filet de sécurité si le webhook n'est pas encore arrivé (ou n'est pas
 * configuré en local) : on interroge Stripe pour connaître l'état réel.
 */
async function syncOrderWithStripe(order) {
  if (order.status !== 'pending' || !order.stripePaymentIntentId) return order;

  let paymentIntent;
  try {
    paymentIntent = await stripeService.retrievePaymentIntent(order.stripePaymentIntentId);
  } catch {
    return order; // Stripe indisponible : on renvoie l'état connu.
  }

  if (paymentIntent.status === 'succeeded') {
    return (await markOrderPaid(paymentIntent.id)) || order;
  }
  if (paymentIntent.status === 'canceled') {
    return (await markOrderStatus(paymentIntent.id, 'canceled')) || order;
  }
  return order;
}

module.exports = { markOrderPaid, markOrderStatus, syncOrderWithStripe };
