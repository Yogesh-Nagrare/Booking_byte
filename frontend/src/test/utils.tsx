import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '../api/types';
import { AuthProvider } from '../features/auth/AuthProvider';
import { saveSession } from '../features/auth/token-storage';

/** Renders routes inside a router and the real AuthProvider, starting at `route`. */
export function renderAt(ui: ReactElement, route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  );
}

/** Puts a session in storage before rendering, as if the user had signed in earlier. */
export function signInAs(overrides: Partial<User> = {}): void {
  saveSession({
    token: 'test-token',
    user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER', ...overrides },
  });
}