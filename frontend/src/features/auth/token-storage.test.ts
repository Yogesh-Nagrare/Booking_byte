import { describe, it, expect } from 'vitest';
import { clearSession, loadSession, saveSession } from './token-storage';

const session = { token: 'jwt', user: { id: 'u1', name: 'Asha', email: 'a@b.co', role: 'USER' as const } };

describe('token storage', () => {
  it('returns null when nothing is stored', () => {
    expect(loadSession()).toBeNull();
  });

  it('round-trips a session', () => {
    saveSession(session);
    expect(loadSession()).toEqual(session);
  });

  it('returns null for corrupt JSON', () => {
    localStorage.setItem('eventhub.session', '{not json');
    expect(loadSession()).toBeNull();
  });

  it('returns null for data of the wrong shape', () => {
    localStorage.setItem('eventhub.session', JSON.stringify({ token: 1, user: {} }));
    expect(loadSession()).toBeNull();
  });

  it('clears the session', () => {
    saveSession(session);
    clearSession();
    expect(loadSession()).toBeNull();
  });
});