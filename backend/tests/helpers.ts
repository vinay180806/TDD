import request from 'supertest';
import type { Express } from 'express';
import type { Db } from '../src/db/mongo';
import { createModels } from '../src/db/models';
import { createApp } from '../src/app';
import { createServices } from '../src/container';
import { testDb } from './setup';

const TEST_DEPS = { jwtSecret: 'test-secret', jwtExpiresIn: '1h', passwordHashRounds: 4 };

/** A syntactically valid ObjectId that never exists in the database. */
export const MISSING_ID = '000000000000000000000000';

/** A clock tests can move forward to simulate the passage of time. */
export function controllableClock() {
  let offsetMs = 0;
  return {
    now: () => new Date(Date.now() + offsetMs),
    advanceDays: (days: number) => {
      offsetMs += days * 24 * 60 * 60 * 1000;
    },
  };
}

/** Builds a fully wired application backed by this test file's (emptied) MongoDB database. */
export function buildTestApp(options: { clock?: () => Date } = {}) {
  const db = testDb();
  const app = createApp({ db, ...TEST_DEPS, clock: options.clock });
  return { app, db };
}

/** Creates (or promotes) an admin account directly through the service layer. */
export async function seedAdmin(
  db: Db,
  { email = 'admin@example.com', password = 'Admin@12345', name = 'Admin' } = {},
) {
  await createServices({ db, ...TEST_DEPS }).authService.ensureAdmin({ email, password, name });
  return { email, password };
}

type AuthBody = { token: string; user: { id: string; email: string; role: string } };

let userCounter = 0;

/** Registers a user via the public API and returns { token, user }. */
export async function registerUser(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string }> = {},
) {
  userCounter += 1;
  const body = {
    name: `User ${userCounter}`,
    email: `user${userCounter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return res.body as AuthBody;
}

export async function loginAs(app: Express, email: string, password: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${JSON.stringify(res.body)}`);
  return res.body as AuthBody;
}

/** Seeds an admin and returns its bearer token. */
export async function adminToken(app: Express, db: Db) {
  const { email, password } = await seedAdmin(db);
  return (await loginAs(app, email, password)).token;
}

/** Shorthand for an Authorization header value. */
export const bearer = (token: string) => `Bearer ${token}`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** ISO timestamp `days` from now (negative for the past). */
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

let eventCounter = 0;

/** A valid event creation payload with a unique code. */
export function eventPayload(overrides: Record<string, unknown> = {}) {
  eventCounter += 1;
  return {
    code: `EVT-${eventCounter}`,
    name: `Event ${eventCounter}`,
    description: 'A great night out',
    venue: 'Main Arena',
    category: 'concert',
    startsAt: daysFromNow(30),
    price: 50,
    seatsAvailable: 100,
    ...overrides,
  };
}

type EventBody = { id: string; code: string; seatsAvailable: number; price: number; startsAt: string };

/** Creates an event through the admin API and returns the response body. */
export async function createEvent(app: Express, token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', bearer(token))
    .send(eventPayload(overrides));
  if (res.status !== 201) throw new Error(`createEvent failed: ${JSON.stringify(res.body)}`);
  return res.body as EventBody;
}

/** Inserts an event that has already started, bypassing API validation. Returns its id. */
export async function insertPastEvent(
  db: Db,
  overrides: Partial<{ code: string; seats: number; price: number }> = {},
) {
  eventCounter += 1;
  const doc = await createModels(db).Event.create({
    code: overrides.code ?? `PAST-${eventCounter}`,
    name: `Past event ${eventCounter}`,
    venue: 'Old Hall',
    category: 'theatre',
    startsAt: new Date(Date.now() - DAY_MS),
    price: overrides.price ?? 20,
    seatsAvailable: overrides.seats ?? 10,
  });
  return doc._id.toString();
}
