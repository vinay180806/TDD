import { bookingAvailability, canCancelBooking, formatPrice, seatsLabel } from './eventStatus';
import type { Booking, EventItem } from '../api/types';

const NOW = new Date('2030-06-01T12:00:00Z');

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 'e1',
  code: 'E1',
  name: 'Gig',
  description: '',
  venue: 'Hall',
  category: 'concert',
  startsAt: '2030-07-01T18:00:00Z',
  price: 500,
  seatsAvailable: 10,
  ...overrides,
});

describe('bookingAvailability', () => {
  it('is bookable when seats remain and the event is in the future', () => {
    expect(bookingAvailability(event(), NOW)).toEqual({ canBook: true, reason: null });
  });

  it('is not bookable when sold out', () => {
    expect(bookingAvailability(event({ seatsAvailable: 0 }), NOW)).toEqual({ canBook: false, reason: 'Sold out' });
  });

  it('is not bookable once the event has started', () => {
    expect(bookingAvailability(event({ startsAt: '2030-06-01T11:59:00Z' }), NOW)).toEqual({
      canBook: false,
      reason: 'Event started',
    });
  });
});

describe('canCancelBooking', () => {
  const booking = (overrides: Partial<Booking> = {}): Booking => ({
    id: 'b1',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    unitPrice: 500,
    totalPrice: 1000,
    status: 'confirmed',
    bookedAt: '2030-05-01T00:00:00Z',
    cancelledAt: null,
    event: { id: 'e1', code: 'E1', name: 'Gig', venue: 'Hall', category: 'concert', startsAt: '2030-07-01T18:00:00Z' },
    ...overrides,
  });

  it('allows cancelling a confirmed booking for a future event', () => {
    expect(canCancelBooking(booking(), NOW)).toBe(true);
  });

  it('disallows cancelling an already cancelled booking', () => {
    expect(canCancelBooking(booking({ status: 'cancelled' }), NOW)).toBe(false);
  });

  it('disallows cancelling once the event has started', () => {
    const started = booking({ event: { ...booking().event, startsAt: '2030-05-31T00:00:00Z' } });
    expect(canCancelBooking(started, NOW)).toBe(false);
  });
});

describe('formatting', () => {
  it('formats prices in rupees', () => {
    expect(formatPrice(1499)).toBe('₹1,499');
    expect(formatPrice(19.5)).toBe('₹19.50');
  });

  it('describes seat availability', () => {
    expect(seatsLabel(0)).toBe('Sold out');
    expect(seatsLabel(1)).toBe('1 seat left');
    expect(seatsLabel(5)).toBe('5 seats left');
    expect(seatsLabel(250)).toBe('250 seats available');
  });
});
