import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { EventItem } from '../api/types';
import { CATEGORY_STYLES, capitalize } from '../lib/categories';
import { formatDateTime, formatPrice, hasStarted } from '../lib/eventStatus';
import { useEventAdmin } from '../hooks/useEventAdmin';

/** Earliest date used to list past events alongside upcoming ones. */
const BEGINNING_OF_TIME = '2000-01-01';

/** Admin console: every event (past included) in a table with management actions. */
export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEvents(await api.searchEvents({ from: BEGINNING_OF_TIME }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { actions, dialogs } = useEventAdmin(load);
  const totalSeats = events.reduce((n, e) => n + e.seatsAvailable, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Manage events</h1>
          <p className="mt-1 text-slate-500">
            {events.length} events · {totalSeats.toLocaleString('en-IN')} seats available in total
          </p>
        </div>
        <button type="button" onClick={actions.onCreate} className="btn-primary">
          + New event
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-rose-50 p-4 text-rose-700">
          {error}
        </p>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading &&
                events.map((e) => {
                  const past = hasStarted(e.startsAt);
                  return (
                    <tr key={e.id} className={past ? 'bg-slate-50/60 text-slate-400' : ''}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="text-xl" aria-hidden>
                            {CATEGORY_STYLES[e.category]?.icon}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{e.name}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{e.code}</span> · {capitalize(e.category)} · {e.venue}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDateTime(e.startsAt)}
                        {past && <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold">PAST</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{formatPrice(e.price)}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${e.seatsAvailable === 0 ? 'text-rose-600' : ''}`}>
                        {e.seatsAvailable === 0 ? 'Sold out' : e.seatsAvailable}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button type="button" className="btn-ghost" onClick={() => actions.onEdit(e)} disabled={past}>
                          Edit
                        </button>
                        <button type="button" className="btn-ghost" onClick={() => actions.onAddSeats(e)}>
                          + Seats
                        </button>
                        <button type="button" className="btn-ghost text-rose-600 hover:bg-rose-50" onClick={() => actions.onDelete(e)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
      {dialogs}
    </div>
  );
}
