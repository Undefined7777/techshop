const request = require('supertest');
const { createApp } = require('../src/app');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const stripeService = require('../src/services/stripeService');
const { createProduct, createUser, checkoutPayload } = require('./helpers/factories');

const app = createApp();

async function makeOrder(overrides = {}) {
  const product = await createProduct({ stock: 5 });
  return Order.create({
    ...checkoutPayload,
    cartToken: 'cart-token-1',
    items: [{ product: product._id, name: product.name, unitPrice: 1000, quantity: 1 }],
    totalAmount: 1000,
    stripePaymentIntentId: `pi_${Math.random().toString(36).slice(2)}`,
    ...overrides,
  });
}

describe('API Commandes', () => {
  beforeEach(() => {
    jest.spyOn(stripeService, 'retrievePaymentIntent').mockResolvedValue({ status: 'processing' });
  });

  describe('GET /api/orders/:id', () => {
    it('autorise un invité porteur du jeton de panier ou du PaymentIntent', async () => {
      const order = await makeOrder();
      await request(app).get(`/api/orders/${order.id}`).set('X-Cart-Token', 'cart-token-1').expect(200);
      const res = await request(app)
        .get(`/api/orders/${order.id}?paymentIntent=${order.stripePaymentIntentId}`)
        .expect(200);
      expect(res.body).not.toHaveProperty('cartToken');
    });

    it('masque la commande aux autres visiteurs (404)', async () => {
      const order = await makeOrder();
      await request(app).get(`/api/orders/${order.id}`).expect(404);
      await request(app).get(`/api/orders/${order.id}`).set('X-Cart-Token', 'autre').expect(404);
    });

    it("réserve une commande de compte à son propriétaire", async () => {
      const owner = await createUser();
      const other = await createUser();
      const order = await makeOrder({ user: owner.user._id });

      await request(app).get(`/api/orders/${order.id}`).set('Authorization', `Bearer ${owner.token}`).expect(200);
      await request(app).get(`/api/orders/${order.id}`).set('Authorization', `Bearer ${other.token}`).expect(404);
      // Même avec le jeton de panier, un invité ne peut pas lire une commande de compte.
      await request(app).get(`/api/orders/${order.id}`).set('X-Cart-Token', 'cart-token-1').expect(404);
    });

    it('synchronise le statut avec Stripe si le webhook n’est pas encore arrivé', async () => {
      stripeService.retrievePaymentIntent.mockResolvedValue({ id: 'pi_sync', status: 'succeeded' });
      const order = await makeOrder({ stripePaymentIntentId: 'pi_sync' });

      const res = await request(app).get(`/api/orders/${order.id}?paymentIntent=pi_sync`).expect(200);

      expect(res.body.status).toBe('paid');
      const product = await Product.findById(order.items[0].product);
      expect(product.stock).toBe(4);
    });

    it('conserve l’état connu si Stripe est indisponible', async () => {
      stripeService.retrievePaymentIntent.mockRejectedValue(new Error('timeout'));
      const order = await makeOrder();
      const res = await request(app).get(`/api/orders/${order.id}`).set('X-Cart-Token', 'cart-token-1').expect(200);
      expect(res.body.status).toBe('pending');
    });
  });

  describe('GET /api/orders/mine', () => {
    it('exige une authentification', async () => {
      await request(app).get('/api/orders/mine').expect(401);
    });

    it('liste les commandes de l’utilisateur uniquement', async () => {
      const { user, token } = await createUser();
      await makeOrder({ user: user._id });
      await makeOrder();
      const res = await request(app).get('/api/orders/mine').set('Authorization', `Bearer ${token}`).expect(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe('GET /api/orders', () => {
    it('est réservé aux administrateurs', async () => {
      const customer = await createUser();
      const admin = await createUser({ role: 'admin' });
      await makeOrder();
      await request(app).get('/api/orders').set('Authorization', `Bearer ${customer.token}`).expect(403);
      const res = await request(app).get('/api/orders').set('Authorization', `Bearer ${admin.token}`).expect(200);
      expect(res.body).toHaveLength(1);
    });
  });
});
