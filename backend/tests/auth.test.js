const request = require('supertest');
const { createApp } = require('../src/app');
const User = require('../src/models/User');

const app = createApp();

const credentials = { name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'motdepasse123' };

describe('API Authentification', () => {
  it("inscrit un utilisateur, hache le mot de passe et renvoie un JWT", async () => {
    const res = await request(app).post('/api/auth/register').send(credentials).expect(201);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com', role: 'customer' });
    expect(res.body.user).not.toHaveProperty('password');

    const stored = await User.findOne({ email: 'ada@example.com' }).select('+password');
    expect(stored.password).not.toBe(credentials.password);
  });

  it('refuse un e-mail déjà utilisé', async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);
    await request(app).post('/api/auth/register').send(credentials).expect(409);
  });

  it('refuse un mot de passe trop court', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ ...credentials, password: 'court' })
      .expect(400);
  });

  it('connecte un utilisateur avec de bons identifiants', async () => {
    await request(app).post('/api/auth/register').send(credentials);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: credentials.password })
      .expect(200);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`).expect(200);
    expect(me.body.user.email).toBe('ada@example.com');
  });

  it('refuse un mauvais mot de passe sans révéler si le compte existe', async () => {
    await request(app).post('/api/auth/register').send(credentials);
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'mauvais' })
      .expect(401);
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inconnu@example.com', password: 'mauvais' })
      .expect(401);
    expect(wrongPassword.body.error.message).toBe(unknown.body.error.message);
  });

  it('rejette un JWT invalide', async () => {
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer faux.jeton.jwt').expect(401);
    await request(app).get('/api/auth/me').expect(401);
  });
});

describe('Robustesse générale', () => {
  it('expose un health check', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'connected', stripe: true });
  });

  it('renvoie 404 JSON pour une route inconnue', async () => {
    const res = await request(app).get('/api/inexistant').expect(404);
    expect(res.body.error.message).toMatch(/Route introuvable/);
  });

  it('renvoie 400 pour un JSON mal formé', async () => {
    await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
  });
});
