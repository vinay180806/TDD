import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingRow } from './BookingRow';
import type { Booking } from '../api/types';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const booking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPrice: 500,
  totalPrice: 1000,
  status: 'confirmed',
  bookedAt: inDays(-2),
  cancelledAt: null,
  event: { id: 'e1', code: 'E1', name: 'Hamlet', venue: 'Royal Theatre', category: 'theatre', startsAt: inDays(10) },
  ...overrides,
});

describe('BookingRow', () => {
  it('shows the booking summary', () => {
    render(<BookingRow booking={booking()} onCancel={() => {}} />);
    expect(screen.getByText('Hamlet')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('₹1,000')).toBeInTheDocument();
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
  });

  it('offers Cancel for a confirmed booking of a future event', async () => {
    const onCancel = vi.fn();
    render(<BookingRow booking={booking()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: 'b1' }));
  });

  it('hides Cancel for a cancelled booking', () => {
    render(<BookingRow booking={booking({ status: 'cancelled', cancelledAt: inDays(-1) })} onCancel={() => {}} />);
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
  });

  it('hides Cancel once the event has started', () => {
    const started = booking({ event: { ...booking().event, startsAt: inDays(-1) } });
    render(<BookingRow booking={started} onCancel={() => {}} />);
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });
});
