import QRCode from 'qrcode';
import { useState } from 'react';
import type { BookingWithEvent } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

export function BookingQr({ booking }: { booking: BookingWithEvent }) {
  const [image, setImage] = useState<string | null>(null);
  if (booking.status !== 'CONFIRMED') return null;
  if (booking.checkedInAt) return <p className="mt-4 text-sm font-semibold">Checked in</p>;

  return (
    <div className="mt-4">
      <Button variant="secondary" onClick={async () => setImage(await QRCode.toDataURL(booking.reference, { width: 280 }))}>
        Show QR ticket
      </Button>
      {image && (
        <Modal title={booking.event.name} onClose={() => setImage(null)}>
          <img src={image} alt={`QR code for booking ${booking.reference}`} className="mx-auto" />
          <p className="text-center font-mono">{booking.reference}</p>
          <p className="text-center text-sm">
            Admits {booking.tickets} {booking.tickets === 1 ? 'person' : 'people'}
          </p>
          <Button variant="secondary" className="mt-3 w-full" onClick={() => setImage(null)}>
            Close
          </Button>
        </Modal>
      )}
    </div>
  );
}
