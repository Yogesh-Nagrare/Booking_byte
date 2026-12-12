import jwt, { type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../../common/errors';
import type { TokenPayload, TokenService } from './token.service';

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string | number,
  ) {}

  sign(payload: TokenPayload): string {
    return jwt.sign({ ...payload }, this.secret, {
      algorithm: 'HS256',
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    });
  }

  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (
        typeof decoded === 'object' &&
        typeof decoded.sub === 'string' &&
        (decoded.role === 'USER' || decoded.role === 'ADMIN')
      ) {
        return { sub: decoded.sub, role: decoded.role };
      }
    } catch {
      // fall through to the single error below
    }
    throw new UnauthorizedError('INVALID_TOKEN', 'Invalid or expired token');
  }
}