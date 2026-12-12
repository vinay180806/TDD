import request from 'supertest';
import { bearer, buildTestApp, loginAs, registerUser, seedAdmin } from './helpers';

describe('Auth API', () => {
  describe('POST /api/auth/register', () => {
    it('creates a regular user and returns a JWT with the public profile', async () => {
      const { app } = buildTestApp();
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'secret123' });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'user',
      });
    });

    it('normalises the email to lower case', async () => {
      const { app } = buildTestApp();
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada', email: '  ADA@Example.com ', password: 'secret123' });
      expect(res.body.user.email).toBe('ada@example.com');
    });

    it('rejects a duplicate email with 409', async () => {
      const { app } = buildTestApp();
      await registerUser(app, { email: 'dup@example.com' });
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Other', email: 'DUP@example.com', password: 'secret123' });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it.each([
      ['missing name', { email: 'a@b.com', password: 'secret123' }],
      ['invalid email', { name: 'A', email: 'not-an-email', password: 'secret123' }],
      ['short password', { name: 'A', email: 'a@b.com', password: 'short' }],
    ])('rejects %s with 400', async (_label, body) => {
      const { app } = buildTestApp();
      const res = await request(app).post('/api/auth/register').send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('ignores any attempt to self-assign the admin role', async () => {
      const { app } = buildTestApp();
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Mallory', email: 'm@example.com', password: 'secret123', role: 'admin' });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns a token for valid credentials', async () => {
      const { app } = buildTestApp();
      await registerUser(app, { email: 'grace@example.com', password: 'hopper123' });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'grace@example.com', password: 'hopper123' });
      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe('grace@example.com');
    });

    it('rejects a wrong password with 401', async () => {
      const { app } = buildTestApp();
      await registerUser(app, { email: 'grace@example.com', password: 'hopper123' });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'grace@example.com', password: 'wrong-pass' });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('rejects an unknown email with the same 401 message', async () => {
      const { app } = buildTestApp();
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'whatever1' });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('lets a seeded admin log in with the admin role', async () => {
      const { app, db } = buildTestApp();
      await seedAdmin(db, { email: 'root@example.com', password: 'Admin@12345' });
      const { user } = await loginAs(app, 'root@example.com', 'Admin@12345');
      expect(user.role).toBe('admin');
    });

    it('seeding the admin twice is idempotent', async () => {
      const { app, db } = buildTestApp();
      await seedAdmin(db);
      await seedAdmin(db);
      const { user } = await loginAs(app, 'admin@example.com', 'Admin@12345');
      expect(user.role).toBe('admin');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the current user for a valid token', async () => {
      const { app } = buildTestApp();
      const { token } = await registerUser(app, { email: 'me@example.com' });
      const res = await request(app).get('/api/auth/me').set('Authorization', bearer(token));
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('me@example.com');
    });

    it('rejects requests without a token', async () => {
      const { app } = buildTestApp();
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('rejects a tampered token', async () => {
      const { app } = buildTestApp();
      const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
      expect(res.status).toBe(401);
    });
  });
});
