import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../api/types';
import { renderAt } from '../../test/utils';
import { BookingDialog } from './BookingDialog';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const event: EventItem = {
  id: 'e1',
  code: 'JAZZ-1',
  name: 'Jazz Night',
  venue: 'Blue Hall',
  category: 'CONCERT',
  startsAt: '2030-03-10T18:00:00.000Z',
  pricePaise: 80000,
  capacity: 100,
  seatsAvailable: 10,
  address: null,
  latitude: null,
  longitude: null,
  createdAt: '2029-01-01T00:00:00.000Z',
  updatedAt: '2029-01-01T00:00:00.000Z',
};

const booked = (tickets: number) => ({
  id: 'b1',
  reference: 'BK-ABC1234567',
  userId: 'u1',
  eventId: 'e1',
  tickets,
  unitPricePaise: 80000,
  totalPricePaise: 80000 * tickets,
  status: 'CONFIRMED',
  bookedAt: '2029-01-01T00:00:00.000Z',
  cancelledAt: null,
});

describe('BookingDialog', () => {
  const fetchMock = vi.fn();
  const onClose = vi.fn();
  const open = (over: Partial<EventItem> = {}) =>
    renderAt(<BookingDialog event={{ ...event, ...over }} onClose={onClose} />);

  const quantity = () => screen.getByLabelText('Number of tickets');
  const total = () => screen.getByLabelText('Total price');
  const increase = () => screen.getByRole('button', { name: 'Increase tickets' });
  const decrease = () => screen.getByRole('button', { name: 'Decrease tickets' });
  const confirm = () => screen.getByRole('button', { name: /confirm booking/i });
  const keyOf = (call: number) => fetchMock.mock.calls[call][1].headers['Idempotency-Key'] as string;

  beforeEach(() => {
    fetchMock.mockReset();
    onClose.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the event, the price per ticket and a total for one ticket', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Book Jazz Night' })).toBeInTheDocument();
    expect(screen.getByText('Blue Hall')).toBeInTheDocument();
    expect(screen.getByText(/₹800 per ticket/)).toBeInTheDocument();
    expect(quantity()).toHaveTextContent('1');
    expect(total()).toHaveTextContent('₹800');
  });

  it('changes the quantity and the total with the stepper', async () => {
    const user = userEvent.setup();
    open();

    await user.click(increase());
    await user.click(increase());
    expect(quantity()).toHaveTextContent('3');
    expect(total()).toHaveTextContent('₹2,400');

    await user.click(decrease());
    expect(quantity()).toHaveTextContent('2');
    expect(total()).toHaveTextContent('₹1,600');
  });

  it('keeps the quantity between one and the seats available', async () => {
    const user = userEvent.setup();
    open({ seatsAvailable: 2 });

    expect(decrease()).toBeDisabled();
    await user.click(increase());
    expect(quantity()).toHaveTextContent('2');
    expect(increase()).toBeDisabled();
  });

  it('books the tickets with an idempotency key, then refreshes data, notifies and closes', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(json(booked(2), 201));
    const { queryClient } = open();
    queryClient.setQueryData(['events', { page: 1 }], { items: [] });
    queryClient.setQueryData(['bookings', 1], { items: [] });

    await user.click(increase());
    await user.click(confirm());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe('/api/events/e1/book');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ tickets: 2 });
    expect(keyOf(0)).toMatch(/^[A-Za-z0-9_-]{8,100}$/);
    expect(await screen.findByText('Booked 2 tickets for Jazz Night. Reference BK-ABC1234567.')).toBeInTheDocument();
    expect(queryClient.getQueryState(['events', { page: 1 }])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['bookings', 1])?.isInvalidated).toBe(true);
  });

  it('reuses the key when the same request is retried, and makes a new one when the quantity changes', async () => {
    const user = userEvent.setup();
    const failure = { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } };
    fetchMock
      .mockResolvedValueOnce(json(failure, 500))
      .mockResolvedValueOnce(json(failure, 500))
      .mockResolvedValueOnce(json(booked(2), 201));
    open();

    await user.click(confirm());
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await user.click(confirm());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).toBe(keyOf(0));

    await user.click(increase());
    await user.click(confirm());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(keyOf(2)).not.toBe(keyOf(0));
  });

  it('shrinks the stepper to the remaining seats when the server says there are fewer', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json(
        { error: { code: 'INSUFFICIENT_SEATS', message: 'Only 2 seat(s) left', details: { seatsAvailable: 2 } } },
        409,
      ),
    );
    open();

    await user.click(increase());
    await user.click(increase());
    expect(quantity()).toHaveTextContent('3');
    await user.click(confirm());

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 seat(s) left');
    expect(quantity()).toHaveTextContent('2');
    expect(increase()).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('blocks booking once the server reports the event is sold out', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: 'SOLD_OUT', message: 'This event is sold out' } }, 409),
    );
    open();

    await user.click(confirm());

    expect(await screen.findByRole('alert')).toHaveTextContent('This event is sold out');
    expect(confirm()).toBeDisabled();
  });

  it('closes without booking when the user backs out', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: /not now/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});