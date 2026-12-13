import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '../api/types';
import { ToastProvider } from '../components/ui/ToastProvider';
import { AuthProvider } from '../features/auth/AuthProvider';
import { saveSession } from '../features/auth/token-storage';

/** Renders inside a fresh query client, toasts, a router starting at `route`, and the real AuthProvider. */
export function renderAt(ui: ReactElement, route = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <AuthProvider>{ui}</AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}

/** Puts a session in storage before rendering, as if the user had signed in earlier. */
export function signInAs(overrides: Partial<User> = {}): void {
  saveSession({
    token: 'test-token',
    user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER', ...overrides },
  });
}