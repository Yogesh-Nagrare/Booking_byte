import type { EventCategory, EventRecord } from './event.repository';

export type EventSort = 'date' | 'price' | 'distance';
export type SortOrder = 'asc' | 'desc';

export interface NearPoint {
  lat: number;
  lng: number;
  radiusKm: number;
}

export interface EventFilters {
  /** Free text: matches name, venue or code. */
  q?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  /** Inclusive bounds on the start time. */
  from?: Date;
  to?: Date;
  /** Inclusive bounds on the ticket price, in paise. */
  minPricePaise?: number;
  maxPricePaise?: number;
  /** Only events with coordinates within radiusKm of this point. */
  near?: NearPoint;
}

export interface EventSearchCriteria extends EventFilters {
  /** Only events starting strictly after this instant (i.e. upcoming). */
  startsAfter: Date;
  sort: EventSort;
  order: SortOrder;
  page: number;
  pageSize: number;
}

/** An event in search results. distanceKm is present only for location searches. */
export interface EventSearchItem extends EventRecord {
  distanceKm?: number;
}

export interface EventSearchResult {
  items: EventSearchItem[];
  total: number;
}

export interface EventQueryRepository {
  search(criteria: EventSearchCriteria): Promise<EventSearchResult>;
}