import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/utils';
import { EventsPage } from './EventsPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const event = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  code: 'JAZZ-1',
  name: 'Jazz Night',
  venue: 'Blue Hall',
  category: 'CONCERT',
  startsAt: '2030-03-10T18:00:00.000Z',
  pricePaise: 80000,
  capacity: 100,
  seatsAvailable: 60,
  address: null,
  latitude: null,
  longitude: null,
  createdAt: '2029-01-01T00:00:00.000Z',
  updatedAt: '2029-01-01T00:00:00.000Z',
  ...over,
});

const located = { address: 'Civil Lines, Nagpur', latitude: 21.1458, longitude: 79.0882 };

const paged = (items: unknown[]) => ({ items, page: 1, pageSize: 12, total: items.length, totalPages: 1 });

describe('EventsPage location features', () => {
  const fetchMock = vi.fn();
  const respondWith = (body: unknown) => fetchMock.mockImplementation(async () => json(body));
  const lastUrl = () => new URL(String(fetchMock.mock.calls.filter(([u]) => String(u).includes('/events/search')).at(-1)![0]));
  const renderEvents = (route = '/events') =>
    renderAt(
      <Routes>
        <Route path="/events" element={<EventsPage />} />
      </Routes>,
      route,
    );
  const stubGeolocation = (getCurrentPosition: (ok: (p: unknown) => void, fail: () => void) => void) =>
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  describe('event card', () => {
    it('shows the address, the distance and a Directions link', async () => {
      respondWith(paged([event({ ...located, distanceKm: 12.34 })]));
      renderEvents('/events?lat=21.1458&lng=79.0882');

      expect(await screen.findByText('Civil Lines, Nagpur')).toBeInTheDocument();
      expect(screen.getByText('12.3 km away')).toBeInTheDocument();
      const link = screen.getByRole('link', { name: 'Directions to Jazz Night' });
      expect(link).toHaveAttribute('href', expect.stringContaining('google.com/maps'));
      expect(link).toHaveAttribute('target', '_blank');
    });

    it('shows no Directions link for an event without a location', async () => {
      respondWith(paged([event()]));
      renderEvents();
      await screen.findByText('Jazz Night');
      expect(screen.queryByRole('link', { name: /directions/i })).not.toBeInTheDocument();
    });
  });

  describe('map view', () => {
    it('shows pins only for events with a location and says how many are missing', async () => {
      const user = userEvent.setup();
      respondWith(paged([event({ ...located }), event({ id: 'e2', code: 'OLD', name: 'Remote Talk' })]));
      renderEvents();
      await screen.findByText('Jazz Night');

      await user.click(screen.getByRole('button', { name: 'Map view' }));

      expect(await screen.findByTestId('events-map')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pin Jazz Night' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Pin Remote Talk' })).not.toBeInTheDocument();
      expect(screen.getByText('1 event has no map location and only appears in list view.')).toBeInTheDocument();
    });

    it('shows the selected event with its Book button when a pin is clicked', async () => {
      const user = userEvent.setup();
      respondWith(paged([event({ ...located })]));
      renderEvents('/events?view=map');

      await user.click(await screen.findByRole('button', { name: 'Pin Jazz Night' }));

      const selected = screen.getByRole('region', { name: 'Selected event' });
      expect(within(selected).getByText('Jazz Night')).toBeInTheDocument();
      await user.click(within(selected).getByRole('button', { name: 'Book Jazz Night' }));
      expect(screen.getByRole('dialog', { name: 'Book Jazz Night' })).toBeInTheDocument();
    });

    it('explains when no event on the page has a location', async () => {
      respondWith(paged([event()]));
      renderEvents('/events?view=map');
      expect(await screen.findByText('No events on this page have a map location.')).toBeInTheDocument();
    });

    it('switches back to the list view', async () => {
      const user = userEvent.setup();
      respondWith(paged([event({ ...located })]));
      renderEvents('/events?view=map');
      await screen.findByTestId('events-map');

      await user.click(screen.getByRole('button', { name: 'List view' }));

      expect(screen.queryByTestId('events-map')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Book Jazz Night' })).toBeInTheDocument();
    });
  });

  describe('near me', () => {
    it('searches near the browser location, nearest first, with the default radius', async () => {
      const user = userEvent.setup();
      stubGeolocation((ok) => ok({ coords: { latitude: 21.145812, longitude: 79.088211 } }));
      respondWith(paged([event()]));
      renderEvents();
      await screen.findByText('Jazz Night');

      await user.click(screen.getByRole('button', { name: 'Use my location' }));

      await waitFor(() => expect(lastUrl().searchParams.get('lat')).toBe('21.1458'));
      const params = lastUrl().searchParams;
      expect(params.get('lng')).toBe('79.0882');
      expect(params.get('radiusKm')).toBe('25');
      expect(params.get('sort')).toBe('distance');
      expect(params.get('order')).toBe('asc');
      expect(await screen.findByRole('button', { name: 'Clear location' })).toBeInTheDocument();
    });

    it('shows a message and does not search when location access is denied', async () => {
      const user = userEvent.setup();
      stubGeolocation((_ok, fail) => fail());
      respondWith(paged([event()]));
      renderEvents();
      await screen.findByText('Jazz Night');

      await user.click(screen.getByRole('button', { name: 'Use my location' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not get your location');
      expect(lastUrl().searchParams.has('lat')).toBe(false);
    });

    it('explains when the browser has no location support', async () => {
      const user = userEvent.setup();
      respondWith(paged([event()]));
      renderEvents();
      await screen.findByText('Jazz Night');

      await user.click(screen.getByRole('button', { name: 'Use my location' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Your browser does not support location.');
    });

    it('reads the location from the URL and lets the user change the radius', async () => {
      const user = userEvent.setup();
      respondWith(paged([event()]));
      renderEvents('/events?lat=21.1458&lng=79.0882&radiusKm=50&sort=distance');
      await screen.findByText('Jazz Night');

      expect(lastUrl().searchParams.get('radiusKm')).toBe('50');
      expect(screen.getByLabelText('Radius (km)')).toHaveValue('50');

      await user.selectOptions(screen.getByLabelText('Radius (km)'), '100');
      await user.click(screen.getByRole('button', { name: 'Apply filters' }));

      await waitFor(() => expect(lastUrl().searchParams.get('radiusKm')).toBe('100'));
    });

    it('clears the location and falls back to date sorting', async () => {
      const user = userEvent.setup();
      respondWith(paged([event()]));
      renderEvents('/events?lat=21.1458&lng=79.0882&radiusKm=50&sort=distance');
      await screen.findByText('Jazz Night');

      await user.click(screen.getByRole('button', { name: 'Clear location' }));

      await waitFor(() => expect(lastUrl().searchParams.has('lat')).toBe(false));
      expect(lastUrl().searchParams.get('sort')).toBe('date');
    });
  });
});