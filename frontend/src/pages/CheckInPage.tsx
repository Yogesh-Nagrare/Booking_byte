import { useMutation } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { TextField } from '../components/ui/TextField';
import { getErrorMessage } from '../lib/errors';

interface CheckInResult {
  reference: string;
  tickets: number;
  eventName: string;
}

export function CheckInPage() {
  const [reference, setReference] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const done = useRef(false);
  const verify = useMutation({
    mutationFn: (code: string) => apiRequest<CheckInResult>('/checkin', { method: 'POST', body: { reference: code } }),
  });
  const { mutate } = verify;

  useEffect(() => {
    if (!scanning) return;
    done.current = false;
    const scanner = new Html5Qrcode('qr-reader');
    const started = scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: 220 },
      (text) => {
        if (done.current) return; // the camera reports the same code many times
        done.current = true;
        setScanning(false);
        mutate(text);
      },
      undefined,
    );
    started.catch(() => {
      setScanning(false);
      setCameraError('Could not open the camera. Type the reference instead.');
    });
    return () => {
      void started.then(() => scanner.stop()).catch(() => {});
    };
  }, [scanning, mutate]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (reference.trim()) mutate(reference.trim());
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Ticket check-in</h1>
      <Button
        onClick={() => {
          verify.reset();
          setCameraError(null);
          setScanning((on) => !on);
        }}
      >
        {scanning ? 'Stop camera' : 'Scan QR code'}
      </Button>
      {scanning && <div id="qr-reader" />}
      {cameraError && <ErrorBanner message={cameraError} />}
      <form onSubmit={submit} className="flex items-end gap-2">
        <div className="flex-1">
          <TextField label="Booking reference" value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <Button type="submit" loading={verify.isPending}>
          Verify
        </Button>
      </form>
      {verify.isError && <ErrorBanner message={getErrorMessage(verify.error)} />}
      {verify.data && (
        <div role="status" className="rounded-2xl bg-emerald-100 p-4 text-emerald-900">
          <p className="font-bold">{`Admit ${verify.data.tickets} ${verify.data.tickets === 1 ? 'person' : 'people'}: ${verify.data.eventName}`}</p>
          <p className="font-mono text-sm">{verify.data.reference}</p>
        </div>
      )}
    </div>
  );
}
