import { Prisma } from '@prisma/client';

const hasCode = (err: unknown, code: string): boolean =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;

export const isUniqueViolation = (err: unknown): boolean => hasCode(err, 'P2002');
export const isRecordNotFound = (err: unknown): boolean => hasCode(err, 'P2025');
/** Postgres raises 23503 (NO ACTION) or 23001 (RESTRICT); Prisma only maps the first to P2003. */
const FK_SQLSTATE = /\b(23503|23001)\b/;

export const isForeignKeyViolation = (err: unknown): boolean =>
  hasCode(err, 'P2003') || (err instanceof Error && FK_SQLSTATE.test(err.message));