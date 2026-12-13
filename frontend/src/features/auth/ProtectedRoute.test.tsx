import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { renderAt, signInAs } from '../../test/utils';
import { AdminRoute, ProtectedRoute } from './ProtectedRoute';

const routes = (
  <Routes>
    <Route path="/login" element={<p>Login page</p>} />
    <Route path="/events" element={<p>Events page</p>} />
    <Route element={<ProtectedRoute />}>
      <Route path="/bookings" element={<p>Bookings page</p>} />
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<p>Admin page</p>} />
      </Route>
    </Route>
  </Routes>
);

describe('ProtectedRoute', () => {
  it('redirects visitors without a session to the login page', async () => {
    renderAt(routes, '/bookings');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('renders the page for a signed-in user', async () => {
    signInAs();
    renderAt(routes, '/bookings');
    expect(await screen.findByText('Bookings page')).toBeInTheDocument();
  });
});

describe('AdminRoute', () => {
  it('sends non-admin users to the events page', async () => {
    signInAs({ role: 'USER' });
    renderAt(routes, '/admin');
    expect(await screen.findByText('Events page')).toBeInTheDocument();
  });

  it('lets admins in', async () => {
    signInAs({ role: 'ADMIN' });
    renderAt(routes, '/admin');
    expect(await screen.findByText('Admin page')).toBeInTheDocument();
  });

  it('sends visitors without a session to the login page', async () => {
    renderAt(routes, '/admin');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});