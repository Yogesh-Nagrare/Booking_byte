import type { Request, Response } from 'express';

/** Fallback for unmatched routes, using the API's standard error contract. */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
}