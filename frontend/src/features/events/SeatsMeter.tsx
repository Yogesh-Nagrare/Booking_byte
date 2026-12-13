import type { EventItem } from '../../api/types';
import { isLowOnSeats } from './availability';

export function SeatsMeter({ event }: { event: Pick<EventItem, 'capacity' | 'seatsAvailable'> }) {
  const percentLeft = event.capacity > 0 ? Math.round((event.seatsAvailable / event.capacity) * 100) : 0;
  const soldOut = event.seatsAvailable === 0;
  const low = isLowOnSeats(event);
  const tone = soldOut ? 'bg-slate-400' : low ? 'bg-amber-500' : 'bg-emerald-500';
  const label = soldOut ? 'No seats left' : low ? `Only ${event.seatsAvailable} left!` : `${event.seatsAvailable} seats left`;

  return (
    <div>
      <div className="flex justify-between text-xs text-slate-600">
        <span className={low ? 'font-semibold text-amber-700' : ''}>{label}</span>
        <span>{event.capacity} total</span>
      </div>
      <div
        role="progressbar"
        aria-label="Seats remaining"
        aria-valuemin={0}
        aria-valuemax={event.capacity}
        aria-valuenow={event.seatsAvailable}
        className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percentLeft}%` }} />
      </div>
    </div>
  );
}