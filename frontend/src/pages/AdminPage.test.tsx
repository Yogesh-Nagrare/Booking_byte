import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/utils';
import { AdminPage } from './AdminPage';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const event = {
  id: 'e1', code: 'JAZZ-1', name: 'Jazz Night', venue: 'Blue Hall', category: 'CONCERT',
  startsAt: '2030-03-10T18:00:00.000Z', pricePaise: 80000, capacity: 100, seatsAvailable: 60,
};

describe('AdminPage', () => {
  const fetchMock = vi.fn();
  let reply: () => Response;
  const sent = (method: string) => fetchMock.mock.calls.find(([, i]) => i.method === method)!;
  const click = (name: string) => userEvent.setup().click(screen.getByRole('button', { name }));
  const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  beforeEach(async () => {
    reply = () => json(event);
    fetchMock.mockReset().mockImplementation(async (_url, init) =>
      init.method === 'GET' ? json({ items: [event], total: 1, totalPages: 1 }) : reply(),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderAt(<AdminPage />);
    await screen.findByText('Jazz Night');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('creates an event, sending paise and an ISO date', async () => {
    await click('Add event');
    fill('Code', 'ANIME');
    fill('Name', 'Anime Fest');
    fill('Venue', 'Nagpur Arena');
    fill('Starts at', '2030-06-01T12:00');
    fill('Price (₹)', '499');
    fill('Capacity', '200');
    await click('Save event');

    await waitFor(() => expect(sent('POST')).toBeDefined());
    expect(JSON.parse(sent('POST')[1].body)).toMatchObject({
      code: 'ANIME', pricePaise: 49900, capacity: 200, startsAt: new Date('2030-06-01T12:00').toISOString(),
    });
  });

  it('edits an event without sending capacity', async () => {
    await click('Edit Jazz Night');
    fill('Name', 'Jazz Evening');
    await click('Save event');

    await waitFor(() => expect(sent('PUT')).toBeDefined());
    const body = JSON.parse(sent('PUT')[1].body);
    expect(body.name).toBe('Jazz Evening');
    expect(body).not.toHaveProperty('capacity');
  });

  it('shows why an event with bookings cannot be deleted', async () => {
    reply = () => json({ error: { code: 'EVENT_HAS_BOOKINGS', message: 'Event has bookings and cannot be deleted' } }, 409);
    await click('Delete Jazz Night');
    await click('Yes, delete');
    expect(await screen.findByRole('alert')).toHaveTextContent('has bookings');
  });

  it('adds seats', async () => {
    await click('Add seats to Jazz Night');
    fill('Seats to add', '25');
    await click('Add seats');

    await waitFor(() => expect(sent('POST')).toBeDefined());
    expect(String(sent('POST')[0])).toContain('/events/e1/add-seats');
    expect(JSON.parse(sent('POST')[1].body)).toEqual({ seats: 25 });
  });

    it('sends the venue location when one is entered', async () => {
    await click('Add event');
    fill('Code', 'ANIME');
    fill('Name', 'Anime Fest');
    fill('Venue', 'Nagpur Arena');
    fill('Starts at', '2030-06-01T12:00');
    fill('Price (₹)', '499');
    fill('Capacity', '200');
    fill('Address', 'Civil Lines, Nagpur');
    fill('Latitude', '21.1458');
    fill('Longitude', '79.0882');
    await click('Save event');

    await waitFor(() => expect(sent('POST')).toBeDefined());
    expect(JSON.parse(sent('POST')[1].body)).toMatchObject({
      address: 'Civil Lines, Nagpur',
      latitude: 21.1458,
      longitude: 79.0882,
    });
  });

  it('sends nulls when the location is left empty, so editing can clear it', async () => {
    await click('Edit Jazz Night');
    await click('Save event');

    await waitFor(() => expect(sent('PUT')).toBeDefined());
    expect(JSON.parse(sent('PUT')[1].body)).toMatchObject({ address: null, latitude: null, longitude: null });
  });
});