import { apiRequest } from './client';
import type { AuthResponse } from './types';

export const loginRequest = (email: string, password: string) =>
  apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false });

export const registerRequest = (name: string, email: string, password: string) =>
  apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: { name, email, password }, auth: false });