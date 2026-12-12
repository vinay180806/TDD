import mongoose, { type Connection } from 'mongoose';
import { createModels } from './models';

export type Db = Connection;

/**
 * Opens a dedicated Mongoose connection (rather than the global default) so the
 * app, scripts and tests can each own an isolated connection. Indexes - notably
 * the unique ones on user email and event code - are built before resolving.
 */
export async function connectMongo(uri: string, dbName?: string): Promise<Db> {
  const connection = mongoose.createConnection(uri, dbName ? { dbName } : {});
  await connection.asPromise();
  const models = createModels(connection);
  await Promise.all(Object.values(models).map((model) => model.init()));
  return connection;
}
