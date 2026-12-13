import { createContext } from 'react';

export interface ToastInput {
  message: string;
  type?: 'success' | 'error';
}

export interface ToastApi {
  showToast(input: ToastInput): void;
}

export const ToastContext = createContext<ToastApi | null>(null);