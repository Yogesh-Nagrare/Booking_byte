import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/utils';
import { RegisterPage } from './RegisterPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const page = (
  <Routes>
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/events" element={<p>Events page</p>} />
  </Routes>
);

describe('RegisterPage', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  async function fill(user: ReturnType<typeof userEvent.setup>, password = 'Str0ngPassw0rd!') {
    await user.type(screen.getByLabelText('Name'), 'Asha Rao');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: /create account/i }));
  }

  it('validates the password length before calling the API', async () => {
    const user = userEvent.setup();
    renderAt(page, '/register');

    await fill(user, 'short');

    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers and opens the events page', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json({ user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' }, token: 'jwt' }, 201),
    );
    renderAt(page, '/register');

    await fill(user);

    expect(await screen.findByText('Events page')).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'Str0ngPassw0rd!',
    });
  });

  it('shows the server message when the email is already registered', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: 'EMAIL_TAKEN', message: 'Email is already registered' } }, 409),
    );
    renderAt(page, '/register');

    await fill(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered');
  });
});