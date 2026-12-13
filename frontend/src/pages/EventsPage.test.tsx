import { screen, waitFor } from '@testing-library/react';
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
  createdAt: '2029-01-01T00:00:00.000Z',
  updatedAt: '2029-01-01T00:00:00.000Z',
  ...over,
});

const paged = (items: unknown[], over: Record<string, unknown> = {}) => ({
  items,
  page: 1,
  pageSize: 12,
  total: items.length,
  totalPages: 1,
  ...over,
});

describe('EventsPage', () => {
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

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows a loading state while events are fetched', () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    renderEvents();
    expect(screen.getByRole('status', { name: /loading events/i })).toBeInTheDocument();
  });

  it('lists events with price, venue, seats left and the result count', async () => {
    respondWith(
      paged([
        event(),
        event({ id: 'e2', code: 'ANIME', name: 'Anime Fest', venue: 'Green Arena', pricePaise: 49900, seatsAvailable: 3 }),
      ]),
    );
    renderEvents();

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('Anime Fest')).toBeInTheDocument();
    expect(screen.getByText('Blue Hall')).toBeInTheDocument();
    expect(screen.getByText('Green Arena')).toBeInTheDocument();
    expect(screen.getByText('₹800')).toBeInTheDocument();
    expect(screen.getByText('₹499')).toBeInTheDocument();
    expect(screen.getByText('Only 3 left!')).toBeInTheDocument();
    expect(screen.getByText('2 events found')).toBeInTheDocument();
  });

  it('marks sold-out and started events', async () => {
    respondWith(
      paged([
        event({ name: 'Sold Show', seatsAvailable: 0 }),
        event({ id: 'e3', name: 'Old Show', startsAt: '2020-01-01T10:00:00.000Z' }),
      ]),
    );
    renderEvents();

    expect(await screen.findByText('Sold Show')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByText('Started')).toBeInTheDocument();
    expect(screen.getByText('No seats left')).toBeInTheDocument();
  });

  it('shows a friendly message when there are no events at all', async () => {
    respondWith(paged([]));
    renderEvents();
    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
  });

  it('offers to clear filters when a search has no results', async () => {
    const user = userEvent.setup();
    respondWith(paged([]));
    renderEvents('/events?q=zzz');

    expect(await screen.findByText(/no events match your filters/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    await waitFor(() => expect(lastUrl().searchParams.has('q')).toBe(false));
  });

  it('shows the API error and lets the user retry', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } }, 500));
    respondWith(paged([event()]));
    renderEvents();

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
  });

  it('reads filters from the URL, requests them and fills the form', async () => {
    respondWith(paged([event()]));
    renderEvents('/events?q=anime&category=SPORTS&minPrice=100&sort=price-desc&page=2');

    await screen.findByText('Jazz Night');
    const params = lastUrl().searchParams;
    expect(params.get('q')).toBe('anime');
    expect(params.get('category')).toBe('SPORTS');
    expect(params.get('minPricePaise')).toBe('10000');
    expect(params.get('sort')).toBe('price');
    expect(params.get('order')).toBe('desc');
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('12');
    expect(screen.getByLabelText('Search')).toHaveValue('anime');
    expect(screen.getByLabelText('Category')).toHaveValue('SPORTS');
  });

  it('applies the filters the user enters, back on page 1', async () => {
    const user = userEvent.setup();
    respondWith(paged([event()]));
    renderEvents('/events?page=3');
    await screen.findByText('Jazz Night');

    await user.type(screen.getByLabelText('Search'), 'jazz');
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
    await user.type(screen.getByLabelText('Min price (₹)'), '100');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => expect(lastUrl().searchParams.get('q')).toBe('jazz'));
    const params = lastUrl().searchParams;
    expect(params.get('category')).toBe('CONCERT');
    expect(params.get('minPricePaise')).toBe('10000');
    expect(params.get('page')).toBe('1');
  });

  it('resets all filters', async () => {
    const user = userEvent.setup();
    respondWith(paged([event()]));
    renderEvents('/events?q=anime');
    await screen.findByText('Jazz Night');

    await user.click(screen.getByRole('button', { name: /reset/i }));

    await waitFor(() => expect(lastUrl().searchParams.has('q')).toBe(false));
    expect(screen.getByLabelText('Search')).toHaveValue('');
  });

  it('paginates with Next and Previous', async () => {
    const user = userEvent.setup();
    respondWith(paged([event()], { total: 20, totalPages: 2 }));
    renderEvents();
    await screen.findByText('Jazz Night');

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(lastUrl().searchParams.get('page')).toBe('2'));
  });

  it('hides pagination when everything fits on one page', async () => {
    respondWith(paged([event()]));
    renderEvents();
    await screen.findByText('Jazz Night');
    expect(screen.queryByRole('navigation', { name: /pagination/i })).not.toBeInTheDocument();
  });
    it('opens the booking dialog from a card and closes it again', async () => {
    const user = userEvent.setup();
    respondWith(paged([event()]));
    renderEvents();
    await screen.findByText('Jazz Night');

    await user.click(screen.getByRole('button', { name: 'Book Jazz Night' }));
    expect(screen.getByRole('dialog', { name: 'Book Jazz Night' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /not now/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables Book for sold-out and started events', async () => {
    respondWith(
      paged([
        event({ id: 'e1', name: 'Open Show' }),
        event({ id: 'e2', name: 'Sold Show', seatsAvailable: 0 }),
        event({ id: 'e3', name: 'Old Show', startsAt: '2020-01-01T10:00:00.000Z' }),
      ]),
    );
    renderEvents();
    await screen.findByText('Open Show');

    expect(screen.getByRole('button', { name: 'Book Open Show' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Book Sold Show' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Book Old Show' })).toBeDisabled();
  });
});