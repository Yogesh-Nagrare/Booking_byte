import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelBooking } from '../../api/bookings';
import type { BookingWithEvent } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/useToast';
import { getErrorMessage } from '../../lib/errors';

interface CancelBookingDialogProps {
  booking: BookingWithEvent;
  onClose: () => void;
}

export function CancelBookingDialog({ booking, onClose }: CancelBookingDialogProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    void queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const cancel = useMutation({
    mutationFn: () => cancelBooking(booking.id),
    onSuccess: () => {
      refresh();
      showToast({ message: `Booking ${booking.reference} cancelled.` });
      onClose();
    },
    onError: refresh, // e.g. already cancelled or event started: the list should now reflect reality
  });

  return (
    <Modal title="Cancel this booking?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          You are cancelling {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'} for{' '}
          <span className="font-medium text-slate-900">{booking.event.name}</span> ({booking.reference}). The seats go
          back on sale. This cannot be undone.
        </p>
        {cancel.isError && <ErrorBanner message={getErrorMessage(cancel.error)} />}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Keep booking
          </Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
            Yes, cancel booking
          </Button>
        </div>
      </div>
    </Modal>
  );
}