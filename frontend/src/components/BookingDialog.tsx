import { useState, type FormEvent } from 'react';
import type { EventItem } from '../api/types';
import { formatDateTime, formatPrice } from '../lib/eventStatus';
import { Modal } from './Modal';

interface Props {
  event: EventItem;
  /** Performs the booking; a rejected promise's message is shown to the user. */
  onConfirm: (tickets: number) => Promise<void>;
  onClose: () => void;
}

/** Returns a validation message for the ticket count, or null when valid. */
function validateTickets(raw: string, seatsAvailable: number): string | null {
  const n = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(n) || n < 1) return 'Enter a whole number of at least 1';
  if (n > seatsAvailable) return `Only ${seatsAvailable} ${seatsAvailable === 1 ? 'seat' : 'seats'} available`;
  return null;
}

/** Lets the user choose how many tickets to book and shows the total. */
export function BookingDialog({ event, onConfirm, onClose }: Props) {
  const [raw, setRaw] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const validation = validateTickets(raw, event.seatsAvailable);
  const tickets = validation ? 0 : Number(raw);
  const step = (delta: number) => {
    const next = Math.min(Math.max((Number(raw) || 0) + delta, 1), event.seatsAvailable);
    setRaw(String(next));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (validation) return;
    setSubmitting(true);
    setServerError(null);
    try {
      await onConfirm(tickets);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <div className="mb-5 rounded-2xl bg-slate-50 p-4">
        <p className="font-semibold text-slate-900">{event.name}</p>
        <p className="text-sm text-slate-500">
          {event.venue} · {formatDateTime(event.startsAt)}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="tickets" className="mb-2 block text-sm font-medium text-slate-700">
            Number of tickets
          </label>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Decrease tickets" onClick={() => step(-1)} className="stepper">
              −
            </button>
            <input
              id="tickets"
              type="number"
              inputMode="numeric"
              min={1}
              max={event.seatsAvailable}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              className="input w-24 text-center text-lg font-semibold"
              aria-invalid={Boolean(validation)}
              aria-describedby="tickets-help"
            />
            <button type="button" aria-label="Increase tickets" onClick={() => step(1)} className="stepper">
              +
            </button>
            <span className="text-sm text-slate-500">× {formatPrice(event.price)}</span>
          </div>
          <p id="tickets-help" className={`mt-2 text-sm ${validation ? 'text-rose-600' : 'text-slate-500'}`}>
            {validation ?? `${event.seatsAvailable} seats available`}
          </p>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3">
          <span className="text-sm font-medium text-violet-900">Total</span>
          <span data-testid="booking-total" className="text-2xl font-extrabold text-violet-700">
            {formatPrice(Math.round(event.price * tickets * 100) / 100)}
          </span>
        </div>

        {serverError && (
          <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {serverError}
          </p>
        )}

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Not now
          </button>
          <button type="submit" disabled={Boolean(validation) || submitting} className="btn-primary flex-1">
            {submitting ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
