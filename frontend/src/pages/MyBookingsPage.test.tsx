import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/utils';
import { MyBookingsPage } from './MyBookingsPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const booking = (over: Record<string, unknown> = {}) => ({
  id: 'b1',
  reference: 'BK-AAAA111111',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPricePaise: 50000,
  totalPricePaise: 100000,
  status: 'CONFIRMED',
  bookedAt: '2029-01-01T00:00:00.000Z',
  cancelledAt: null,
  canCancel: true,
  event: {
    id: 'e1',
    code: 'JAZZ-1',
    name: 'Jazz Night',
    venue: 'Blue Hall',
    category: 'CONCERT',
    startsAt: '2030-03-10T18:00:00.000Z',
  },
  ...over,
});

const paged = (items: unknown[], over: Record<string, unknown> = {}) => ({
  items,
  page: 1,
  pageSize: 10,
  total: items.length,
  totalPages: 1,
  ...over,
});

describe('MyBookingsPage', () => {
  const fetchMock = vi.fn();
  let current: unknown;

  const respond = (handler: (url: URL, init?: RequestInit) => Response | Promise<Response>) =>
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) =>
      handler(new URL(String(input)), init),
    );
  const lastListUrl = () =>
    new URL(String(fetchMock.mock.calls.filter(([u]) => String(u).includes('/bookings/me')).at(-1)![0]));
  const renderPage = (route = '/bookings') =>
    renderAt(
      <Routes>
        <Route path="/bookings" element={<MyBookingsPage />} />
        <Route path="/events" element={<p>Events page</p>} />
      </Routes>,
      route,
    );

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    current = paged([booking()]);
    respond((url) => (url.pathname === '/api/bookings/me' ? json(current) : json({}, 404)));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows a loading state', () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status', { name: /loading bookings/i })).toBeInTheDocument();
  });

  it('lists bookings with status badges and a Cancel button only where allowed', async () => {
    current = paged([
      booking(),
      booking({ id: 'b2', reference: 'BK-BBBB222222', tickets: 1, totalPricePaise: 50000, status: 'CANCELLED', cancelledAt: '2029-02-01T00:00:00.000Z', canCancel: false }),
      booking({
        id: 'b3',
        reference: 'BK-CCCC333333',
        tickets: 3,
        totalPricePaise: 150000,
        canCancel: false,
        event: { id: 'e2', code: 'OLD', name: 'Old Show', venue: 'Green Arena', category: 'THEATRE', startsAt: '2020-01-01T10:00:00.000Z' },
      }),
    ]);
    renderPage();

    expect(await screen.findByText('BK-AAAA111111')).toBeInTheDocument();
    expect(screen.getAllByText('Jazz Night')).toHaveLength(2);
    expect(screen.getByText('₹1,000')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Cancel booking BK-AAAA111111' })).toBeInTheDocument();
  });

  it('shows an empty state that links to the events page', async () => {
    current = paged([]);
    renderPage();
    expect(await screen.findByText(/haven't booked anything yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/events');
  });

  it('shows the API error and lets the user retry', async () => {
    const user = userEvent.setup();
    respond(() => json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } }, 500));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');

    respond(() => json(current));
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('BK-AAAA111111')).toBeInTheDocument();
  });

  it('asks for the page from the URL and paginates', async () => {
    const user = userEvent.setup();
    current = paged([booking()], { page: 2, total: 12, totalPages: 2 });
    renderPage('/bookings?page=2');
    await screen.findByText('BK-AAAA111111');

    expect(lastListUrl().searchParams.get('page')).toBe('2');
    expect(lastListUrl().searchParams.get('pageSize')).toBe('10');
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(lastListUrl().searchParams.get('page')).toBe('1'));
  });

  describe('cancelling', () => {
    it('asks for confirmation and does nothing if the user keeps the booking', async () => {
      const user = userEvent.setup();
      renderPage();
      await user.click(await screen.findByRole('button', { name: 'Cancel booking BK-AAAA111111' }));

      expect(screen.getByRole('dialog', { name: /cancel this booking/i })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /keep booking/i }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    });

    it('cancels after confirmation, shows a toast and refreshes the list', async () => {
      const user = userEvent.setup();
      respond((url, init) => {
        if (init?.method === 'POST' && url.pathname === '/api/bookings/b1/cancel') {
          current = paged([booking({ status: 'CANCELLED', canCancel: false, cancelledAt: '2029-03-01T00:00:00.000Z' })]);
          return json({ ...booking(), status: 'CANCELLED' as const });
        }
        return json(current);
      });
      renderPage();

      await user.click(await screen.findByRole('button', { name: 'Cancel booking BK-AAAA111111' }));
      await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

      expect(await screen.findByText('Booking BK-AAAA111111 cancelled.')).toBeInTheDocument();
      await waitFor(() => expect(screen.getByText('Cancelled')).toBeInTheDocument());
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('shows the server message in the dialog when cancelling is no longer possible', async () => {
      const user = userEvent.setup();
      respond((_, init) =>
        init?.method === 'POST'
          ? json({ error: { code: 'CANCELLATION_CLOSED', message: 'The event has started, so this booking can no longer be cancelled' } }, 409)
          : json(current),
      );
      renderPage();

      await user.click(await screen.findByRole('button', { name: 'Cancel booking BK-AAAA111111' }));
      await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('can no longer be cancelled');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });
});