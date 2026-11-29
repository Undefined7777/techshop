const request = require('supertest');
const { createApp } = require('../src/app');
const { createProduct, createUser } = require('./helpers/factories');

const app = createApp();

describe('API Produits', () => {
  describe('GET /api/products', () => {
    it('liste uniquement les produits actifs avec pagination', async () => {
      await createProduct({ name: 'Clavier' });
      await createProduct({ name: 'Souris' });
      await createProduct({ name: 'Archivé', isActive: false });

      const res = await request(app).get('/api/products').expect(200);

      expect(res.body.total).toBe(2);
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0]).toHaveProperty('id');
      expect(res.body.items[0]).not.toHaveProperty('_id');
      expect(res.body).toMatchObject({ page: 1, pages: 1 });
    });

    it('filtre par catégorie, prix et recherche', async () => {
      await createProduct({ name: 'Écran 4K', category: 'monitors', price: 40000 });
      await createProduct({ name: 'Écran HD', category: 'monitors', price: 10000 });
      await createProduct({ name: 'SSD rapide', category: 'storage', price: 15000 });

      const byCategory = await request(app).get('/api/products?category=monitors').expect(200);
      expect(byCategory.body.total).toBe(2);

      const byPrice = await request(app).get('/api/products?minPrice=12000').expect(200);
      expect(byPrice.body.items.map((p) => p.name).sort()).toEqual(['SSD rapide', 'Écran 4K']);

      const bySearch = await request(app).get('/api/products?search=4k').expect(200);
      expect(bySearch.body.items).toHaveLength(1);
      expect(bySearch.body.items[0].name).toBe('Écran 4K');
    });

    it('trie par prix croissant', async () => {
      await createProduct({ price: 300 });
      await createProduct({ price: 100 });
      await createProduct({ price: 200 });

      const res = await request(app).get('/api/products?sort=price_asc').expect(200);
      expect(res.body.items.map((p) => p.price)).toEqual([100, 200, 300]);
    });

    it('rejette une catégorie inconnue', async () => {
      const res = await request(app).get('/api/products?category=fridges').expect(400);
      expect(res.body.error.details).toHaveProperty('category');
    });

    it("n'interprète pas la recherche comme une expression régulière", async () => {
      await createProduct({ name: 'Câble' });
      await request(app).get('/api/products?search=(.*').expect(200);
    });
  });

  describe('GET /api/products/:id', () => {
    it('renvoie un produit', async () => {
      const product = await createProduct({ name: 'Dock USB-C' });
      const res = await request(app).get(`/api/products/${product.id}`).expect(200);
      expect(res.body.name).toBe('Dock USB-C');
    });

    it('renvoie 404 pour un produit inexistant et 400 pour un id invalide', async () => {
      await request(app).get('/api/products/64b7f0f0f0f0f0f0f0f0f0f0').expect(404);
      await request(app).get('/api/products/not-an-id').expect(400);
    });
  });

  describe('GET /api/products/categories', () => {
    it('compte les produits par catégorie', async () => {
      await createProduct({ category: 'laptops' });
      await createProduct({ category: 'laptops' });
      const res = await request(app).get('/api/products/categories').expect(200);
      expect(res.body.find((c) => c.slug === 'laptops').count).toBe(2);
      expect(res.body.find((c) => c.slug === 'monitors').count).toBe(0);
    });
  });

  describe('Administration du catalogue', () => {
    const payload = {
      name: 'Nouveau produit',
      description: 'Description',
      price: 9900,
      category: 'accessories',
      stock: 3,
    };

    it('refuse la création sans authentification ou sans rôle admin', async () => {
      await request(app).post('/api/products').send(payload).expect(401);
      const { token } = await createUser();
      await request(app).post('/api/products').set('Authorization', `Bearer ${token}`).send(payload).expect(403);
    });

    it('permet à un admin de créer, modifier et archiver un produit', async () => {
      const { token } = await createUser({ role: 'admin' });
      const auth = { Authorization: `Bearer ${token}` };

      const created = await request(app).post('/api/products').set(auth).send(payload).expect(201);
      const id = created.body.id;

      const updated = await request(app).patch(`/api/products/${id}`).set(auth).send({ stock: 7 }).expect(200);
      expect(updated.body.stock).toBe(7);

      await request(app).delete(`/api/products/${id}`).set(auth).expect(204);
      await request(app).get(`/api/products/${id}`).expect(404);
    });

    it('valide le prix en millimes entiers, par pas de 10 (TND)', async () => {
      const { token } = await createUser({ role: 'admin' });
      const auth = { Authorization: `Bearer ${token}` };
      await request(app).post('/api/products').set(auth).send({ ...payload, price: 99.9 }).expect(400);
      await request(app).post('/api/products').set(auth).send({ ...payload, price: 99905 }).expect(400);
      await request(app).post('/api/products').set(auth).send({ ...payload, price: 99900 }).expect(201);
    });
  });
});
