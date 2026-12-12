import express from 'express';
import cors from 'cors';
import type { Db } from './db/database';
import { errorHandler, notFoundHandler } from './http/errorHandler';

export interface AppDependencies {
  db: Db;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin?: string;
}

/**
 * Composition root: wires repositories -> services -> routers.
 * Accepting the database as a dependency keeps the app trivially testable.
 */
export function createApp(deps: AppDependencies) {
  const app = express();
  app.use(cors({ origin: deps.corsOrigin ?? '*' }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
