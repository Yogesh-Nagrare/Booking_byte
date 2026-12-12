import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../common/errors';
import type { Role } from '../modules/auth/user.repository';

/** Use after authenticate. Allows only the given role. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new UnauthorizedError('MISSING_TOKEN', 'Authentication required'));
    }
    if (req.auth.role !== role) {
      return next(new ForbiddenError('FORBIDDEN', 'You do not have permission to perform this action'));
    }
    next();
  };
}