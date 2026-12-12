import type { Booking, EventItem } from '../api/types';

/**
 * Pure UI rules mirroring the backend's business rules, so the interface can
 * disable actions up-front. The server remains the source of truth.
 */

export const hasStarted = (startsAt: string, now: Date = new Date()) => new Date(startsAt) <= now;

export interface Availability {
  canBook: boolean;
  /** Short human-readable reason when booking is not possible. */
  reason: 'Sold out' | 'Event started' | null;
}

export function bookingAvailability(event: EventItem, now: Date = new Date()): Availability {
  if (hasStarted(event.startsAt, now)) return { canBook: false, reason: 'Event started' };
  if (event.seatsAvailable <= 0) return { canBook: false, reason: 'Sold out' };
  return { canBook: true, reason: null };
}

export const canCancelBooking = (booking: Booking, now: Date = new Date()) =>
  booking.status === 'confirmed' && !hasStarted(booking.event.startsAt, now);

const LOW_STOCK_THRESHOLD = 10;

export function seatsLabel(seats: number): string {
  if (seats <= 0) return 'Sold out';
  if (seats <= LOW_STOCK_THRESHOLD) return `${seats} ${seats === 1 ? 'seat' : 'seats'} left`;
  return `${seats} seats available`;
}

export const isLowStock = (seats: number) => seats > 0 && seats <= LOW_STOCK_THRESHOLD;

/** Formats an amount in Indian rupees, showing paise only when needed. */
export function formatPrice(amount: number): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));

export const formatDateParts = (iso: string) => {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-IN', { day: '2-digit' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
  };
};
