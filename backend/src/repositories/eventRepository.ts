import { isValidObjectId, type FilterQuery, type Model } from 'mongoose';
import type { Db } from '../db/mongo';
import { createModels, type BookingDoc, type EventDoc } from '../db/models';
import type { Event, EventChanges, EventSearchCriteria, NewEvent } from '../domain/types';

/** Builds a case-insensitive "contains" regex, escaping metacharacters so input matches literally. */
const containsInsensitive = (term: string) => new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

export const toEvent = (doc: EventDoc): Event => ({
  id: doc._id.toString(),
  code: doc.code,
  name: doc.name,
  description: doc.description,
  venue: doc.venue,
  category: doc.category,
  startsAt: doc.startsAt.toISOString(),
  price: doc.price,
  seatsAvailable: doc.seatsAvailable,
});

/** Persistence for events. Contains no business rules. */
export class EventRepository {
  private readonly events: Model<EventDoc>;
  private readonly bookings: Model<BookingDoc>;

  constructor(db: Db) {
    const models = createModels(db);
    this.events = models.Event;
    this.bookings = models.Booking;
  }

  async findById(id: string): Promise<Event | undefined> {
    if (!isValidObjectId(id)) return undefined;
    const doc = await this.events.findById(id).lean<EventDoc>();
    return doc ? toEvent(doc) : undefined;
  }

  async findByCode(code: string): Promise<Event | undefined> {
    const doc = await this.events.findOne({ code: code.toUpperCase() }).lean<EventDoc>();
    return doc ? toEvent(doc) : undefined;
  }

  /** Finds events matching every supplied criterion, soonest first. */
  async search(criteria: EventSearchCriteria): Promise<Event[]> {
    const filter: FilterQuery<EventDoc> = {};
    if (criteria.name) filter.name = containsInsensitive(criteria.name);
    if (criteria.venue) filter.venue = containsInsensitive(criteria.venue);
    if (criteria.category) filter.category = criteria.category;
    if (criteria.from || criteria.to) {
      filter.startsAt = {
        ...(criteria.from && { $gte: new Date(criteria.from) }),
        ...(criteria.to && { $lte: new Date(criteria.to) }),
      };
    }
    if (criteria.minPrice !== undefined || criteria.maxPrice !== undefined) {
      filter.price = {
        ...(criteria.minPrice !== undefined && { $gte: criteria.minPrice }),
        ...(criteria.maxPrice !== undefined && { $lte: criteria.maxPrice }),
      };
    }
    const docs = await this.events.find(filter).sort({ startsAt: 1, _id: 1 }).lean<EventDoc[]>();
    return docs.map(toEvent);
  }

  async create(event: NewEvent): Promise<Event> {
    const doc = await this.events.create(event);
    return toEvent(doc.toObject());
  }

  async update(id: string, changes: EventChanges): Promise<Event | undefined> {
    const doc = await this.events
      .findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true })
      .lean<EventDoc>();
    return doc ? toEvent(doc) : undefined;
  }

  /** Deletes the event together with its bookings. */
  async delete(id: string): Promise<boolean> {
    if (!isValidObjectId(id)) return false;
    const result = await this.events.deleteOne({ _id: id });
    if (result.deletedCount > 0) await this.bookings.deleteMany({ event: id });
    return result.deletedCount > 0;
  }

  /**
   * Atomically takes `count` seats, but only if enough remain and the event has
   * not started. A single conditional update means concurrent bookings can never
   * oversell. Returns the updated event, or undefined if the condition failed.
   */
  async reserveSeats(id: string, count: number, now: Date): Promise<Event | undefined> {
    const doc = await this.events
      .findOneAndUpdate(
        { _id: id, seatsAvailable: { $gte: count }, startsAt: { $gt: now } },
        { $inc: { seatsAvailable: -count } },
        { new: true },
      )
      .lean<EventDoc>();
    return doc ? toEvent(doc) : undefined;
  }

  /** Atomically returns `count` seats to the pool. */
  async releaseSeats(id: string, count: number): Promise<Event | undefined> {
    const doc = await this.events
      .findByIdAndUpdate(id, { $inc: { seatsAvailable: count } }, { new: true })
      .lean<EventDoc>();
    return doc ? toEvent(doc) : undefined;
  }
}
