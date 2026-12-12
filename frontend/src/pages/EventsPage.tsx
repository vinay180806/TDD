import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { EventItem, SearchFilters as Filters } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookingDialog } from '../components/BookingDialog';
import { EventCard } from '../components/EventCard';
import { SearchFilters } from '../components/SearchFilters';
import { useToast } from '../components/Toast';
import { useEventAdmin } from '../hooks/useEventAdmin';

/** Dashboard: hero, search/filter and the grid of upcoming events. */
export function EventsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<Filters | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<EventItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEvents(filters ? await api.searchEvents(filters) : await api.listEvents());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const isAdmin = user?.role === 'admin';
  const admin = useEventAdmin(load);

  return (
    <div>
      <section className="bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-600 pb-24 pt-12 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-violet-200">Upcoming events</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
            Find your next unforgettable night out.
          </h1>
          <p className="mt-4 max-w-xl text-violet-100">
            Browse concerts, conferences, sports and theatre — then grab your seats before they’re gone.
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-16 max-w-6xl px-4 pb-16">
        <SearchFilters onSearch={setFilters} onReset={() => setFilters(null)} />

        <div className="mb-5 mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            {filters ? 'Search results' : 'All upcoming events'}
            {!loading && <span className="ml-2 text-base font-medium text-slate-400">({events.length})</span>}
          </h2>
          {isAdmin && (
            <button type="button" onClick={admin.actions.onCreate} className="btn-primary">
              + New event
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <p className="text-5xl" aria-hidden>
              🎟️
            </p>
            <p className="mt-4 text-lg font-semibold text-slate-800">No events found</p>
            <p className="mt-1 text-slate-500">
              {filters ? 'Try widening your search filters.' : 'Check back soon — new events are added all the time.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={setBooking} admin={isAdmin ? admin.actions : undefined} />
            ))}
          </div>
        )}
      </div>

      {booking && (
        <BookingDialog
          event={booking}
          onClose={() => setBooking(null)}
          onConfirm={async (tickets) => {
            await api.book(booking.id, tickets);
            setBooking(null);
            notify(`Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for “${booking.name}”`);
            load();
          }}
        />
      )}
      {admin.dialogs}

      <p className="pb-10 text-center text-sm text-slate-400">
        Looking for your tickets?{' '}
        <Link to="/bookings" className="font-semibold text-violet-700 hover:underline">
          View my bookings
        </Link>
      </p>
    </div>
  );
}
