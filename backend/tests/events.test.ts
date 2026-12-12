import request from 'supertest';
import {
  adminToken,
  bearer,
  buildTestApp,
  createEvent,
  daysFromNow,
  eventPayload,
  insertPastEvent,
  registerUser,
  MISSING_ID,
} from './helpers';

async function setup() {
  const { app, db } = buildTestApp();
  const admin = await adminToken(app, db);
  const { token: user } = await registerUser(app);
  return { app, db, admin, user };
}

describe('Events API', () => {
  describe('POST /api/events', () => {
    it('lets an admin create an event and returns it with an id', async () => {
      const { app, admin } = await setup();
      const payload = eventPayload({ code: 'rock-2027', name: 'Rock Night', price: 49.99 });

      const res = await request(app).post('/api/events').set('Authorization', bearer(admin)).send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        code: 'ROCK-2027',
        name: 'Rock Night',
        description: 'A great night out',
        venue: 'Main Arena',
        category: 'concert',
        startsAt: payload.startsAt,
        price: 49.99,
        seatsAvailable: 100,
      });
    });

    it('forbids regular users with 403', async () => {
      const { app, user } = await setup();
      const res = await request(app).post('/api/events').set('Authorization', bearer(user)).send(eventPayload());
      expect(res.status).toBe(403);
    });

    it('requires authentication', async () => {
      const { app } = await setup();
      const res = await request(app).post('/api/events').send(eventPayload());
      expect(res.status).toBe(401);
    });

    it('rejects a duplicate event code (case-insensitive) with a clear 409', async () => {
      const { app, admin } = await setup();
      await createEvent(app, admin, { code: 'DUP-1' });
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', bearer(admin))
        .send(eventPayload({ code: 'dup-1' }));
      expect(res.status).toBe(409);
      expect(res.body.error).toBe("An event with code 'DUP-1' already exists");
    });

    it.each([
      ['missing name', { name: undefined }],
      ['blank venue', { venue: '  ' }],
      ['unknown category', { category: 'circus' }],
      ['negative price', { price: -1 }],
      ['fractional seats', { seatsAvailable: 1.5 }],
      ['negative seats', { seatsAvailable: -3 }],
      ['invalid date', { startsAt: 'tomorrow-ish' }],
      ['date in the past', { startsAt: daysFromNow(-2) }],
    ])('rejects %s with 400', async (_label, overrides) => {
      const { app, admin } = await setup();
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', bearer(admin))
        .send(eventPayload(overrides));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events, soonest first', async () => {
      const { app, db, admin, user } = await setup();
      const later = await createEvent(app, admin, { startsAt: daysFromNow(20) });
      const sooner = await createEvent(app, admin, { startsAt: daysFromNow(2) });
      await insertPastEvent(db);

      const res = await request(app).get('/api/events').set('Authorization', bearer(user));

      expect(res.status).toBe(200);
      expect(res.body.map((e: { id: string }) => e.id)).toEqual([sooner.id, later.id]);
    });

    it('requires authentication', async () => {
      const { app } = await setup();
      expect((await request(app).get('/api/events')).status).toBe(401);
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns a single event', async () => {
      const { app, admin, user } = await setup();
      const created = await createEvent(app, admin);
      const res = await request(app).get(`/api/events/${created.id}`).set('Authorization', bearer(user));
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(created.id);
    });

    it('returns 404 for an unknown event', async () => {
      const { app, user } = await setup();
      const res = await request(app).get(`/api/events/${MISSING_ID}`).set('Authorization', bearer(user));
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('lets an admin update selected fields', async () => {
      const { app, admin } = await setup();
      const created = await createEvent(app, admin, { name: 'Old name', price: 10 });

      const res = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', bearer(admin))
        .send({ name: 'New name', price: 15.5 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: created.id, name: 'New name', price: 15.5, code: created.code });
    });

    it('allows keeping the event’s own code', async () => {
      const { app, admin } = await setup();
      const created = await createEvent(app, admin, { code: 'KEEP-1' });
      const res = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', bearer(admin))
        .send({ code: 'keep-1', venue: 'Other Hall' });
      expect(res.status).toBe(200);
      expect(res.body.code).toBe('KEEP-1');
    });

    it('rejects changing the code to one used by another event', async () => {
      const { app, admin } = await setup();
      await createEvent(app, admin, { code: 'TAKEN' });
      const other = await createEvent(app, admin, { code: 'MINE' });
      const res = await request(app)
        .put(`/api/events/${other.id}`)
        .set('Authorization', bearer(admin))
        .send({ code: 'taken' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe("An event with code 'TAKEN' already exists");
    });

    it('rejects an empty update with 400', async () => {
      const { app, admin } = await setup();
      const created = await createEvent(app, admin);
      const res = await request(app).put(`/api/events/${created.id}`).set('Authorization', bearer(admin)).send({});
      expect(res.status).toBe(400);
    });

    it('returns 404 for an unknown event', async () => {
      const { app, admin } = await setup();
      const res = await request(app)
        .put(`/api/events/${MISSING_ID}`)
        .set('Authorization', bearer(admin))
        .send({ name: 'x' });
      expect(res.status).toBe(404);
    });

    it('forbids regular users', async () => {
      const { app, admin, user } = await setup();
      const created = await createEvent(app, admin);
      const res = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', bearer(user))
        .send({ name: 'hijack' });
      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('lets an admin delete an event', async () => {
      const { app, admin } = await setup();
      const created = await createEvent(app, admin);
      const del = await request(app).delete(`/api/events/${created.id}`).set('Authorization', bearer(admin));
      expect(del.status).toBe(204);
      const get = await request(app).get(`/api/events/${created.id}`).set('Authorization', bearer(admin));
      expect(get.status).toBe(404);
    });

    it('returns 404 when the event does not exist', async () => {
      const { app, admin } = await setup();
      const res = await request(app).delete(`/api/events/${MISSING_ID}`).set('Authorization', bearer(admin));
      expect(res.status).toBe(404);
    });

    it('forbids regular users', async () => {
      const { app, admin, user } = await setup();
      const created = await createEvent(app, admin);
      const res = await request(app).delete(`/api/events/${created.id}`).set('Authorization', bearer(user));
      expect(res.status).toBe(403);
    });
  });
});
