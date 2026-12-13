import { useState, type MouseEvent } from 'react';
import type { EventItem } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { formatEventDate } from '../../lib/dates';
import { formatPaise } from '../../lib/money';
import { getAvailability } from './availability';
import { categoryLabel, categoryStyles } from './categories';
import { DirectionsButton } from './DirectionsButton';
import { EventDetailsButton, useEventDetails } from './EventDetailsButton';
import { formatDistance, googleMapsUrl, hasCoordinates } from './maps';
import { SeatsMeter } from './SeatsMeter';

interface EventCardProps {
  event: EventItem;
  /** When provided, the card shows a Book button (disabled if sold out or started). */
  onBook?: (event: EventItem) => void;
  now?: Date;
}

function CardCover({ eventId }: { eventId: string }) {
  const { data } = useEventDetails(eventId);
  const [failed, setFailed] = useState(false);
  if (!data?.imageUrl || failed) return null;
  return (
    <img
      src={data.imageUrl}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="mb-3 h-40 w-full rounded-md border border-slate-900 object-cover"
    />
  );
}

export function EventCard({ event, onBook, now = new Date() }: EventCardProps) {
  const availability = getAvailability(event, now);
  const canShowDirections = hasCoordinates(event) || Boolean(event.address);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const openFromCard = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // Ignore clicks from portals (popups) and from buttons/links inside the card.
    if (!e.currentTarget.contains(target)) return;
    if (target.closest('a, button, input, select, textarea')) return;
    setDetailsOpen(true);
  };

  return (
    <article
      onClick={openFromCard}
      className="flex cursor-pointer flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md"
    >
      <CardCover eventId={event.id} />

      <div className="flex items-start justify-between gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${categoryStyles[event.category]}`}>
          {categoryLabel(event.category)}
        </span>
        {availability === 'sold_out' && (
          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-white">Sold out</span>
        )}
        {availability === 'started' && (
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">Started</span>
        )}
      </div>

      <h2 className="mt-3 text-lg font-semibold leading-snug text-slate-900">{event.name}</h2>
      <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
      {event.address && <p className="text-sm text-slate-600">{event.address}</p>}
      {event.distanceKm !== undefined && (
        <p className="text-sm font-medium text-indigo-700">{formatDistance(event.distanceKm)} away</p>
      )}
      <p className="text-sm text-slate-600">
        <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
      </p>
      <DirectionsButton event={event} />
      {canShowDirections && (
        <a
          href={googleMapsUrl(event)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Directions to ${event.name}`}
          className="mt-1 w-fit text-sm font-semibold text-indigo-600 underline hover:text-indigo-700"
        >
          Directions
        </a>
      )}

      <div className="mt-4">
        <EventDetailsButton event={event} open={detailsOpen} onOpenChange={setDetailsOpen} />
        <SeatsMeter event={event} />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-lg font-bold text-slate-900">
          {formatPaise(event.pricePaise)} <span className="text-xs font-normal text-slate-500">per ticket</span>
        </p>
        {onBook && (
          <Button aria-label={`Book ${event.name}`} disabled={availability !== 'available'} onClick={() => onBook(event)}>
            Book
          </Button>
        )}
      </div>
    </article>
  );
}