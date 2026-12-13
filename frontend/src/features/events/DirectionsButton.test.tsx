import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../api/types';
import { renderAt } from '../../test/utils';
import { DirectionsButton } from './DirectionsButton';

// jsdom cannot render Leaflet, so the map is a single "tap" button.
vi.mock('./RouteMap', async () => {
  const { createElement } = await import('react');
  return {
    RouteMap: ({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) =>
      createElement('button', { onClick: () => onPick({ lat: 21.15, lng: 79.09 }) }, 'Tap map'),
  };
});

const event = { id: 'e1', name: 'TechFest', venue: 'YCCE', address: null, latitude: 21.095, longitude: 78.978 } as EventItem;
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
const route = { routes: [{ distance: 14200, duration: 1500, geometry: { coordinates: [[79.09, 21.15], [78.978, 21.095]] } }] };

describe('DirectionsButton', () => {
  const fetchMock = vi.fn();
  const open = async () => {
    const user = userEvent.setup();
    renderAt(<DirectionsButton event={event} />);
    await user.click(screen.getByRole('button', { name: 'Map and directions to TechFest' }));
    return user;
  };

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders nothing for an event without a location', () => {
    renderAt(<DirectionsButton event={{ ...event, latitude: null, longitude: null }} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the route from a point tapped on the map', async () => {
    fetchMock.mockImplementation(async () => json(route));
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Tap map' }));
    expect(await screen.findByText('14.2 km, about 25 min by car')).toBeInTheDocument();
  });

  it('finds a typed start address and then routes from it', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      json(String(url).includes('nominatim') ? [{ lat: '21.15', lon: '79.09' }] : route),
    );
    const user = await open();
    await user.type(screen.getByLabelText('Start address'), 'Sitabuldi');
    await user.click(screen.getByRole('button', { name: 'Find' }));
    expect(await screen.findByText('14.2 km, about 25 min by car')).toBeInTheDocument();
  });

  it('says so when the address is not found', async () => {
    fetchMock.mockImplementation(async () => json([]));
    const user = await open();
    await user.type(screen.getByLabelText('Start address'), 'zzzz');
    await user.click(screen.getByRole('button', { name: 'Find' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not find that place');
  });
});
