import type { Role } from '../modules/auth/user.repository';

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware. */
      auth?: { userId: string; role: Role };
    }
  }
}

export {};