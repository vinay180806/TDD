import express from 'express';
import cors from 'cors';
import { createServices, type ServiceDependencies } from './container';
import { errorHandler, notFoundHandler } from './http/errorHandler';
import { authenticate } from './http/auth';
import { authRoutes } from './routes/authRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { bookingRoutes } from './routes/bookingRoutes';

export interface AppDependencies extends ServiceDependencies {
  corsOrigin?: string;
}

/**
 * Composition root for the HTTP layer. Accepting the database as a dependency
 * keeps the app trivially testable against an in-memory SQLite instance.
 */
export function createApp(deps: AppDependencies) {
  const services = createServices(deps);
  const requireAuth = authenticate(services.tokenService);

  const app = express();
  app.use(cors({ origin: deps.corsOrigin ?? '*' }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(services.authService, requireAuth));
  app.use('/api/events', eventRoutes(services.eventService, services.bookingService, requireAuth));

  app.use('/api/bookings', bookingRoutes(services.bookingService, requireAuth));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
