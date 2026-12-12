import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingDialog } from './BookingDialog';
import type { EventItem } from '../api/types';

const event: EventItem = {
  id: 'e1',
  code: 'JAZZ-1',
  name: 'Midnight Jazz',
  description: '',
  venue: 'Blue Note',
  category: 'concert',
  startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
  price: 250,
  seatsAvailable: 4,
};

describe('BookingDialog', () => {
  it('lets the user pick a ticket count and shows the running total', async () => {
    render(<BookingDialog event={event} onConfirm={vi.fn()} onClose={() => {}} />);
    const input = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(input);
    await userEvent.type(input, '3');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹750');
  });

  it('confirms with the chosen number of tickets', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<BookingDialog event={event} onConfirm={onConfirm} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(onConfirm).toHaveBeenCalledWith(2);
  });

  it('does not allow more tickets than seats available', async () => {
    const onConfirm = vi.fn();
    render(<BookingDialog event={event} onConfirm={onConfirm} onClose={() => {}} />);
    const input = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    expect(screen.getByText(/only 4 seats available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
  });

  it('shows the server error when booking fails', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('This event is sold out'));
    render(<BookingDialog event={event} onConfirm={onConfirm} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This event is sold out');
  });
});
