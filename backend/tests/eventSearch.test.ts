import request from 'supertest';
import type { Express } from 'express';
import { adminToken, bearer, buildTestApp, createEvent, daysFromNow, insertPastEvent, registerUser } from './helpers';

/** Seeds a small, varied catalogue and returns helpers to query it. */
async function seedCatalogue() {
  const { app, db } = buildTestApp();
  const admin = await adminToken(app, db);
  const { token } = await registerUser(app);
  const jazz = await createEvent(app, admin, {
    name: 'Midnight Jazz Festival', venue: 'Blue Note Club', category: 'concert', price: 40, startsAt: daysFromNow(5),
  });
  const devconf = await createEvent(app, admin, {
    name: 'DevConf 2027', venue: 'Expo Centre', category: 'conference', price: 250, startsAt: daysFromNow(40),
  });
  const derby = await createEvent(app, admin, {
    name: 'City Derby', venue: 'National Stadium', category: 'sports', price: 75, startsAt: daysFromNow(15),
  });
  const hamlet = await createEvent(app, admin, {
    name: 'Hamlet', venue: 'Royal Theatre', category: 'theatre', price: 60, startsAt: daysFromNow(25),
  });
  await insertPastEvent(db, { code: 'OLD-JAZZ' });
  return { app, token, ids: { jazz: jazz.id, devconf: devconf.id, derby: derby.id, hamlet: hamlet.id } };
}

const search = (app: Express, token: string, query: Record<string, string | number>) =>
  request(app).get('/api/events/search').query(query).set('Authorization', bearer(token));

const idsOf = (body: { id: string }[]) => body.map((e) => e.id);

describe('GET /api/events/search', () => {
  it('matches the name partially and case-insensitively', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { name: 'jAzZ' });
    expect(res.status).toBe(200);
    expect(idsOf(res.body)).toEqual([ids.jazz]);
  });

  it('filters by venue', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { venue: 'stadium' });
    expect(idsOf(res.body)).toEqual([ids.derby]);
  });

  it('filters by category', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { category: 'conference' });
    expect(idsOf(res.body)).toEqual([ids.devconf]);
  });

  it('filters by a date range', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { from: daysFromNow(10), to: daysFromNow(30) });
    expect(idsOf(res.body)).toEqual([ids.derby, ids.hamlet]);
  });

  it('filters by a price range (inclusive)', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { minPrice: 40, maxPrice: 60 });
    expect(idsOf(res.body)).toEqual([ids.jazz, ids.hamlet]);
  });

  it('combines filters with AND semantics', async () => {
    const { app, token, ids } = await seedCatalogue();
    const res = await search(app, token, { category: 'theatre', maxPrice: 100, name: 'ham' });
    expect(idsOf(res.body)).toEqual([ids.hamlet]);
    const none = await search(app, token, { category: 'theatre', maxPrice: 10 });
    expect(none.body).toEqual([]);
  });

  it('only returns upcoming events unless an explicit past "from" is given', async () => {
    const { app, token } = await seedCatalogue();
    const upcoming = await search(app, token, { name: 'past event' });
    expect(upcoming.body).toEqual([]);
    const withPast = await search(app, token, { name: 'past event', from: daysFromNow(-3) });
    expect(withPast.body).toHaveLength(1);
  });

  it('returns every upcoming event when no filters are given', async () => {
    const { app, token } = await seedCatalogue();
    const res = await search(app, token, {});
    expect(res.body).toHaveLength(4);
  });

  it.each([
    ['an unknown category', { category: 'circus' }],
    ['a non-numeric price', { minPrice: 'cheap' }],
    ['an inverted price range', { minPrice: 100, maxPrice: 10 }],
    ['an inverted date range', { from: daysFromNow(10), to: daysFromNow(1) }],
    ['an invalid date', { from: 'not-a-date' }],
  ])('rejects %s with 400', async (_label, query) => {
    const { app, token } = await seedCatalogue();
    const res = await search(app, token, query as Record<string, string | number>);
    expect(res.status).toBe(400);
  });

  it('requires authentication', async () => {
    const { app } = await seedCatalogue();
    expect((await request(app).get('/api/events/search')).status).toBe(401);
  });
});
