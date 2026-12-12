import type { BookingRepository } from '../repositories/bookingRepository';
import type { EventRepository } from '../repositories/eventRepository';
import type { Booking, Clock, Event } from '../domain/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors';

/** Rounds a monetary amount to cents, avoiding floating point artefacts (e.g. 59.970000001). */
export const toCents = (amount: number) => Math.round(amount * 100) / 100;

const hasStarted = (startsAt: string, now: Date) => new Date(startsAt) <= now;

/** Business rules for booking and cancelling tickets. */
export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Books `tickets` seats for a user.
   * Rules: the event must exist and not have started, and enough seats must remain.
   * Seats are reserved atomically before the booking is recorded; if recording
   * fails, the reservation is rolled back.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<Booking> {
    const now = this.clock();
    const event = await this.events.findById(eventId);
    if (!event) throw new NotFoundError(`Event ${eventId} not found`);
    this.assertBookable(event, tickets, now);

    const reserved = await this.events.reserveSeats(eventId, tickets, now);
    if (!reserved) {
      // Another request took the seats between our check and the update.
      const latest = await this.events.findById(eventId);
      if (latest) this.assertBookable(latest, tickets, now);
      throw new ConflictError('Not enough seats available');
    }

    try {
      return await this.bookings.create({
        userId,
        eventId,
        tickets,
        unitPrice: event.price,
        totalPrice: toCents(event.price * tickets),
        bookedAt: now,
      });
    } catch (err) {
      await this.events.releaseSeats(eventId, tickets);
      throw err;
    }
  }

  listForUser(userId: string): Promise<Booking[]> {
    return this.bookings.findByUser(userId);
  }

  /**
   * Cancels a booking. Rules: only its owner may cancel, only once, and only
   * before the event starts. The tickets go back into the event's seat pool.
   */
  async cancel(userId: string, bookingId: string): Promise<Booking> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError(`Booking ${bookingId} not found`);
    if (booking.userId !== userId) throw new ForbiddenError('You can only cancel your own bookings');
    if (booking.status === 'cancelled') throw new ConflictError('This booking is already cancelled');
    const now = this.clock();
    if (hasStarted(booking.event.startsAt, now)) {
      throw new ConflictError('Bookings cannot be cancelled after the event has started');
    }

    const cancelled = await this.bookings.markCancelled(bookingId, now);
    if (!cancelled) throw new ConflictError('This booking is already cancelled');
    await this.events.releaseSeats(booking.eventId, booking.tickets);
    return cancelled;
  }

  private assertBookable(event: Event, tickets: number, now: Date): void {
    if (hasStarted(event.startsAt, now)) throw new ConflictError('This event has already started');
    if (event.seatsAvailable === 0) throw new ConflictError('This event is sold out');
    if (tickets > event.seatsAvailable) {
      const noun = event.seatsAvailable === 1 ? 'seat' : 'seats';
      throw new ConflictError(`Only ${event.seatsAvailable} ${noun} available`);
    }
  }
}
