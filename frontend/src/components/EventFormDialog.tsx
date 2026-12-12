import { useState, type FormEvent } from 'react';
import { CATEGORIES, type EventInput, type EventItem } from '../api/types';
import { capitalize } from '../lib/categories';
import { Modal } from './Modal';

interface Props {
  /** Event to edit; omit to create a new one. */
  event?: EventItem;
  onSubmit: (input: EventInput) => Promise<void>;
  onClose: () => void;
}

/** ISO string -> value for <input type="datetime-local"> in the user's time zone. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** Create / edit form for admins. */
export function EventFormDialog({ event, onSubmit, onClose }: Props) {
  const [form, setForm] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    description: event?.description ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? 'concert',
    startsAt: event ? toLocalInput(event.startsAt) : '',
    price: event ? String(event.price) : '',
    seatsAvailable: event ? String(event.seatsAvailable) : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.startsAt) return setError('Please choose a date and time');
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        category: form.category as EventInput['category'],
        startsAt: new Date(form.startsAt).toISOString(),
        price: Number(form.price),
        seatsAvailable: Number(form.seatsAvailable),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the event');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={event ? `Edit “${event.name}”` : 'Create a new event'} onClose={onClose} size="max-w-2xl">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Event code</span>
          <input className="input font-mono uppercase" required value={form.code} onChange={set('code')} placeholder="ROCK-2027" />
        </label>
        <label>
          <span className="label">Category</span>
          <select className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {capitalize(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className="label">Name</span>
          <input className="input" required value={form.name} onChange={set('name')} />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Venue</span>
          <input className="input" required value={form.venue} onChange={set('venue')} />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Description</span>
          <textarea className="input min-h-20" value={form.description} onChange={set('description')} />
        </label>
        <label>
          <span className="label">Date &amp; time</span>
          <input type="datetime-local" className="input" required value={form.startsAt} onChange={set('startsAt')} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Price (₹)</span>
            <input type="number" min={0} step="0.01" className="input" required value={form.price} onChange={set('price')} />
          </label>
          <label>
            <span className="label">Seats</span>
            <input type="number" min={0} step="1" className="input" required value={form.seatsAvailable} onChange={set('seatsAvailable')} />
          </label>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
            {error}
          </p>
        )}

        <div className="flex gap-3 sm:col-span-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? 'Saving…' : event ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
