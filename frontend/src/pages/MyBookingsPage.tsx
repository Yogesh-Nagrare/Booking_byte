import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listMyBookings } from '../api/bookings';
import type { BookingWithEvent } from '../api/types';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { Pagination } from '../components/ui/Pagination';
import { BookingCard } from '../features/bookings/BookingCard';
import { CancelBookingDialog } from '../features/bookings/CancelBookingDialog';
import { getErrorMessage } from '../lib/errors';
import { parsePage } from '../lib/page';

const PAGE_SIZE = 10;

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));
  const [toCancel, setToCancel] = useState<BookingWithEvent | null>(null);

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['bookings', page],
    queryFn: () => listMyBookings(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const now = new Date();

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">My bookings</h1>
        <p className="mt-1 text-sm text-slate-600">Your most recent bookings first.</p>
      </header>

      <section aria-live="polite">
        {isPending ? (
          <div role="status" aria-label="Loading bookings" className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />
            ))}
          </div>
        ) : isError ? (
          <div className="space-y-3">
            <ErrorBanner message={getErrorMessage(error)} />
            <Button variant="secondary" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200">
            <p className="font-semibold text-slate-900">You haven't booked anything yet.</p>
            <p className="mt-1 text-sm text-slate-600">Find an event and grab your tickets.</p>
            <Link to="/events" className="mt-4 inline-block font-semibold text-indigo-600 hover:text-indigo-700">
              Browse events
            </Link>
          </div>
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : ''}>
            <div className="space-y-4">
              {data.items.map((booking) => (
                <BookingCard key={booking.id} booking={booking} now={now} onCancel={setToCancel} />
              ))}
            </div>
            <Pagination
              page={page}
              totalPages={data.totalPages}
              onChange={(next) => setSearchParams(next > 1 ? { page: String(next) } : {})}
            />
          </div>
        )}
      </section>

      {toCancel && <CancelBookingDialog booking={toCancel} onClose={() => setToCancel(null)} />}
    </div>
  );
}