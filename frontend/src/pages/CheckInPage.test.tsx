import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/utils';
import { CheckInPage } from './CheckInPage';

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })));

const verify = async () => {
  const user = userEvent.setup();
  renderAt(<CheckInPage />);
  await user.type(screen.getByLabelText('Booking reference'), 'BK-ABC');
  await user.click(screen.getByRole('button', { name: 'Verify' }));
};

describe('CheckInPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows how many people to admit', async () => {
    respond({ reference: 'BK-ABC', tickets: 4, eventName: 'TechFest', checkedInAt: '2030-01-01T10:00:00Z' });
    await verify();
    expect(await screen.findByText('Admit 4 people: TechFest')).toBeInTheDocument();
  });

  it('shows why a ticket is rejected', async () => {
    respond({ error: { code: 'ALREADY_CHECKED_IN', message: 'This ticket has already been used.' } }, 409);
    await verify();
    expect(await screen.findByRole('alert')).toHaveTextContent('already been used');
  });
});
