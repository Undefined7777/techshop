const request = require('supertest');
const { createApp } = require('../src/app');
const Cart = require('../src/models/Cart');
const { createProduct, createUser } = require('./helpers/factories');

const app = createApp();

// Volontairement non async : renvoie la requête supertest pour pouvoir chaîner .expect().
function addToCart(productId, quantity = 1, token) {
  const req = request(app).post('/api/cart/items').send({ productId, quantity });
  if (token) req.set('X-Cart-Token', token);
  return req;
}

describe('API Panier', () => {
  it('renvoie un panier vide sans en créer', async () => {
    const res = await request(app).get('/api/cart').expect(200);
    expect(res.body).toEqual({ token: null, items: [], totalQuantity: 0, subtotal: 0 });
    expect(await Cart.countDocuments()).toBe(0);
  });

  it('crée un panier invité et renvoie son jeton', async () => {
    const product = await createProduct({ price: 2500 });
    const res = await addToCart(product.id, 2).expect(201);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.headers['x-cart-token']).toBe(res.body.token);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ quantity: 2, lineTotal: 5000 });
    expect(res.body).toMatchObject({ totalQuantity: 2, subtotal: 5000 });
  });

  it('cumule les quantités pour un même produit', async () => {
    const product = await createProduct();
    const { body } = await addToCart(product.id, 1);
    const res = await addToCart(product.id, 3, body.token).expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(4);
  });

  it('refuse une quantité supérieure au stock', async () => {
    const product = await createProduct({ stock: 2 });
    const res = await addToCart(product.id, 3).expect(409);
    expect(res.body.error.message).toMatch(/Stock insuffisant/);
  });

  it('refuse un produit en rupture ou inexistant', async () => {
    const product = await createProduct({ stock: 0 });
    await addToCart(product.id, 1).expect(409);
    await addToCart('64b7f0f0f0f0f0f0f0f0f0f0', 1).expect(404);
  });

  it('valide les données d’entrée', async () => {
    await request(app).post('/api/cart/items').send({ productId: 'abc' }).expect(400);
    const product = await createProduct();
    await addToCart(product.id, 0).expect(400);
  });

  it('modifie la quantité et supprime avec quantity = 0', async () => {
    const a = await createProduct();
    const b = await createProduct();
    const { body } = await addToCart(a.id, 1);
    await addToCart(b.id, 1, body.token);

    const updated = await request(app)
      .patch(`/api/cart/items/${a.id}`)
      .set('X-Cart-Token', body.token)
      .send({ quantity: 5 })
      .expect(200);
    expect(updated.body.items.find((i) => i.product.id === a.id).quantity).toBe(5);

    const removed = await request(app)
      .patch(`/api/cart/items/${a.id}`)
      .set('X-Cart-Token', body.token)
      .send({ quantity: 0 })
      .expect(200);
    expect(removed.body.items.map((i) => i.product.id)).toEqual([b.id]);
  });

  it('supprime un article et vide le panier', async () => {
    const a = await createProduct();
    const b = await createProduct();
    const { body } = await addToCart(a.id, 1);
    await addToCart(b.id, 2, body.token);

    const res = await request(app).delete(`/api/cart/items/${a.id}`).set('X-Cart-Token', body.token).expect(200);
    expect(res.body.items).toHaveLength(1);

    await request(app).delete(`/api/cart/items/${a.id}`).set('X-Cart-Token', body.token).expect(404);

    const cleared = await request(app).delete('/api/cart').set('X-Cart-Token', body.token).expect(200);
    expect(cleared.body.items).toEqual([]);
  });

  it('masque les produits désactivés depuis leur ajout', async () => {
    const product = await createProduct();
    const { body } = await addToCart(product.id, 1);
    product.isActive = false;
    await product.save();

    const res = await request(app).get('/api/cart').set('X-Cart-Token', body.token).expect(200);
    expect(res.body.items).toEqual([]);
  });

  it('isole les paniers de chaque visiteur', async () => {
    const product = await createProduct();
    await addToCart(product.id, 1);
    const res = await request(app).get('/api/cart').set('X-Cart-Token', 'jeton-inconnu').expect(200);
    expect(res.body.items).toEqual([]);
  });

  it('fusionne le panier invité dans le panier utilisateur à la connexion', async () => {
    const product = await createProduct();
    const { user } = await createUser({ email: 'merge@example.com' });

    const guest = await addToCart(product.id, 2);
    const login = await request(app)
      .post('/api/auth/login')
      .set('X-Cart-Token', guest.body.token)
      .send({ email: 'merge@example.com', password: 'password123' })
      .expect(200);

    const res = await request(app).get('/api/cart').set('Authorization', `Bearer ${login.body.token}`).expect(200);
    expect(res.body.items[0].quantity).toBe(2);
    const cart = await Cart.findOne({ user: user._id });
    expect(cart).not.toBeNull();
  });
});
