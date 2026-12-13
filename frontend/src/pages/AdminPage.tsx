import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { searchEvents } from '../api/events';
import type { EventItem } from '../api/types';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { Pagination } from '../components/ui/Pagination';
import { AddSeatsDialog, DeleteEventDialog, EventFormDialog } from '../features/admin/AdminDialogs';
import { formatEventDate } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { formatPaise } from '../lib/money';

type Dialog = { kind: 'create' } | { kind: 'edit' | 'seats' | 'delete'; event: EventItem };

export function AdminPage() {
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['events', 'admin', page],
    queryFn: () => searchEvents({ page, pageSize: 20 }),
  });
  const close = () => setDialog(null);

  return (
    <div>
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Manage events</h1>
        <Button onClick={() => setDialog({ kind: 'create' })}>Add event</Button>
      </header>

      {isPending && <p role="status">Loading events…</p>}
      {isError && <ErrorBanner message={getErrorMessage(error)} />}
      {data?.items.length === 0 && <p className="text-slate-600">No upcoming events. Add one to get started.</p>}

      <ul className="space-y-3">
        {data?.items.map((event) => (
          <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <div>
              <h2 className="font-semibold">{event.name}</h2>
              <p className="text-sm text-slate-600">{event.code}, {event.venue}, {formatEventDate(event.startsAt)}</p>
              <p className="text-sm text-slate-600">
                {formatPaise(event.pricePaise)} per ticket, {event.seatsAvailable} of {event.capacity} seats left
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" aria-label={`Edit ${event.name}`} onClick={() => setDialog({ kind: 'edit', event })}>Edit</Button>
              <Button variant="secondary" aria-label={`Add seats to ${event.name}`} onClick={() => setDialog({ kind: 'seats', event })}>Add seats</Button>
              <Button variant="danger" aria-label={`Delete ${event.name}`} onClick={() => setDialog({ kind: 'delete', event })}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />}

      {dialog?.kind === 'create' && <EventFormDialog onClose={close} />}
      {dialog?.kind === 'edit' && <EventFormDialog event={dialog.event} onClose={close} />}
      {dialog?.kind === 'seats' && <AddSeatsDialog event={dialog.event} onClose={close} />}
      {dialog?.kind === 'delete' && <DeleteEventDialog event={dialog.event} onClose={close} />}
    </div>
  );
}