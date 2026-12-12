import { describe, it, expect } from 'vitest';
import { JwtTokenService } from '../../src/modules/auth/jwt-token.service';
import { UnauthorizedError } from '../../src/common/errors';

const secret = 'unit-test-secret-with-at-least-32-chars!';
const payload = { sub: 'user-1', role: 'USER' as const };

describe('JwtTokenService', () => {
  const service = new JwtTokenService(secret, '1h');

  it('round-trips a payload', () => {
    expect(service.verify(service.sign(payload))).toEqual(payload);
  });

  it('rejects a tampered token', () => {
    expect(() => service.verify(service.sign(payload) + 'x')).toThrow(UnauthorizedError);
  });

  it('rejects a token signed with another secret', () => {
    const other = new JwtTokenService('another-secret-with-at-least-32-chars!!', '1h');
    expect(() => service.verify(other.sign(payload))).toThrow(UnauthorizedError);
  });

  it('rejects an expired token', () => {
    const expired = new JwtTokenService(secret, -10);
    expect(() => expired.verify(expired.sign(payload))).toThrow(UnauthorizedError);
  });

  it('rejects garbage', () => {
    expect(() => service.verify('not-a-token')).toThrow(UnauthorizedError);
  });
});