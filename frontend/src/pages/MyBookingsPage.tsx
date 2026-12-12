import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { BookingRow } from '../components/BookingRow';
import { ConfirmDialog } from '../components/SmallDialogs';
import { useToast } from '../components/Toast';
import { formatPrice } from '../lib/eventStatus';

type Tab = 'all' | 'confirmed' | 'cancelled';

/** Lists the logged-in user's bookings with cancellation. */
export function MyBookingsPage() {
  const notify = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [cancelling, setCancelling] = useState<Booking | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBookings(await api.myBookings());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => bookings.filter((b) => tab === 'all' || b.status === tab), [bookings, tab]);
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const stats = [
    { label: 'Active bookings', value: confirmed.length },
    { label: 'Tickets held', value: confirmed.reduce((n, b) => n + b.tickets, 0) },
    { label: 'Total spent', value: formatPrice(confirmed.reduce((n, b) => n + b.totalPrice, 0)) },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold text-slate-900">My Bookings</h1>
      <p className="mt-1 text-slate-500">Everything you’ve booked, in one place.</p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p className="text-xs font-medium text-slate-500 sm:text-sm">{s.label}</p>
            <p className="mt-1 text-lg font-extrabold text-violet-700 sm:text-2xl">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-2" role="tablist">
        {(['all', 'confirmed', 'cancelled'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${
              tab === t ? 'bg-violet-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-rose-50 p-4 text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-6 rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <p className="text-5xl" aria-hidden>
            🎫
          </p>
          <p className="mt-4 text-lg font-semibold text-slate-800">No bookings here yet</p>
          <Link to="/" className="btn-primary mt-5">
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {visible.map((b) => (
            <BookingRow key={b.id} booking={b} onCancel={setCancelling} />
          ))}
        </ul>
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel booking?"
          message={`Your ${cancelling.tickets} ${cancelling.tickets === 1 ? 'ticket' : 'tickets'} for “${cancelling.event.name}” will be released.`}
          confirmLabel="Cancel booking"
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            await api.cancelBooking(cancelling.id);
            setCancelling(null);
            notify('Booking cancelled — your seats have been released');
            load();
          }}
        />
      )}
    </div>
  );
}
