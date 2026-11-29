const request = require('supertest');
const Stripe = require('stripe');
const { createApp } = require('../src/app');
const Cart = require('../src/models/Cart');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const { createProduct, checkoutPayload } = require('./helpers/factories');

const app = createApp();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Envoie un événement signé avec le vrai algorithme de Stripe : on teste
 * ainsi la vérification de signature de bout en bout, sans réseau.
 */
function sendEvent(type, paymentIntent, { secret = process.env.STRIPE_WEBHOOK_SECRET } = {}) {
  const payload = JSON.stringify({
    id: `evt_${Date.now()}`,
    object: 'event',
    type,
    data: { object: { object: 'payment_intent', ...paymentIntent } },
  });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(app)
    .post('/api/webhooks/stripe')
    .set('Content-Type', 'application/json')
    .set('Stripe-Signature', signature)
    .send(payload);
}

async function createPendingOrder({ stock = 10, quantity = 2 } = {}) {
  const product = await createProduct({ stock, price: 5000 });
  const cart = await Cart.create({ items: [{ product: product._id, quantity }] });
  const order = await Order.create({
    ...checkoutPayload,
    cart: cart._id,
    cartToken: cart.token,
    items: [{ product: product._id, name: product.name, unitPrice: 5000, quantity }],
    totalAmount: 5000 * quantity,
    stripePaymentIntentId: 'pi_webhook_1',
  });
  return { product, cart, order };
}

describe('POST /api/webhooks/stripe', () => {
  it('rejette une signature invalide ou absente', async () => {
    await sendEvent('payment_intent.succeeded', { id: 'pi_x' }, { secret: 'whsec_wrong' }).expect(400);
    await request(app)
      .post('/api/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .send('{}')
      .expect(400);
  });

  it('payment_intent.succeeded → commande payée, stock décrémenté, panier vidé', async () => {
    const { product, cart, order } = await createPendingOrder({ stock: 10, quantity: 2 });

    const res = await sendEvent('payment_intent.succeeded', { id: 'pi_webhook_1' }).expect(200);
    expect(res.body).toEqual({ received: true });

    const paid = await Order.findById(order._id);
    expect(paid.status).toBe('paid');
    expect(paid.paidAt).toBeInstanceOf(Date);
    expect((await Product.findById(product._id)).stock).toBe(8);
    expect((await Cart.findById(cart._id)).items).toHaveLength(0);
  });

  it('est idempotent : un événement rejoué ne décrémente pas deux fois', async () => {
    const { product } = await createPendingOrder({ stock: 10, quantity: 3 });

    await sendEvent('payment_intent.succeeded', { id: 'pi_webhook_1' }).expect(200);
    await sendEvent('payment_intent.succeeded', { id: 'pi_webhook_1' }).expect(200);

    expect((await Product.findById(product._id)).stock).toBe(7);
  });

  it('ne fait jamais passer le stock sous zéro', async () => {
    const { product } = await createPendingOrder({ stock: 1, quantity: 3 });
    await sendEvent('payment_intent.succeeded', { id: 'pi_webhook_1' }).expect(200);
    expect((await Product.findById(product._id)).stock).toBe(0);
  });

  it('payment_intent.payment_failed → commande en échec, stock inchangé', async () => {
    const { product, order } = await createPendingOrder();
    await sendEvent('payment_intent.payment_failed', { id: 'pi_webhook_1' }).expect(200);
    expect((await Order.findById(order._id)).status).toBe('failed');
    expect((await Product.findById(product._id)).stock).toBe(10);
  });

  it('payment_intent.canceled → commande annulée', async () => {
    const { order } = await createPendingOrder();
    await sendEvent('payment_intent.canceled', { id: 'pi_webhook_1' }).expect(200);
    expect((await Order.findById(order._id)).status).toBe('canceled');
  });

  it('acquitte les événements non gérés et les PaymentIntent inconnus', async () => {
    await sendEvent('charge.refunded', { id: 'pi_unknown' }).expect(200);
    await sendEvent('payment_intent.succeeded', { id: 'pi_unknown' }).expect(200);
  });
});
