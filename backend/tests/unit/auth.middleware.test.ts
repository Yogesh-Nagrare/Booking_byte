import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { authenticate } from '../../src/middleware/authenticate';
import { requireRole } from '../../src/middleware/authorize';
import { FakeTokenService } from '../helpers/fakes';

const reqWith = (headers: Record<string, string> = {}, auth?: Request['auth']) =>
  ({ headers, auth }) as unknown as Request;
const res = {} as Response;

describe('authenticate', () => {
  const middleware = authenticate(new FakeTokenService());

  it('rejects a request without a bearer token', () => {
    const next = vi.fn();
    middleware(reqWith(), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 401, code: 'MISSING_TOKEN' }));
  });

  it('rejects an invalid token', () => {
    const next = vi.fn();
    middleware(reqWith({ authorization: 'Bearer garbage' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 401, code: 'INVALID_TOKEN' }));
  });

  it('attaches the auth context for a valid token', () => {
    const req = reqWith({ authorization: 'Bearer token:u1:ADMIN' });
    const next = vi.fn();
    middleware(req, res, next);
    expect(req.auth).toEqual({ userId: 'u1', role: 'ADMIN' });
    expect(next).toHaveBeenCalledWith();
  });
});

describe('requireRole', () => {
  const adminOnly = requireRole('ADMIN');

  it('rejects when not authenticated', () => {
    const next = vi.fn();
    adminOnly(reqWith(), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
  });

  it('rejects the wrong role with 403', () => {
    const next = vi.fn();
    adminOnly(reqWith({}, { userId: 'u1', role: 'USER' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403, code: 'FORBIDDEN' }));
  });

  it('allows the matching role', () => {
    const next = vi.fn();
    adminOnly(reqWith({}, { userId: 'u1', role: 'ADMIN' }), res, next);
    expect(next).toHaveBeenCalledWith();
  });
});