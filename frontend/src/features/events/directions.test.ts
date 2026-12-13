import { describe, expect, it } from 'vitest';
import { directionsUrl, formatDuration } from './directions';

const venue = { lat: 21.095, lng: 78.978 };

describe('directionsUrl', () => {
  it('points Google Maps at the venue', () => {
    const url = new URL(directionsUrl(venue));
    expect(url.pathname).toBe('/maps/dir/');
    expect(url.searchParams.get('destination')).toBe('21.095,78.978');
    expect(url.searchParams.has('origin')).toBe(false);
  });

  it('includes the chosen start point', () => {
    const url = new URL(directionsUrl(venue, { lat: 21.15, lng: 79.09 }));
    expect(url.searchParams.get('origin')).toBe('21.15,79.09');
  });
});

describe('formatDuration', () => {
  it.each([
    [0.4, '1 min'],
    [25.4, '25 min'],
    [60, '1 h'],
    [135, '2 h 15 min'],
  ])('formats %s minutes as %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
