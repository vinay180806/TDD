import { isValidObjectId, type Model } from 'mongoose';
import type { Db } from '../db/mongo';
import { createModels, type BookingDoc, type EventDoc } from '../db/models';
import type { Booking } from '../domain/types';

/** A booking document with its event populated. */
type PopulatedBooking = Omit<BookingDoc, 'event'> & { event: EventDoc };

const toBooking = (doc: PopulatedBooking): Booking => ({
  id: doc._id.toString(),
  userId: doc.user.toString(),
  eventId: doc.event._id.toString(),
  tickets: doc.tickets,
  unitPrice: doc.unitPrice,
  totalPrice: doc.totalPrice,
  status: doc.status,
  bookedAt: doc.bookedAt.toISOString(),
  cancelledAt: doc.cancelledAt ? doc.cancelledAt.toISOString() : null,
  event: {
    id: doc.event._id.toString(),
    code: doc.event.code,
    name: doc.event.name,
    venue: doc.event.venue,
    category: doc.event.category,
    startsAt: doc.event.startsAt.toISOString(),
  },
});

export interface NewBooking {
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: Date;
}

/** Persistence for bookings. Contains no business rules. */
export class BookingRepository {
  private readonly bookings: Model<BookingDoc>;

  constructor(db: Db) {
    this.bookings = createModels(db).Booking;
  }

  async create(input: NewBooking): Promise<Booking> {
    const doc = await this.bookings.create({
      user: input.userId,
      event: input.eventId,
      tickets: input.tickets,
      unitPrice: input.unitPrice,
      totalPrice: input.totalPrice,
      status: 'confirmed',
      bookedAt: input.bookedAt,
    });
    return (await this.findById(doc._id.toString()))!;
  }

  async findById(id: string): Promise<Booking | undefined> {
    if (!isValidObjectId(id)) return undefined;
    const doc = await this.bookings.findById(id).populate('event').lean<PopulatedBooking>();
    return doc?.event ? toBooking(doc) : undefined;
  }

  /** A user's bookings, newest first. */
  async findByUser(userId: string): Promise<Booking[]> {
    const docs = await this.bookings
      .find({ user: userId })
      .sort({ bookedAt: -1, _id: -1 })
      .populate('event')
      .lean<PopulatedBooking[]>();
    return docs.filter((d) => d.event).map(toBooking);
  }

  /**
   * Atomically flips a confirmed booking to cancelled. Returns undefined if it
   * was not confirmed, so a booking can never be cancelled (and refunded) twice.
   */
  async markCancelled(id: string, at: Date): Promise<Booking | undefined> {
    const updated = await this.bookings.findOneAndUpdate(
      { _id: id, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt: at } },
    );
    return updated ? this.findById(id) : undefined;
  }
}
