import request from 'supertest';
import type { Express } from 'express';
import {
  adminToken,
  bearer,
  buildTestApp,
  controllableClock,
  createEvent,
  daysFromNow,
  insertPastEvent,
  registerUser,
  MISSING_ID,
} from './helpers';

async function setup(options: { clock?: () => Date } = {}) {
  const { app, db } = buildTestApp(options);
  const admin = await adminToken(app, db);
  const alice = await registerUser(app, { name: 'Alice' });
  const bob = await registerUser(app, { name: 'Bob' });
  return { app, db, admin, alice: alice.token, aliceId: alice.user.id, bob: bob.token };
}

const book = (app: Express, token: string, eventId: string, body: unknown) =>
  request(app).post(`/api/events/${eventId}/book`).set('Authorization', bearer(token)).send(body as object);

const seatsOf = async (app: Express, token: string, eventId: string) =>
  (await request(app).get(`/api/events/${eventId}`).set('Authorization', bearer(token))).body.seatsAvailable;

const cancel = (app: Express, token: string, bookingId: string) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', bearer(token));

describe('Bookings API', () => {
  describe('POST /api/events/:id/book', () => {
    it('books tickets, records the booking and decreases seats available', async () => {
      const { app, admin, alice, aliceId } = await setup();
      const event = await createEvent(app, admin, { price: 19.99, seatsAvailable: 10 });

      const res = await book(app, alice, event.id, { tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        userId: aliceId,
        eventId: event.id,
        tickets: 3,
        unitPrice: 19.99,
        totalPrice: 59.97,
        status: 'confirmed',
        cancelledAt: null,
        event: { id: event.id, name: expect.any(String), startsAt: event.startsAt },
      });
      expect(Date.parse(res.body.bookedAt)).not.toBeNaN();
      expect(await seatsOf(app, alice, event.id)).toBe(7);
    });

    it('allows booking exactly the remaining seats', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 2 });
      expect((await book(app, alice, event.id, { tickets: 2 })).status).toBe(201);
      expect(await seatsOf(app, alice, event.id)).toBe(0);
    });

    it.each([
      ['zero tickets', { tickets: 0 }],
      ['negative tickets', { tickets: -2 }],
      ['fractional tickets', { tickets: 1.5 }],
      ['a string', { tickets: '2' }],
      ['a missing ticket count', {}],
    ])('rejects %s with 400 and leaves seats unchanged', async (_label, body) => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 5 });
      const res = await book(app, alice, event.id, body);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/tickets/);
      expect(await seatsOf(app, alice, event.id)).toBe(5);
    });

    it('rejects more tickets than seats available and leaves seats unchanged', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 4 });
      const res = await book(app, alice, event.id, { tickets: 5 });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Only 4 seats available');
      expect(await seatsOf(app, alice, event.id)).toBe(4);
    });

    it('rejects booking a sold-out event', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 0 });
      const res = await book(app, alice, event.id, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('This event is sold out');
    });

    it('rejects booking an event that has already started', async () => {
      const { app, db, alice } = await setup();
      const pastId = await insertPastEvent(db, { seats: 10 });
      const res = await book(app, alice, pastId, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('This event has already started');
      expect(await seatsOf(app, alice, pastId)).toBe(10);
    });

    it('returns 404 for an unknown event', async () => {
      const { app, alice } = await setup();
      expect((await book(app, alice, MISSING_ID, { tickets: 1 })).status).toBe(404);
    });

    it('never oversells under concurrent requests', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 5 });

      const results = await Promise.all(
        Array.from({ length: 12 }, () => book(app, alice, event.id, { tickets: 1 })),
      );

      expect(results.filter((r) => r.status === 201)).toHaveLength(5);
      expect(results.filter((r) => r.status === 409)).toHaveLength(7);
      expect(await seatsOf(app, alice, event.id)).toBe(0);
    });

    it('requires authentication', async () => {
      const { app, admin } = await setup();
      const event = await createEvent(app, admin);
      expect((await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 })).status).toBe(401);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('lets an admin add seats', async () => {
      const { app, admin } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 10 });
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', bearer(admin))
        .send({ seats: 50 });
      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(60);
    });

    it.each([[{ seats: 0 }], [{ seats: -5 }], [{ seats: 2.5 }], [{}]])('rejects invalid body %j with 400', async (body) => {
      const { app, admin } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 10 });
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', bearer(admin))
        .send(body);
      expect(res.status).toBe(400);
      expect(await seatsOf(app, admin, event.id)).toBe(10);
    });

    it('forbids regular users', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin);
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', bearer(alice))
        .send({ seats: 5 });
      expect(res.status).toBe(403);
    });

    it('returns 404 for an unknown event', async () => {
      const { app, admin } = await setup();
      const res = await request(app)
        .post(`/api/events/${MISSING_ID}/add-seats`)
        .set('Authorization', bearer(admin))
        .send({ seats: 5 });
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('lists only the caller’s bookings, newest first, with event details', async () => {
      const { app, admin, alice, bob } = await setup();
      const first = await createEvent(app, admin, { name: 'First' });
      const second = await createEvent(app, admin, { name: 'Second' });
      const a1 = (await book(app, alice, first.id, { tickets: 1 })).body;
      await book(app, bob, first.id, { tickets: 2 });
      const a2 = (await book(app, alice, second.id, { tickets: 2 })).body;

      const res = await request(app).get('/api/bookings/me').set('Authorization', bearer(alice));

      expect(res.status).toBe(200);
      expect(res.body.map((b: { id: string }) => b.id)).toEqual([a2.id, a1.id]);
      expect(res.body[0].event.name).toBe('Second');
    });

    it('keeps the price paid even if the event price changes later', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { price: 10 });
      await book(app, alice, event.id, { tickets: 2 });
      await request(app).put(`/api/events/${event.id}`).set('Authorization', bearer(admin)).send({ price: 99 });

      const res = await request(app).get('/api/bookings/me').set('Authorization', bearer(alice));
      expect(res.body[0]).toMatchObject({ unitPrice: 10, totalPrice: 20 });
    });

    it('requires authentication', async () => {
      const { app } = await setup();
      expect((await request(app).get('/api/bookings/me')).status).toBe(401);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the caller’s booking and returns tickets to the pool', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 10 });
      const booking = (await book(app, alice, event.id, { tickets: 4 })).body;

      const res = await cancel(app, alice, booking.id);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: booking.id, status: 'cancelled' });
      expect(Date.parse(res.body.cancelledAt)).not.toBeNaN();
      expect(await seatsOf(app, alice, event.id)).toBe(10);
    });

    it('forbids cancelling someone else’s booking (even as admin)', async () => {
      const { app, admin, alice, bob } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 10 });
      const booking = (await book(app, alice, event.id, { tickets: 1 })).body;

      expect((await cancel(app, bob, booking.id)).status).toBe(403);
      expect((await cancel(app, admin, booking.id)).status).toBe(403);
      expect(await seatsOf(app, alice, event.id)).toBe(9);
    });

    it('rejects cancelling the same booking twice', async () => {
      const { app, admin, alice } = await setup();
      const event = await createEvent(app, admin, { seatsAvailable: 10 });
      const booking = (await book(app, alice, event.id, { tickets: 3 })).body;
      await cancel(app, alice, booking.id);

      const res = await cancel(app, alice, booking.id);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('This booking is already cancelled');
      expect(await seatsOf(app, alice, event.id)).toBe(10);
    });

    it('rejects cancelling once the event has started', async () => {
      const clock = controllableClock();
      const { app, admin, alice } = await setup({ clock: clock.now });
      const event = await createEvent(app, admin, { startsAt: daysFromNow(1), seatsAvailable: 10 });
      const booking = (await book(app, alice, event.id, { tickets: 2 })).body;

      clock.advanceDays(2);
      const res = await cancel(app, alice, booking.id);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Bookings cannot be cancelled after the event has started');
      expect(await seatsOf(app, alice, event.id)).toBe(8);
    });

    it('returns 404 for an unknown booking', async () => {
      const { app, alice } = await setup();
      expect((await cancel(app, alice, MISSING_ID)).status).toBe(404);
    });
  });
});
