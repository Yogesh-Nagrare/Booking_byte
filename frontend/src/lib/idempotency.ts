/** A unique key per booking attempt. Must satisfy the API's format: 8-100 of [A-Za-z0-9_-]. */
export function newIdempotencyKey(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto?.randomUUID) return webCrypto.randomUUID();
  return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}