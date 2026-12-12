import { Router, type RequestHandler } from 'express';
import type { BookingService } from '../services/bookingService';
import { parse } from '../http/validate';
import { principalOf } from '../http/auth';
import { idParam } from './eventRoutes';

/** GET /me, POST /:id/cancel - all require authentication. */
export function bookingRoutes(bookings: BookingService, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/me', async (req, res) => {
    res.json(await bookings.listForUser(principalOf(req).id));
  });

  router.post('/:id/cancel', async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json(await bookings.cancel(principalOf(req).id, id));
  });

  return router;
}
