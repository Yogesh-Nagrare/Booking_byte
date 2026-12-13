import type { User } from '../../api/types';

const KEY = 'eventhub.session';

export interface Session {
  token: string;
  user: User;
}

function isSession(value: unknown): value is Session {
  const s = value as Session | null;
  return (
    typeof s?.token === 'string' &&
    typeof s.user?.id === 'string' &&
    typeof s.user.name === 'string' &&
    typeof s.user.email === 'string' &&
    (s.user.role === 'USER' || s.user.role === 'ADMIN')
  );
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage unavailable (private mode): the session lasts until reload.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}