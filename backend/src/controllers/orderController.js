const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const { CART_TOKEN_HEADER } = require('../services/cartService');
const { syncOrderWithStripe } = require('../services/orderService');

/**
 * Règles d'accès à une commande :
 *  - commande liée à un compte → son propriétaire (ou un admin) ;
 *  - commande invité → porteur du jeton de panier d'origine, ou de
 *    l'identifiant du PaymentIntent (fourni par Stripe dans l'URL de retour).
 * Toute autre requête reçoit un 404 pour ne pas révéler l'existence de la commande.
 */
function canAccess(order, req) {
  if (req.user && req.user.role === 'admin') return true;
  if (order.user) return Boolean(req.user && order.user.equals(req.user._id));

  const cartToken = req.get(CART_TOKEN_HEADER);
  const paymentIntent = req.query.paymentIntent;
  return (
    (cartToken && cartToken === order.cartToken) ||
    (paymentIntent && paymentIntent === order.stripePaymentIntentId)
  );
}

async function getOrder(req, res) {
  let order = await Order.findById(req.validated.params.id);
  if (!order || !canAccess(order, req)) throw AppError.notFound('Commande introuvable');

  order = await syncOrderWithStripe(order);
  res.json(order);
}

async function listMyOrders(req, res) {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json(orders);
}

async function listAllOrders(_req, res) {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(200);
  res.json(orders);
}

module.exports = { getOrder, listMyOrders, listAllOrders };
