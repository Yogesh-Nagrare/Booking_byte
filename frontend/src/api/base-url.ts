const DEFAULT_API_URL = 'http://localhost:4000';

/** A missing or blank VITE_API_URL means "use the local API". Anything else must be a full URL. */
export function resolveBaseUrl(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return DEFAULT_API_URL;
  if (!/^https?:\/\//i.test(value)) {
    throw new Error('VITE_API_URL must start with http:// or https://');
  }
  return value.replace(/\/+$/, '');
}