import { apiRequest } from './client';
import type { EventItem, Paged } from './types';

export type EventSearchQuery = Record<string, string | number | undefined>;

export const searchEvents = (query: EventSearchQuery) =>
  apiRequest<Paged<EventItem>>('/events/search', { query });

export type EventPayload = Pick<
  EventItem,
  'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'pricePaise' | 'address' | 'latitude' | 'longitude'
>;
export const createEvent = (body: EventPayload & { capacity: number }) =>
  apiRequest<EventItem>('/events', { method: 'POST', body });
export const updateEvent = (id: string, body: EventPayload) =>
  apiRequest<EventItem>(`/events/${id}`, { method: 'PUT', body });
export const deleteEvent = (id: string) => apiRequest<void>(`/events/${id}`, { method: 'DELETE' });
export const addSeats = (id: string, seats: number) =>
  apiRequest<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } });