import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { renderAt, signInAs } from '../../test/utils';
import { loadSession } from './token-storage';
import { useAuth } from './useAuth';

function LogoutButton() {
  const { logout } = useAuth();
  return <button onClick={logout}>Log out</button>;
}

describe('AuthProvider', () => {
  it('clears cached server data and the stored session on logout', async () => {
    signInAs();
    const { queryClient } = renderAt(<LogoutButton />);
    queryClient.setQueryData(['bookings'], { secret: true });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Log out' }));

    expect(queryClient.getQueryData(['bookings'])).toBeUndefined();
    expect(loadSession()).toBeNull();
  });
});