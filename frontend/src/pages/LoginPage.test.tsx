import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSession } from '../features/auth/token-storage';
import { renderAt, signInAs } from '../test/utils';
import { LoginPage } from './LoginPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const page = (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/events" element={<p>Events page</p>} />
  </Routes>
);

describe('LoginPage', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows required-field messages and sends nothing when empty', async () => {
    const user = userEvent.setup();
    renderAt(page, '/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs in, stores the session and opens the events page', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json({ user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' }, token: 'jwt' }),
    );
    renderAt(page, '/login');

    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Str0ngPassw0rd!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Events page')).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: 'asha@example.com',
      password: 'Str0ngPassw0rd!',
    });
    expect(loadSession()?.token).toBe('jwt');
  });

  it('shows the server message for wrong credentials and stays on the page', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } }, 401),
    );
    renderAt(page, '/login');

    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.queryByText('Events page')).not.toBeInTheDocument();
  });

  it('sends an already signed-in user straight to the events page', async () => {
    signInAs();
    renderAt(page, '/login');
    expect(await screen.findByText('Events page')).toBeInTheDocument();
  });

  it('links to registration', () => {
    renderAt(page, '/login');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
  });
});