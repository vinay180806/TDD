import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventCard } from './EventCard';
import type { EventItem } from '../api/types';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 'e1',
  code: 'JAZZ-1',
  name: 'Midnight Jazz',
  description: 'Smooth tunes',
  venue: 'Blue Note',
  category: 'concert',
  startsAt: inDays(5),
  price: 1499,
  seatsAvailable: 42,
  ...overrides,
});

describe('EventCard', () => {
  it('shows the event details', () => {
    render(<EventCard event={event()} onBook={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Midnight Jazz' })).toBeInTheDocument();
    expect(screen.getByText('Blue Note')).toBeInTheDocument();
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
    expect(screen.getByText('42 seats available')).toBeInTheDocument();
  });

  it('calls onBook with the event when Book is clicked', async () => {
    const onBook = vi.fn();
    const e = event();
    render(<EventCard event={e} onBook={onBook} />);
    await userEvent.click(screen.getByRole('button', { name: /book/i }));
    expect(onBook).toHaveBeenCalledWith(e);
  });

  it('disables the Book button when sold out', () => {
    render(<EventCard event={event({ seatsAvailable: 0 })} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables the Book button when the event has started', () => {
    render(<EventCard event={event({ startsAt: inDays(-1) })} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('shows admin actions only when admin handlers are given', async () => {
    const onEdit = vi.fn();
    const { rerender } = render(<EventCard event={event()} onBook={() => {}} />);
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();

    rerender(<EventCard event={event()} onBook={() => {}} admin={{ onEdit, onDelete: vi.fn(), onAddSeats: vi.fn() }} />);
    await userEvent.click(screen.getByRole('button', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalled();
  });
});
