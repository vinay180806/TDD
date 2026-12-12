import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';
import { connectMongo, type Db } from '../src/db/mongo';

let connection: Db | undefined;

/** The MongoDB connection for the current test file. */
export function testDb(): Db {
  if (!connection) throw new Error('Test database is not connected');
  return connection;
}

beforeAll(async () => {
  // A unique database per test file lets files run in parallel without interference.
  connection = await connectMongo(inject('mongoUri'), `test_${randomUUID().slice(0, 8)}`);
});

beforeEach(async () => {
  // Start every test from empty collections (indexes are preserved).
  await Promise.all(Object.values(testDb().collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await connection?.dropDatabase();
  await connection?.close();
});
