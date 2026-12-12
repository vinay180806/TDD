import { BookingService, toCents } from '../src/services/bookingService';
import type { BookingRepository } from '../src/repositories/bookingRepository';
import type { EventRepository } from '../src/repositories/eventRepository';
import type { Event } from '../src/domain/types';

/**
 * Unit tests for edge cases that are hard to provoke through HTTP:
 * races between the availability check and the atomic reservation,
 * and rollback when recording the booking fails.
 */
const NOW = new Date('2030-01-01T00:00:00.000Z');

const event = (overrides: Partial<Event> = {}): Event => ({
  id: 'e1',
  code: 'E1',
  name: 'Event',
  description: '',
  venue: 'Hall',
  category: 'concert',
  startsAt: '2030-02-01T00:00:00.000Z',
  price: 10,
  seatsAvailable: 5,
  ...overrides,
});

function makeService(events: Partial<EventRepository>, bookings: Partial<BookingRepository> = {}) {
  return new BookingService(bookings as BookingRepository, events as EventRepository, () => NOW);
}

describe('toCents', () => {
  it.each([
    [19.99 * 3, 59.97],
    [0.1 + 0.2, 0.3],
    [10, 10],
  ])('rounds %d to %d', (input, expected) => {
    expect(toCents(input)).toBe(expected);
  });
});

describe('BookingService.book (edge cases)', () => {
  it('reports the up-to-date reason when seats vanish between check and reservation', async () => {
    const findById = vi
      .fn()
      .mockResolvedValueOnce(event({ seatsAvailable: 5 }))
      .mockResolvedValueOnce(event({ seatsAvailable: 0 }));
    const service = makeService({ findById, reserveSeats: vi.fn().mockResolvedValue(undefined) });

    await expect(service.book('u1', 'e1', 2)).rejects.toThrow('This event is sold out');
  });

  it('falls back to a generic conflict if the race cannot be explained', async () => {
    const findById = vi.fn().mockResolvedValueOnce(event()).mockResolvedValueOnce(undefined);
    const service = makeService({ findById, reserveSeats: vi.fn().mockResolvedValue(undefined) });

    await expect(service.book('u1', 'e1', 2)).rejects.toThrow('Not enough seats available');
  });

  it('releases the reserved seats if recording the booking fails', async () => {
    const releaseSeats = vi.fn().mockResolvedValue(event());
    const service = makeService(
      {
        findById: vi.fn().mockResolvedValue(event()),
        reserveSeats: vi.fn().mockResolvedValue(event({ seatsAvailable: 3 })),
        releaseSeats,
      },
      { create: vi.fn().mockRejectedValue(new Error('db down')) },
    );

    await expect(service.book('u1', 'e1', 2)).rejects.toThrow('db down');
    expect(releaseSeats).toHaveBeenCalledWith('e1', 2);
  });

  it('uses singular wording when one seat is left', async () => {
    const service = makeService({ findById: vi.fn().mockResolvedValue(event({ seatsAvailable: 1 })) });
    await expect(service.book('u1', 'e1', 2)).rejects.toThrow('Only 1 seat available');
  });
});

describe('BookingService.cancel (edge cases)', () => {
  it('does not release seats when a concurrent cancel already won', async () => {
    const releaseSeats = vi.fn();
    const service = makeService(
      { releaseSeats },
      {
        findById: vi.fn().mockResolvedValue({
          id: 'b1', userId: 'u1', eventId: 'e1', tickets: 2, status: 'confirmed',
          event: { startsAt: '2030-02-01T00:00:00.000Z' },
        }),
        markCancelled: vi.fn().mockResolvedValue(undefined),
      },
    );

    await expect(service.cancel('u1', 'b1')).rejects.toThrow('This booking is already cancelled');
    expect(releaseSeats).not.toHaveBeenCalled();
  });
});
