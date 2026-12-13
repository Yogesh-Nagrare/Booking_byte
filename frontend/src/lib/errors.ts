import { ApiError } from '../api/client';

/** User-facing text for any thrown value. */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}