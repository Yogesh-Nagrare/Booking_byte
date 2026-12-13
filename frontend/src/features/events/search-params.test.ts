import { describe, it, expect } from 'vitest';
import { DEFAULT_FILTERS, PAGE_SIZE, parseFilters, toApiQuery, toSearchParams } from './search-params';

describe('parseFilters', () => {
  it('uses defaults for an empty query string', () => {
    expect(parseFilters(new URLSearchParams())).toEqual(DEFAULT_FILTERS);
  });

  it('reads every supported field', () => {
    const params = new URLSearchParams(
      'q=jazz&category=CONCERT&from=2030-01-01&to=2030-02-01&minPrice=100&maxPrice=500.5' +
        '&lat=21.1458&lng=79.0882&radiusKm=50&sort=distance&view=map&page=3',
    );
    expect(parseFilters(params)).toEqual({
      q: 'jazz',
      category: 'CONCERT',
      from: '2030-01-01',
      to: '2030-02-01',
      minPrice: '100',
      maxPrice: '500.5',
      lat: '21.1458',
      lng: '79.0882',
      radiusKm: '50',
      sort: 'distance',
      view: 'map',
      page: 3,
    });
  });

  it('ignores invalid values instead of failing', () => {
    const params = new URLSearchParams(
      'category=MUSIC&from=tomorrow&minPrice=-5&maxPrice=abc&sort=popularity&page=0&view=globe&lat=95&lng=79&radiusKm=7',
    );
    expect(parseFilters(params)).toEqual(DEFAULT_FILTERS);
  });

  it('trims the search text', () => {
    expect(parseFilters(new URLSearchParams('q=%20jazz%20')).q).toBe('jazz');
  });

  it.each(['lat=21.1', 'lng=79', 'lat=21.1&lng='])('needs both coordinates (%s)', (qs) => {
    const filters = parseFilters(new URLSearchParams(qs));
    expect(filters.lat).toBe('');
    expect(filters.lng).toBe('');
  });

  it('accepts a coordinate of zero', () => {
    const filters = parseFilters(new URLSearchParams('lat=0&lng=0'));
    expect(filters).toMatchObject({ lat: '0', lng: '0' });
  });

  it.each(['radiusKm=501', 'radiusKm=0', 'radiusKm=abc'])('drops an invalid radius (%s)', (radius) => {
    expect(parseFilters(new URLSearchParams(`lat=21&lng=79&${radius}`)).radiusKm).toBe('');
  });

  it('ignores a radius without a location', () => {
    expect(parseFilters(new URLSearchParams('radiusKm=50')).radiusKm).toBe('');
  });

  it('falls back to date sorting when distance sorting has no location', () => {
    expect(parseFilters(new URLSearchParams('sort=distance')).sort).toBe('date');
  });
});

describe('toApiQuery', () => {
  it('converts rupees to paise and always sends paging', () => {
    const query = toApiQuery({ ...DEFAULT_FILTERS, minPrice: '100', maxPrice: '500.5', page: 2 });
    expect(query).toMatchObject({ minPricePaise: 10000, maxPricePaise: 50050, page: 2, pageSize: PAGE_SIZE });
  });

  it('omits empty filters', () => {
    const query = toApiQuery(DEFAULT_FILTERS);
    expect(query.q).toBeUndefined();
    expect(query.category).toBeUndefined();
    expect(query.from).toBeUndefined();
    expect(query.minPricePaise).toBeUndefined();
    expect(query.lat).toBeUndefined();
    expect(query.lng).toBeUndefined();
    expect(query.radiusKm).toBeUndefined();
  });

  it('keeps a minimum price of zero', () => {
    expect(toApiQuery({ ...DEFAULT_FILTERS, minPrice: '0' }).minPricePaise).toBe(0);
  });

  it.each([
    ['date', 'date', 'asc'],
    ['price-asc', 'price', 'asc'],
    ['price-desc', 'price', 'desc'],
  ] as const)('maps sort option %s to sort=%s order=%s', (option, sort, order) => {
    expect(toApiQuery({ ...DEFAULT_FILTERS, sort: option })).toMatchObject({ sort, order });
  });

  it('sends the location, radius and nearest-first sorting', () => {
    const query = toApiQuery({
      ...DEFAULT_FILTERS,
      lat: '21.1458',
      lng: '79.0882',
      radiusKm: '50',
      sort: 'distance',
    });
    expect(query).toMatchObject({ lat: '21.1458', lng: '79.0882', radiusKm: '50', sort: 'distance', order: 'asc' });
  });

  it('lets the API pick the default radius when none is chosen', () => {
    const query = toApiQuery({ ...DEFAULT_FILTERS, lat: '21.1458', lng: '79.0882' });
    expect(query.radiusKm).toBeUndefined();
  });

  it('never sends a radius without a location', () => {
    expect(toApiQuery({ ...DEFAULT_FILTERS, radiusKm: '50' }).radiusKm).toBeUndefined();
  });
});

describe('toSearchParams', () => {
  it('omits default values', () => {
    expect(toSearchParams(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('round-trips through parseFilters', () => {
    const state = {
      ...DEFAULT_FILTERS,
      q: 'anime',
      category: 'FESTIVAL' as const,
      minPrice: '200',
      lat: '21.1458',
      lng: '79.0882',
      radiusKm: '100',
      sort: 'distance' as const,
      view: 'map' as const,
      page: 4,
    };
    expect(parseFilters(toSearchParams(state))).toEqual(state);
  });

  it('keeps the list view out of the URL', () => {
    expect(toSearchParams({ ...DEFAULT_FILTERS, view: 'list' }).has('view')).toBe(false);
  });
});