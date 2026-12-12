import type { EventItem } from '../api/types';
import { CATEGORY_STYLES, capitalize } from '../lib/categories';
import {
  bookingAvailability,
  formatDateParts,
  formatDateTime,
  formatPrice,
  isLowStock,
  seatsLabel,
} from '../lib/eventStatus';

export interface AdminActions {
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
}

interface Props {
  event: EventItem;
  onBook: (event: EventItem) => void;
  /** When provided, admin controls are rendered under the card. */
  admin?: AdminActions;
}

/** A single event in the catalogue grid. */
export function EventCard({ event, onBook, admin }: Props) {
  const style = CATEGORY_STYLES[event.category] ?? CATEGORY_STYLES.other;
  const { canBook, reason } = bookingAvailability(event);
  const { day, month } = formatDateParts(event.startsAt);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-500/10">
      <div className={`relative h-28 bg-gradient-to-br ${style.gradient} p-4 text-white`}>
        <span className="absolute right-4 top-3 text-5xl opacity-30 transition group-hover:scale-110" aria-hidden>
          {style.icon}
        </span>
        <div className="inline-flex flex-col items-center rounded-xl bg-white/20 px-3 py-1.5 backdrop-blur">
          <span className="text-xl font-extrabold leading-none">{day}</span>
          <span className="text-[11px] font-semibold tracking-widest">{month}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>
            {capitalize(event.category)}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.code}</span>
        </div>

        <h3 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

        <dl className="space-y-1 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Venue</dt>
            <span aria-hidden>📍</span>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="sr-only">Date</dt>
            <span aria-hidden>🗓️</span>
            <dd>{formatDateTime(event.startsAt)}</dd>
          </div>
        </dl>

        {event.description && <p className="line-clamp-2 text-sm text-slate-500">{event.description}</p>}

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <div>
            <p className="text-xl font-extrabold text-slate-900">{formatPrice(event.price)}</p>
            <p
              className={`text-xs font-medium ${
                event.seatsAvailable <= 0 ? 'text-rose-600' : isLowStock(event.seatsAvailable) ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {seatsLabel(event.seatsAvailable)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBook(event)}
            disabled={!canBook}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
          >
            {canBook ? 'Book' : reason}
          </button>
        </div>

        {admin && (
          <div className="flex gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => admin.onEdit(event)} className="btn-ghost flex-1">
              Edit
            </button>
            <button type="button" onClick={() => admin.onAddSeats(event)} className="btn-ghost flex-1">
              + Seats
            </button>
            <button
              type="button"
              onClick={() => admin.onDelete(event)}
              className="btn-ghost flex-1 text-rose-600 hover:bg-rose-50"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
