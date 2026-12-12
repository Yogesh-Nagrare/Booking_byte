import { Prisma } from '@prisma/client';

const hasCode = (err: unknown, code: string): boolean =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;

export const isUniqueViolation = (err: unknown): boolean => hasCode(err, 'P2002');
export const isRecordNotFound = (err: unknown): boolean => hasCode(err, 'P2025');
export const isForeignKeyViolation = (err: unknown): boolean => hasCode(err, 'P2003');