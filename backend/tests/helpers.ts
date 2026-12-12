import request from 'supertest';
import type { Express } from 'express';
import { createDatabase, type Db } from '../src/db/database';
import { createApp } from '../src/app';
import { createServices } from '../src/container';

const TEST_DEPS = { jwtSecret: 'test-secret', jwtExpiresIn: '1h' };

/** Builds a fully wired application backed by a fresh in-memory SQLite database. */
export function buildTestApp() {
  const db = createDatabase(':memory:');
  const app = createApp({ db, ...TEST_DEPS });
  return { app, db };
}

/** Creates (or promotes) an admin account directly through the service layer. */
export function seedAdmin(
  db: Db,
  { email = 'admin@example.com', password = 'Admin@12345', name = 'Admin' } = {},
) {
  createServices({ db, ...TEST_DEPS }).authService.ensureAdmin({ email, password, name });
  return { email, password };
}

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
  return res.body as { token: string; user: { id: number; email: string; role: string } };
}

export async function loginAs(app: Express, email: string, password: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${JSON.stringify(res.body)}`);
  return res.body as { token: string; user: { id: number; email: string; role: string } };
}

/** Seeds an admin and returns its bearer token. */
export async function adminToken(app: Express, db: Db) {
  const { email, password } = seedAdmin(db);
  return (await loginAs(app, email, password)).token;
}

/** Shorthand for an Authorization header value. */
export const bearer = (token: string) => `Bearer ${token}`;
