import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../api/types';
import { renderAt } from '../../test/utils';
import { EventDetailsButton } from './EventDetailsButton';

const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock('../auth/useAuth', () => ({ useAuth: () => auth }));

const event = { id: 'e1', name: 'TechFest' } as EventItem;
const details = { description: 'Two days of robots.', imageUrl: null, days: [{ title: 'Robo race', note: 'Main ground', imageUrl: null }] };

describe('EventDetailsButton', () => {
  const open = async () => {
    const user = userEvent.setup();
    renderAt(<EventDetailsButton event={event} />);
    await user.click(screen.getByRole('button', { name: 'View details of TechFest' }));
    return user;
  };

  beforeEach(() => {
    auth.isAdmin = false;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(details), { headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the description and one level per day', async () => {
    await open();
    expect(await screen.findByText('Two days of robots.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Day 1: Robo race' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
  });

  it('lets an admin open the editor', async () => {
    auth.isAdmin = true;
    const user = await open();
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    expect(screen.getByLabelText('Description')).toHaveValue('Two days of robots.');
  });
});
