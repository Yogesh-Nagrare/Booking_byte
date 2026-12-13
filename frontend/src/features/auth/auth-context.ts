import { createContext } from 'react';
import type { User } from '../../api/types';

export interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  logout(): void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);