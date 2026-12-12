import { createDatabase } from '../src/db/database';
import { createApp } from '../src/app';

/** Builds a fully wired application backed by a fresh in-memory SQLite database. */
export function buildTestApp() {
  const db = createDatabase(':memory:');
  const app = createApp({ db, jwtSecret: 'test-secret', jwtExpiresIn: '1h' });
  return { app, db };
}
