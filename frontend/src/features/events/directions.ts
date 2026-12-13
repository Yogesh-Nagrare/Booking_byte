export interface Point {
  lat: number;
  lng: number;
}

export interface Route {
  distanceKm: number;
  durationMin: number;
  path: [number, number][];
}

/** Google Maps link for turn-by-turn navigation, bus and walking. */
export function directionsUrl(venue: Point, origin?: Point | null): string {
  const params = new URLSearchParams({ api: '1', destination: `${venue.lat},${venue.lng}` });
  if (origin) params.set('origin', `${origin.lat},${origin.lng}`);
  return `https://www.google.com/maps/dir/?${params}`;
}

export function formatDuration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return (await response.json()) as T;
}

/** Address search with OpenStreetMap Nominatim (free; call only on submit, not per keystroke). */
export async function findPlace(query: string): Promise<Point | null> {
  const params = new URLSearchParams({ format: 'json', limit: '1', countrycodes: 'in', q: query });
  const [hit] = await getJson<{ lat: string; lon: string }[]>(
    `https://nominatim.openstreetmap.org/search?${params}`,
  );
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
}

/** Driving route from the public OSRM demo server. */
export async function fetchRoute(from: Point, to: Point): Promise<Route> {
  const data = await getJson<{
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  }>(
    `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`,
  );
  const route = data.routes?.[0];
  if (!route) throw new Error('No route found');
  return {
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
    path: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
  };
}
