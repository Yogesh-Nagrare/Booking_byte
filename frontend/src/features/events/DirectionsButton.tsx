import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { TextField } from '../../components/ui/TextField';
import { directionsUrl, fetchRoute, findPlace, formatDuration, type Point } from './directions';
import { hasCoordinates } from './maps';
import { RouteMap } from './RouteMap';

function DirectionsDialog({ name, venue, onClose }: { name: string; venue: Point; onClose: () => void }) {
  const [origin, setOrigin] = useState<Point | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const route = useQuery({
    queryKey: ['route', venue, origin],
    queryFn: () => fetchRoute(origin!, venue),
    enabled: origin !== null,
    retry: false,
  });

  const start = (point: Point) => {
    setError(null);
    setOrigin(point);
  };

  const useMyLocation = () => {
    setError(null);
    if (!navigator.geolocation) return setError('Your browser does not support location.');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => start({ lat: coords.latitude, lng: coords.longitude }),
      () => setError('Could not get your location. Type an address or tap the map instead.'),
      { timeout: 10_000, enableHighAccuracy: true },
    );
  };

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!address.trim()) return;
    setError(null);
    try {
      const point = await findPlace(address.trim());
      if (point) start(point);
      else setError('Could not find that place. Try adding the city name.');
    } catch {
      setError('Address search is unavailable. Tap the map instead.');
    }
  };

  return (
    <Modal title={`Directions to ${name}`} onClose={onClose}>
      <div className="max-h-[75vh] space-y-3 overflow-y-auto p-1">
        <form onSubmit={search} className="flex items-end gap-2">
          <div className="flex-1">
            <TextField label="Start address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <Button type="submit" variant="secondary">
            Find
          </Button>
        </form>
        <Button variant="secondary" onClick={useMyLocation}>
          Use my location
        </Button>
        <p className="text-sm text-slate-600">Or tap anywhere on the map to start from there.</p>

        <RouteMap venue={venue} origin={origin} path={route.data?.path} onPick={start} />

        <div aria-live="polite" className="text-sm font-semibold">
          {route.isFetching && <p>Finding route…</p>}
          {route.data && (
            <p>{`${route.data.distanceKm.toFixed(1)} km, about ${formatDuration(route.data.durationMin)} by car`}</p>
          )}
        </div>
        {(error || route.isError) && (
          <p role="alert" className="text-sm text-red-600">
            {error ?? 'Could not draw the route. Use Google Maps below.'}
          </p>
        )}
        <a
          href={directionsUrl(venue, origin)}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm font-semibold underline"
        >
          Navigate in Google Maps
        </a>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Per-event button. Renders nothing when the event has no coordinates. */
export function DirectionsButton({ event }: { event: EventItem }) {
  const [open, setOpen] = useState(false);
  if (!hasCoordinates(event)) return null;

  return (
    <>
      <Button
        variant="secondary"
        className="mt-2 w-fit"
        aria-label={`Map and directions to ${event.name}`}
        onClick={() => setOpen(true)}
      >
        Map &amp; directions
      </Button>
      {open && (
        <DirectionsDialog
          name={event.name}
          venue={{ lat: event.latitude, lng: event.longitude }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
