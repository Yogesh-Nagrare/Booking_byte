import type { EventCategory } from '../../api/types';
import { rupeesToPaise } from '../../lib/money';
import { CATEGORIES } from './categories';

export const PAGE_SIZE = 12;

export type SortOption = 'date' | 'price-asc' | 'price-desc' | 'distance';
export type EventView = 'list' | 'map';
const SORT_OPTIONS: SortOption[] = ['date', 'price-asc', 'price-desc', 'distance'];

/** Filter state as it lives in the URL. Prices are rupees (text); dates are YYYY-MM-DD. */
export interface EventFilterState {
  q: string;
  category: EventCategory | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
  lat: string;
  lng: string;
  radiusKm: string;
  sort: SortOption;
  view: EventView;
  page: number;
}

export const DEFAULT_FILTERS: EventFilterState = {
  q: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
  lat: '',
  lng: '',
  radiusKm: '',
  sort: 'date',
  view: 'list',
  page: 1,
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const date = (value: string | null): string => (value && DATE_ONLY.test(value) ? value : '');

const amount = (value: string | null): string => {
  if (value === null || value.trim() === '') return '';
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? String(n) : '';
};

const numberInRange = (value: string | null, min: number, max: number): string => {
  if (value === null || value.trim() === '') return '';
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? String(n) : '';
};

/** Reads filters from the URL, quietly dropping anything invalid. */
export function parseFilters(params: URLSearchParams): EventFilterState {
  const category = params.get('category') ?? '';
  const requestedSort = params.get('sort') ?? 'date';
  const page = Number(params.get('page'));

  // Coordinates only make sense as a valid pair.
  let lat = numberInRange(params.get('lat'), -90, 90);
  let lng = numberInRange(params.get('lng'), -180, 180);
  if (lat === '' || lng === '') {
    lat = '';
    lng = '';
  }
  const hasLocation = lat !== '';
  const sort = (SORT_OPTIONS as string[]).includes(requestedSort) ? (requestedSort as SortOption) : 'date';

  return {
    q: (params.get('q') ?? '').trim(),
    category: (CATEGORIES as string[]).includes(category) ? (category as EventCategory) : '',
    from: date(params.get('from')),
    to: date(params.get('to')),
    minPrice: amount(params.get('minPrice')),
    maxPrice: amount(params.get('maxPrice')),
    lat,
    lng,
    radiusKm: hasLocation ? numberInRange(params.get('radiusKm'), 0.1, 500) : '',
    sort: sort === 'distance' && !hasLocation ? 'date' : sort,
    view: params.get('view') === 'map' ? 'map' : 'list',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Query parameters for GET /api/events/search. */
export function toApiQuery(filters: EventFilterState): Record<string, string | number | undefined> {
  const hasLocation = filters.lat !== '' && filters.lng !== '';
  return {
    q: filters.q || undefined,
    category: filters.category || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    minPricePaise: filters.minPrice ? rupeesToPaise(Number(filters.minPrice)) : undefined,
    maxPricePaise: filters.maxPrice ? rupeesToPaise(Number(filters.maxPrice)) : undefined,
    lat: hasLocation ? filters.lat : undefined,
    lng: hasLocation ? filters.lng : undefined,
    radiusKm: hasLocation && filters.radiusKm ? filters.radiusKm : undefined,
    sort: filters.sort === 'date' ? 'date' : filters.sort === 'distance' ? 'distance' : 'price',
    order: filters.sort === 'price-desc' ? 'desc' : 'asc',
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
}

/** URL parameters for the filters. Defaults are left out to keep links short. */
export function toSearchParams(filters: EventFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category) params.set('category', filters.category);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.minPrice) params.set('minPrice', filters.minPrice);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
  if (filters.lat !== '' && filters.lng !== '') {
    params.set('lat', filters.lat);
    params.set('lng', filters.lng);
    if (filters.radiusKm) params.set('radiusKm', filters.radiusKm);
  }
  if (filters.sort !== 'date') params.set('sort', filters.sort);
  if (filters.view === 'map') params.set('view', 'map');
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}