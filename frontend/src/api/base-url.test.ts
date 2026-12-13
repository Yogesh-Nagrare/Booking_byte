import { describe, it, expect } from 'vitest';
import { resolveBaseUrl } from './base-url';

describe('resolveBaseUrl', () => {
  it.each([undefined, null, '', '   '])('falls back to the local API when the value is %j', (raw) => {
    expect(resolveBaseUrl(raw)).toBe('http://localhost:4000');
  });

  it('keeps a configured URL and strips trailing slashes', () => {
    expect(resolveBaseUrl('https://api.example.com/')).toBe('https://api.example.com');
  });

  it('rejects a value without an http(s) scheme with a clear message', () => {
    expect(() => resolveBaseUrl('localhost:4000')).toThrow(/http/);
  });
});