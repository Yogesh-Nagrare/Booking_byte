import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import type { EventItem } from '../api/types';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { formatEventDate } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { formatPaise } from '../lib/money';
import { useAuth } from '../features/auth/useAuth';
import { DirectionsButton } from '../features/events/DirectionsButton';
import { DetailsForm, useEventDetails } from '../features/events/EventDetailsButton';
import { LevelPath } from '../features/events/LevelPath';
import '../features/events/details.css';

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState(false);

  const event = useQuery({
    queryKey: ['event', id],
    queryFn: () => apiRequest<EventItem>(`/events/${id}`),
  });
  const details = useEventDetails(id);

  if (event.isError) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorBanner message={getErrorMessage(event.error)} />
        <Link to="/events" className="mt-4 inline-block font-semibold underline">
          ← Back to events
        </Link>
      </main>
    );
  }
  if (!event.data) {
    return <main className="mx-auto max-w-4xl p-6">Loading…</main>;
  }

  const e = event.data;
  return (
    <main className="details mx-auto max-w-4xl space-y-6 p-6">
      <Link to="/events" className="inline-block font-semibold underline">
        ← Back to events
      </Link>

      {details.data?.imageUrl && (
        <img
          src={details.data.imageUrl}
          alt={e.name}
          className="h-64 w-full rounded-lg border border-slate-900 object-cover sm:h-80"
        />
      )}

      <header>
        <h1>{e.name}</h1>
        <p className="mt-2 text-slate-600">
          {e.venue}
          {e.address ? `, ${e.address}` : ''}
        </p>
        <p className="text-slate-600">
          <time dateTime={e.startsAt}>{formatEventDate(e.startsAt)}</time> · {formatPaise(e.pricePaise)} per ticket ·{' '}
          {e.seatsAvailable} seats left
        </p>
        <DirectionsButton event={e} />
      </header>

      {details.isError && <ErrorBanner message={getErrorMessage(details.error)} />}

      {details.data && editing ? (
        <DetailsForm eventId={id} initial={details.data} onDone={() => setEditing(false)} />
      ) : (
        details.data && (
          <>
            <section>
              <h2>About this event</h2>
              <p className="mt-2 whitespace-pre-line">{details.data.description || 'No description yet.'}</p>
            </section>
            {details.data.days.length > 0 && (
              <section>
                <h2>Schedule</h2>
                <LevelPath days={details.data.days} />
              </section>
            )}
            {isAdmin && (
              <button type="button" className="underline" onClick={() => setEditing(true)}>
                Edit details
              </button>
            )}
          </>
        )
      )}
    </main>
  );
}