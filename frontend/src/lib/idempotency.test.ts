import { afterEach, describe, expect, it, vi } from 'vitest';
import { newIdempotencyKey } from './idempotency';

const API_FORMAT = /^[A-Za-z0-9_-]{8,100}$/;

describe('newIdempotencyKey', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('matches the format the API accepts', () => {
    for (let i = 0; i < 20; i++) expect(newIdempotencyKey()).toMatch(API_FORMAT);
  });

  it('is unique per call', () => {
    expect(new Set(Array.from({ length: 50 }, newIdempotencyKey)).size).toBe(50);
  });

  it('still works when crypto.randomUUID is unavailable', () => {
    vi.stubGlobal('crypto', {});
    expect(newIdempotencyKey()).toMatch(API_FORMAT);
  });
});