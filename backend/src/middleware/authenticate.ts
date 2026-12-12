import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../common/errors';
import type { TokenService } from '../modules/auth/token.service';

/** Reads "Authorization: Bearer <jwt>" and sets req.auth. */
export function authenticate(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return next(new UnauthorizedError('MISSING_TOKEN', 'Authentication required'));
    }
    try {
      const payload = tokens.verify(header.slice('Bearer '.length));
      req.auth = { userId: payload.sub, role: payload.role };
      next();
    } catch (err) {
      next(err);
    }
  };
}