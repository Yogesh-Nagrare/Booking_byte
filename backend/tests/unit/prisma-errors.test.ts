import { Prisma } from '@prisma/client';
import { describe, it, expect } from 'vitest';
import { isForeignKeyViolation, isRecordNotFound, isUniqueViolation } from '../../src/common/prisma-errors';

const known = (code: string) => new Prisma.PrismaClientKnownRequestError('boom', { code, clientVersion: 'test' });

describe('prisma error helpers', () => {
  it('detects unique violations (P2002)', () => {
    expect(isUniqueViolation(known('P2002'))).toBe(true);
    expect(isUniqueViolation(known('P2003'))).toBe(false);
  });

  it('detects missing records (P2025)', () => {
    expect(isRecordNotFound(known('P2025'))).toBe(true);
    expect(isRecordNotFound(new Error('P2025'))).toBe(false);
  });

  it('detects foreign key violations reported as P2003', () => {
    expect(isForeignKeyViolation(known('P2003'))).toBe(true);
  });

  it('detects Postgres RESTRICT violations (23001), which Prisma does not map to a P-code', () => {
    const err = new Prisma.PrismaClientUnknownRequestError(
      'PostgresError { code: "23001", message: "violates RESTRICT setting of foreign key constraint" }',
      { clientVersion: 'test' },
    );
    expect(isForeignKeyViolation(err)).toBe(true);
  });

  it('does not match unrelated errors', () => {
    expect(isForeignKeyViolation(new Error('connection reset'))).toBe(false);
    expect(isForeignKeyViolation('P2003')).toBe(false);
  });
});