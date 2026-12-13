import type { EventItem } from '../../api/types';

export type Located<T> = T & { latitude: number; longitude: number };

/** True only when both coordinates are real numbers (zero is a valid coordinate). */
export function hasCoordinates<T extends { latitude?: number | null; longitude?: number | null }>(
  event: T,
): event is Located<T> {
  return typeof event.latitude === 'number' && typeof event.longitude === 'number';
}

export function googleMapsUrl(event: Pick<EventItem, 'venue' | 'address' | 'latitude' | 'longitude'>): string {
  const query = hasCoordinates(event)
    ? `${event.latitude},${event.longitude}`
    : [event.venue, event.address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}