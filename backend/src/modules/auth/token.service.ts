import type { Role } from './user.repository';

export interface TokenPayload {
  sub: string;
  role: Role;
}

export interface TokenService {
  sign(payload: TokenPayload): string;
  /** Throws UnauthorizedError(INVALID_TOKEN) for bad or expired tokens. */
  verify(token: string): TokenPayload;
}