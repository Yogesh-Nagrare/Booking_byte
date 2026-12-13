import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EventItem } from '../api/types';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { Pagination } from '../components/ui/Pagination';
import { BookingDialog } from '../features/bookings/BookingDialog';
import { EventCard } from '../features/events/EventCard';
import { EventFilters } from '../features/events/EventFilters';
import { EventGridSkeleton } from '../features/events/EventGridSkeleton';
import { EventsMap } from '../features/events/EventsMap';
import { hasCoordinates, type Located } from '../features/events/maps';
import { parseFilters, toSearchParams, type EventFilterState } from '../features/events/search-params';
import { useEvents } from '../features/events/useEvents';
import { ViewToggle } from '../features/events/ViewToggle';
import { getErrorMessage } from '../lib/errors';

interface MapResultsProps {
  items: EventItem[];
  focusedId: string | null;
  onFocus: (id: string) => void;
  onBook: (event: EventItem) => void;
  now: Date;
}

function MapResults({ items, focusedId, onFocus, onBook, now }: MapResultsProps) {
  const located = items.filter((e): e is Located<EventItem> => hasCoordinates(e));
  const missing = items.length - located.length;
  const focused = items.find((e) => e.id === focusedId) ?? null;

  return (
    <div>
      {located.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-600 shadow-sm ring-1 ring-slate-200">
          No events on this page have a map location.
        </p>
      ) : (
        <EventsMap events={located} selectedId={focusedId} onSelect={(event) => onFocus(event.id)} />
      )}
      {located.length > 0 && missing > 0 && (
        <p className="mt-2 text-sm text-slate-600">
          {missing} {missing === 1 ? 'event has' : 'events have'} no map location and only{' '}
          {missing === 1 ? 'appears' : 'appear'} in list view.
        </p>
      )}
      {focused && (
        <section aria-label="Selected event" className="mt-4 max-w-md">
          <EventCard event={focused} now={now} onBook={onBook} />
        </section>
      )}
    </div>
  );
}

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const filters = parseFilters(searchParams);
  const { data, isPending, isError, error, refetch, isFetching } = useEvents(filters);

  const apply = (next: EventFilterState) => setSearchParams(toSearchParams(next));
  const hasFilters = Boolean(
    filters.q ||
      filters.category ||
      filters.from ||
      filters.to ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.lat ||
      filters.sort !== 'date',
  );
  const now = new Date();

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Upcoming events</h1>
        <p className="mt-1 text-sm text-slate-600">Find something worth showing up for.</p>
      </header>

      {/* Remounted when the URL changes so the form always mirrors it (e.g. after Reset). */}
      <EventFilters key={searchParams.toString()} value={filters} onApply={apply} onReset={() => setSearchParams({})} />

      <section aria-live="polite" className="mt-6">
        {isPending ? (
          <EventGridSkeleton />
        ) : isError ? (
          <div className="space-y-3">
            <ErrorBanner message={getErrorMessage(error)} />
            <Button variant="secondary" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200">
            <p className="font-semibold text-slate-900">
              {hasFilters ? 'No events match your filters.' : 'No upcoming events yet.'}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {hasFilters ? 'Try a different search or widen your filters.' : 'Check back soon.'}
            </p>
            {hasFilters && (
              <Button variant="secondary" className="mt-4" onClick={() => setSearchParams({})}>
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : ''}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">{`${data.total} ${data.total === 1 ? 'event' : 'events'} found`}</p>
              <ViewToggle value={filters.view} onChange={(view) => apply({ ...filters, view })} />
            </div>
            {filters.view === 'map' ? (
              <MapResults
                items={data.items}
                focusedId={focusedId}
                onFocus={setFocusedId}
                onBook={setSelectedEvent}
                now={now}
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((event) => (
                  <EventCard key={event.id} event={event} now={now} onBook={setSelectedEvent} />
                ))}
              </div>
            )}
            <Pagination page={filters.page} totalPages={data.totalPages} onChange={(page) => apply({ ...filters, page })} />
          </div>
        )}
      </section>

      {selectedEvent && <BookingDialog event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
    </div>
  );
}