import { BookingQr } from './BookingQr';
import type { BookingWithEvent } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { formatEventDate } from '../../lib/dates';
import { formatPaise } from '../../lib/money';
import { categoryLabel } from '../events/categories';
import { getBookingBadge, type BookingBadge } from './booking-status';

const badge: Record<BookingBadge, { label: string; className: string }> = {
  confirmed: { label: 'Confirmed', className: 'bg-emerald-100 text-emerald-700' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-200 text-slate-700' },
  completed: { label: 'Completed', className: 'bg-sky-100 text-sky-700' },
};

interface BookingCardProps {
  booking: BookingWithEvent;
  onCancel: (booking: BookingWithEvent) => void;
  now?: Date;
}

export function BookingCard({ booking, onCancel, now = new Date() }: BookingCardProps) {
  const status = badge[getBookingBadge(booking, now)];

  return (
    <article className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            {categoryLabel(booking.event.category)}
          </p>
          <h2 className="text-lg font-semibold text-slate-900">{booking.event.name}</h2>
          <p className="text-sm text-slate-600">{booking.event.venue}</p>
          <p className="text-sm text-slate-600">
            <time dateTime={booking.event.startsAt}>{formatEventDate(booking.event.startsAt)}</time>
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>{status.label}</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-slate-500">Reference</dt>
          <dd className="font-mono font-medium text-slate-900">{booking.reference}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Tickets</dt>
          <dd className="font-medium text-slate-900">{booking.tickets}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Total</dt>
          <dd className="font-medium text-slate-900">{formatPaise(booking.totalPricePaise)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Booked on</dt>
          <dd className="font-medium text-slate-900">{formatEventDate(booking.bookedAt)}</dd>
        </div>
      </dl>

      <BookingQr booking={booking} />
      {booking.canCancel && !booking.checkedInAt && (
        <div className="mt-4 flex justify-end">
          <Button variant="danger" aria-label={`Cancel booking ${booking.reference}`} onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        </div>
      )}
    </article>
  );
}