import { apiRequest } from './client';
import type { EventItem, Paged } from './types';

export type EventSearchQuery = Record<string, string | number | undefined>;

export const searchEvents = (query: EventSearchQuery) =>
  apiRequest<Paged<EventItem>>('/events/search', { query });