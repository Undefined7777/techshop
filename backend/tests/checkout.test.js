const request = require('supertest');
const { createApp } = require('../src/app');
const Order = require('../src/models/Order');
const stripeService = require('../src/services/stripeService');
const { createProduct, createUser, checkoutPayload } = require('./helpers/factories');

const app = createApp();

async function guestCartWith(product, quantity = 1) {
  const res = await request(app).post('/api/cart/items').send({ productId: product.id, quantity });
  return res.body.token;
}

describe('POST /api/checkout/payment-intent', () => {
  let createSpy;

  beforeEach(() => {
    createSpy = jest.spyOn(stripeService, 'createPaymentIntent').mockResolvedValue({
      id: 'pi_test_123',
      client_secret: 'pi_test_123_secret_abc',
    });
  });

  it('crée une commande en attente et un PaymentIntent au montant calculé côté serveur', async () => {
    const product = await createProduct({ price: 129990, name: 'Clavier' });
    const token = await guestCartWith(product, 2);

    const res = await request(app)
      .post('/api/checkout/payment-intent')
      .set('X-Cart-Token', token)
      // Un montant envoyé par le client doit être ignoré.
      .send({ ...checkoutPayload, amount: 1 })
      .expect(201);

    expect(res.body).toMatchObject({ clientSecret: 'pi_test_123_secret_abc', amount: 259980, currency: 'tnd' });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 259980,
        currency: 'tnd',
        receiptEmail: 'client@example.com',
        metadata: expect.objectContaining({ orderId: res.body.orderId }),
      }),
    );

    const order = await Order.findById(res.body.orderId);
    expect(order.status).toBe('pending');
    expect(order.stripePaymentIntentId).toBe('pi_test_123');
    expect(order.items[0]).toMatchObject({ name: 'Clavier', unitPrice: 129990, quantity: 2 });
    expect(order.shippingAddress.country).toBe('TN');
  });

  it('lie la commande à l’utilisateur connecté', async () => {
    const product = await createProduct();
    const { user, token } = await createUser();
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product.id, quantity: 1 });

    const res = await request(app)
      .post('/api/checkout/payment-intent')
      .set('Authorization', `Bearer ${token}`)
      .send(checkoutPayload)
      .expect(201);

    const order = await Order.findById(res.body.orderId);
    expect(order.user.equals(user._id)).toBe(true);
  });

  it('réutilise la commande en attente au lieu d’en créer une nouvelle', async () => {
    const updateSpy = jest
      .spyOn(stripeService, 'updatePaymentIntent')
      .mockResolvedValue({ id: 'pi_test_123', client_secret: 'pi_test_123_secret_abc' });
    const product = await createProduct({ price: 1000 });
    const token = await guestCartWith(product, 1);

    const first = await request(app).post('/api/checkout/payment-intent').set('X-Cart-Token', token).send(checkoutPayload);
    await request(app).patch(`/api/cart/items/${product.id}`).set('X-Cart-Token', token).send({ quantity: 3 });
    const second = await request(app)
      .post('/api/checkout/payment-intent')
      .set('X-Cart-Token', token)
      .send(checkoutPayload)
      .expect(200);

    expect(second.body.orderId).toBe(first.body.orderId);
    expect(second.body.amount).toBe(3000);
    expect(updateSpy).toHaveBeenCalledWith('pi_test_123', expect.objectContaining({ amount: 3000 }));
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('refuse un panier vide ou absent', async () => {
    await request(app).post('/api/checkout/payment-intent').send(checkoutPayload).expect(400);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('refuse si le stock a baissé depuis l’ajout au panier', async () => {
    const product = await createProduct({ stock: 5 });
    const token = await guestCartWith(product, 4);
    product.stock = 2;
    await product.save();

    const res = await request(app)
      .post('/api/checkout/payment-intent')
      .set('X-Cart-Token', token)
      .send(checkoutPayload)
      .expect(409);

    expect(res.body.error.details[0]).toMatchObject({ reason: 'insufficient_stock', available: 2 });
    expect(await Order.countDocuments()).toBe(0);
  });

  it('valide l’adresse et l’e-mail', async () => {
    const res = await request(app)
      .post('/api/checkout/payment-intent')
      .send({ email: 'pas-un-email', shippingAddress: {} })
      .expect(400);
    expect(res.body.error.details).toHaveProperty('email');
  });

  it('supprime la commande si Stripe échoue', async () => {
    createSpy.mockRejectedValueOnce(new Error('Stripe down'));
    const product = await createProduct();
    const token = await guestCartWith(product, 1);

    await request(app).post('/api/checkout/payment-intent').set('X-Cart-Token', token).send(checkoutPayload).expect(500);
    expect(await Order.countDocuments()).toBe(0);
  });
});
