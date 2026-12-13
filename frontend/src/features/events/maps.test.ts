import { describe, expect, it } from 'vitest';
import { formatDistance, googleMapsUrl, hasCoordinates } from './maps';

describe('hasCoordinates', () => {
  it('is true when both coordinates are numbers, including zero', () => {
    expect(hasCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
  });

  it.each([
    [null, null],
    [21.1, null],
    [null, 79.1],
    [undefined, undefined],
  ])('is false for latitude %s and longitude %s', (latitude, longitude) => {
    expect(hasCoordinates({ latitude, longitude })).toBe(false);
  });
});

describe('googleMapsUrl', () => {
  it('uses the coordinates when present', () => {
    const url = new URL(
      googleMapsUrl({ venue: 'Blue Hall', address: 'Civil Lines', latitude: 21.1458, longitude: 79.0882 }),
    );
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/search/');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('query')).toBe('21.1458,79.0882');
  });

  it('falls back to venue and address', () => {
    const url = new URL(
      googleMapsUrl({ venue: 'Blue Hall', address: 'Civil Lines, Nagpur', latitude: null, longitude: null }),
    );
    expect(url.searchParams.get('query')).toBe('Blue Hall, Civil Lines, Nagpur');
  });

  it('falls back to the venue alone', () => {
    const url = new URL(googleMapsUrl({ venue: 'Blue Hall', address: null, latitude: null, longitude: null }));
    expect(url.searchParams.get('query')).toBe('Blue Hall');
  });
});

describe('formatDistance', () => {
  it.each([
    [0.43, '430 m'],
    [0.999, '999 m'],
    [1, '1.0 km'],
    [12.34, '12.3 km'],
    [250, '250.0 km'],
  ])('formats %s km as %s', (km, expected) => {
    expect(formatDistance(km)).toBe(expected);
  });
});