import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { EventService } from '../services/eventService';
import type { BookingService } from '../services/bookingService';
import { EVENT_CATEGORIES } from '../domain/types';
import { parse } from '../http/validate';
import { principalOf, requireAdmin } from '../http/auth';

const nonBlank = (max: number) => z.string().trim().min(1, 'is required').max(max);

/** Accepts any parseable date string and normalises it to ISO-8601 UTC. */
const isoDate = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), 'must be a valid date-time')
  .transform((s) => new Date(s).toISOString());

const eventFields = {
  code: nonBlank(40).transform((s) => s.toUpperCase()),
  name: nonBlank(150),
  description: z.string().trim().max(2000).default(''),
  venue: nonBlank(150),
  category: z.enum(EVENT_CATEGORIES, { message: `must be one of: ${EVENT_CATEGORIES.join(', ')}` }),
  startsAt: isoDate,
  price: z.number().nonnegative('must be zero or more').multipleOf(0.01, 'must have at most 2 decimals'),
  seatsAvailable: z.number().int('must be a whole number').nonnegative('must be zero or more'),
};

const createEventSchema = z.object(eventFields);

const updateEventSchema = z
  .object({ ...eventFields, description: z.string().trim().max(2000) })
  .partial()
  .refine((o) => Object.values(o).some((v) => v !== undefined), 'At least one field must be provided');

const optionalText = z.string().trim().max(150).optional().transform((s) => s || undefined);
const optionalPrice = z.coerce.number({ message: 'must be a number' }).nonnegative().optional();

const searchSchema = z.object({
  name: optionalText,
  venue: optionalText,
  category: eventFields.category.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  minPrice: optionalPrice,
  maxPrice: optionalPrice,
});

/** Route ids are MongoDB ObjectIds (24 hex characters). */
export const idParam = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id') });

const bookSchema = z.object({
  tickets: z.number({ message: 'must be a number' }).int('must be a whole number').min(1, 'must be at least 1'),
});

const addSeatsSchema = z.object({
  seats: z.number({ message: 'must be a number' }).int('must be a whole number').min(1, 'must be at least 1'),
});

/** Catalogue + booking routes. All need authentication; catalogue writes need the admin role. */
export function eventRoutes(
  events: EventService,
  bookings: BookingService,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', async (_req, res) => {
    res.json(await events.listUpcoming());
  });

  // Declared before '/:id' so "search" is not captured as an id.
  router.get('/search', async (req, res) => {
    res.json(await events.search(parse(searchSchema, req.query)));
  });

  router.get('/:id', async (req, res) => {
    res.json(await events.get(parse(idParam, req.params).id));
  });

  router.post('/', requireAdmin, async (req, res) => {
    res.status(201).json(await events.create(parse(createEventSchema, req.body)));
  });

  router.put('/:id', requireAdmin, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json(await events.update(id, parse(updateEventSchema, req.body)));
  });

  router.post('/:id/book', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const { tickets } = parse(bookSchema, req.body);
    res.status(201).json(await bookings.book(principalOf(req).id, id, tickets));
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json(await events.addSeats(id, parse(addSeatsSchema, req.body).seats));
  });

  router.delete('/:id', requireAdmin, async (req, res) => {
    await events.delete(parse(idParam, req.params).id);
    res.status(204).end();
  });

  return router;
}
