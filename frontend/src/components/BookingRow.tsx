import type { Booking } from '../api/types';
import { CATEGORY_STYLES } from '../lib/categories';
import { canCancelBooking, formatDateTime, formatPrice, hasStarted } from '../lib/eventStatus';

interface Props {
  booking: Booking;
  onCancel: (booking: Booking) => void;
}

/** One entry on the "My Bookings" page. */
export function BookingRow({ booking, onCancel }: Props) {
  const style = CATEGORY_STYLES[booking.event.category] ?? CATEGORY_STYLES.other;
  const cancelled = booking.status === 'cancelled';
  const past = hasStarted(booking.event.startsAt);

  return (
    <li
      className={`flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:flex-row sm:items-center ${
        cancelled ? 'opacity-70' : ''
      }`}
    >
      <div
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${style.gradient} text-2xl`}
        aria-hidden
      >
        {style.icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-900">{booking.event.name}</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              cancelled ? 'bg-slate-100 text-slate-600' : past ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {cancelled ? 'Cancelled' : past ? 'Attended' : 'Confirmed'}
          </span>
        </div>
        <p className="truncate text-sm text-slate-500">
          {booking.event.venue} · {formatDateTime(booking.event.startsAt)}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Booked {formatDateTime(booking.bookedAt)}
          {booking.cancelledAt && ` · Cancelled ${formatDateTime(booking.cancelledAt)}`}
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
        <div className="text-right">
          <p className={`text-lg font-extrabold ${cancelled ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
            {formatPrice(booking.totalPrice)}
          </p>
          <p className="text-xs text-slate-500">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} × {formatPrice(booking.unitPrice)}
          </p>
        </div>
        {canCancelBooking(booking) && (
          <button
            type="button"
            onClick={() => onCancel(booking)}
            className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            Cancel
          </button>
        )}
      </div>
    </li>
  );
}
