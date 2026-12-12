import { useState, type FormEvent } from 'react';
import type { EventItem } from '../api/types';
import { Modal } from './Modal';

/** Runs an async action, surfacing its error message inline. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

const ErrorText = ({ error }: { error: string | null }) =>
  error ? (
    <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {error}
    </p>
  ) : null;

interface ConfirmProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Generic "are you sure?" dialog for destructive actions. */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: ConfirmProps) {
  const { busy, error, run } = useAction();
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-slate-600">{message}</p>
      <ErrorText error={error} />
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="btn-secondary flex-1">
          Keep it
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(onConfirm)}
          className="inline-flex flex-1 items-center justify-center rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

interface AddSeatsProps {
  event: EventItem;
  onSubmit: (seats: number) => Promise<void>;
  onClose: () => void;
}

/** Admin dialog to increase an event's capacity. */
export function AddSeatsDialog({ event, onSubmit, onClose }: AddSeatsProps) {
  const [seats, setSeats] = useState('50');
  const { busy, error, run } = useAction();
  const n = Number(seats);
  const valid = Number.isInteger(n) && n >= 1;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) run(() => onSubmit(n));
  };

  return (
    <Modal title="Add seats" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-4 text-sm text-slate-600">
          <strong>{event.name}</strong> currently has <strong>{event.seatsAvailable}</strong> seats available.
        </p>
        <label className="mb-4 block">
          <span className="label">Seats to add</span>
          <input
            type="number"
            min={1}
            step={1}
            className="input"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            aria-invalid={!valid}
          />
          {!valid && <span className="mt-1 block text-sm text-rose-600">Enter a whole number of at least 1</span>}
        </label>
        <ErrorText error={error} />
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Cancel
          </button>
          <button type="submit" disabled={!valid || busy} className="btn-primary flex-1">
            {busy ? 'Adding…' : `Add ${valid ? n : ''} seats`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
