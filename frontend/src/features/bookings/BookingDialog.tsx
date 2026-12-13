import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { bookTickets } from '../../api/bookings';
import { ApiError } from '../../api/client';
import type { EventItem } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/useToast';
import { formatEventDate } from '../../lib/dates';
import { getErrorMessage } from '../../lib/errors';
import { newIdempotencyKey } from '../../lib/idempotency';
import { formatPaise } from '../../lib/money';
import { bookingTotal, clampQuantity, maxTickets } from './quantity';

interface BookingDialogProps {
  event: EventItem;
  onClose: () => void;
}

const SEAT_LIMIT_ERRORS = ['SOLD_OUT', 'INSUFFICIENT_SEATS', 'EVENT_ALREADY_STARTED'];

export function BookingDialog({ event, onClose }: BookingDialogProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [seatCap, setSeatCap] = useState(() => maxTickets(event.seatsAvailable));
  const [quantity, setQuantity] = useState(1);

  // One key per quantity: retrying the same request can never double-book,
  // while a different quantity is a different request and gets its own key.
  const keyRef = useRef<{ tickets: number; key: string } | null>(null);
  const keyFor = (tickets: number): string => {
    if (keyRef.current?.tickets !== tickets) keyRef.current = { tickets, key: newIdempotencyKey() };
    return keyRef.current.key;
  };

  const booking = useMutation({
    mutationFn: () => bookTickets(event.id, quantity, keyFor(quantity)),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      showToast({
        message: `Booked ${created.tickets} ticket${created.tickets === 1 ? '' : 's'} for ${event.name}. Reference ${created.reference}.`,
      });
      onClose();
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.code === 'SOLD_OUT' || error.code === 'EVENT_ALREADY_STARTED') setSeatCap(0);
      if (error.code === 'INSUFFICIENT_SEATS') {
        const left = (error.details as { seatsAvailable?: number } | undefined)?.seatsAvailable;
        if (typeof left === 'number') {
          setSeatCap(left);
          setQuantity((current) => clampQuantity(current, left));
        }
      }
      if (SEAT_LIMIT_ERRORS.includes(error.code)) void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const bookable = seatCap > 0;

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-sm text-slate-600">
          <p>{event.venue}</p>
          <p>
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
          </p>
          <p className="mt-1 font-medium text-slate-900">{formatPaise(event.pricePaise)} per ticket</p>
        </div>

        {booking.isError && <ErrorBanner message={getErrorMessage(booking.error)} />}

        {bookable ? (
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                aria-label="Decrease tickets"
                disabled={quantity <= 1 || booking.isPending}
                onClick={() => setQuantity((q) => clampQuantity(q - 1, seatCap))}
              >
                −
              </Button>
              <output aria-label="Number of tickets" className="w-10 text-center text-lg font-semibold">
                {quantity}
              </output>
              <Button
                variant="secondary"
                aria-label="Increase tickets"
                disabled={quantity >= seatCap || booking.isPending}
                onClick={() => setQuantity((q) => clampQuantity(q + 1, seatCap))}
              >
                +
              </Button>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Total</p>
              <output aria-label="Total price" className="text-xl font-bold text-slate-900">
                {formatPaise(bookingTotal(event.pricePaise, quantity))}
              </output>
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">No seats are available right now.</p>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Not now
          </Button>
          <Button loading={booking.isPending} disabled={!bookable} onClick={() => booking.mutate()}>
            Confirm booking
          </Button>
        </div>
      </div>
    </Modal>
  );
}