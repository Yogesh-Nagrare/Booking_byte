import type { EventCategory, EventRecord } from './event.repository';

export type EventSort = 'date' | 'price';
export type SortOrder = 'asc' | 'desc';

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
}

export interface EventSearchCriteria extends EventFilters {
  /** Only events starting strictly after this instant (i.e. upcoming). */
  startsAfter: Date;
  sort: EventSort;
  order: SortOrder;
  page: number;
  pageSize: number;
}

export interface EventSearchResult {
  items: EventRecord[];
  total: number;
}

export interface EventQueryRepository {
  search(criteria: EventSearchCriteria): Promise<EventSearchResult>;
}