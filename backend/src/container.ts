import { PrismaClient } from '@prisma/client';
import { env } from './config/env';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { BcryptPasswordHasher } from './modules/auth/bcrypt-password-hasher';
import { JwtTokenService } from './modules/auth/jwt-token.service';
import { PrismaUserRepository } from './modules/auth/prisma-user.repository';
import type { TokenService } from './modules/auth/token.service';

export interface Container {
  prisma: PrismaClient;
  tokens: TokenService;
  authController: AuthController;
}

/** Composition root: the only place concrete classes are wired together. */
export function buildContainer(): Container {
  const prisma = new PrismaClient();
  const tokens = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const authService = new AuthService(new PrismaUserRepository(prisma), new BcryptPasswordHasher(), tokens);
  return { prisma, tokens, authController: new AuthController(authService) };
}