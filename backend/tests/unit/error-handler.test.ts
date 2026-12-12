import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { errorHandler } from '../../src/common/error-handler';
import { ConflictError, NotFoundError } from '../../src/common/errors';

function run(err: unknown) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn());
  return res;
}

describe('errorHandler', () => {
  it('maps an AppError to its status and error body', () => {
    const res = run(new ConflictError('EMAIL_TAKEN', 'Email is already registered'));
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'EMAIL_TAKEN', message: 'Email is already registered' },
    });
  });

  it('includes details when the error has them', () => {
    const res = run(new NotFoundError('EVENT_NOT_FOUND', 'Event not found', { id: '1' }));
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'EVENT_NOT_FOUND', message: 'Event not found', details: { id: '1' } },
    });
  });

  it('maps a ZodError to 400 VALIDATION_ERROR with field paths', () => {
    const result = z.object({ email: z.string().email() }).safeParse({ email: 'nope' });
    if (result.success) throw new Error('expected validation to fail');
    const res = run(result.error);
    expect(res.status).toHaveBeenCalledWith(400);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details[0].path).toBe('email');
  });

  it('maps malformed JSON bodies to 400 INVALID_JSON', () => {
    const res = run(Object.assign(new SyntaxError('Unexpected token'), { body: '{bad' }));
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error.code).toBe('INVALID_JSON');
  });

  it('hides internals for unknown errors', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = run(new Error('secret db detail'));
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
  });
});