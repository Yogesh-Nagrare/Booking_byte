import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loginRequest, registerRequest } from '../../api/auth';
import { configureApiClient } from '../../api/client';
import { AuthContext, type AuthContextValue } from './auth-context';
import { clearSession, loadSession, saveSession, type Session } from './token-storage';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const sessionRef = useRef<Session | null>(session);

  /** Every session change goes through here, so state, storage, API client and cache stay in sync. */
  const applySession = useCallback(
    (next: Session | null) => {
      sessionRef.current = next;
      if (next) saveSession(next);
      else clearSession();
      queryClient.clear(); // never show one user's cached data to the next
      setSession(next);
    },
    [queryClient],
  );

  // A layout effect runs before any child's data-fetching effect, so the API client
  // always knows the token before the first request is sent.
  useLayoutEffect(() => {
    configureApiClient({
      getToken: () => sessionRef.current?.token ?? null,
      onUnauthorized: () => applySession(null),
    });
  }, [applySession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.role === 'ADMIN',
      login: async (email, password) => {
        const { user, token } = await loginRequest(email, password);
        applySession({ user, token });
      },
      register: async (name, email, password) => {
        const { user, token } = await registerRequest(name, email, password);
        applySession({ user, token });
      },
      logout: () => applySession(null),
    }),
    [session, applySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}