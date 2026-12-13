import type { EventCategory } from '../../api/types';
import { rupeesToPaise } from '../../lib/money';
import { CATEGORIES } from './categories';

export const PAGE_SIZE = 12;

export type SortOption = 'date' | 'price-asc' | 'price-desc';
const SORT_OPTIONS: SortOption[] = ['date', 'price-asc', 'price-desc'];

/** Filter state as it lives in the URL. Prices are rupees (text); dates are YYYY-MM-DD. */
export interface EventFilterState {
  q: string;
  category: EventCategory | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
  sort: SortOption;
  page: number;
}

export const DEFAULT_FILTERS: EventFilterState = {
  q: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
  sort: 'date',
  page: 1,
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const date = (value: string | null): string => (value && DATE_ONLY.test(value) ? value : '');

const amount = (value: string | null): string => {
  if (value === null || value.trim() === '') return '';
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? String(n) : '';
};

/** Reads filters from the URL, quietly dropping anything invalid. */
export function parseFilters(params: URLSearchParams): EventFilterState {
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? 'date';
  const page = Number(params.get('page'));

  return {
    q: (params.get('q') ?? '').trim(),
    category: (CATEGORIES as string[]).includes(category) ? (category as EventCategory) : '',
    from: date(params.get('from')),
    to: date(params.get('to')),
    minPrice: amount(params.get('minPrice')),
    maxPrice: amount(params.get('maxPrice')),
    sort: (SORT_OPTIONS as string[]).includes(sort) ? (sort as SortOption) : 'date',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Query parameters for GET /api/events/search. */
export function toApiQuery(filters: EventFilterState): Record<string, string | number | undefined> {
  return {
    q: filters.q || undefined,
    category: filters.category || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    minPricePaise: filters.minPrice ? rupeesToPaise(Number(filters.minPrice)) : undefined,
    maxPricePaise: filters.maxPrice ? rupeesToPaise(Number(filters.maxPrice)) : undefined,
    sort: filters.sort === 'date' ? 'date' : 'price',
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
  if (filters.sort !== 'date') params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}