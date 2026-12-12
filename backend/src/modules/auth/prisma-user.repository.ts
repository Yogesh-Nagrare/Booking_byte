import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError } from '../../common/errors';
import type { NewUser, User, UserRepository } from './user.repository';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(data: NewUser): Promise<User> {
    try {
      return await this.prisma.user.create({ data });
    } catch (err) {
      // The unique index is the real guard against concurrent duplicate registrations.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('EMAIL_TAKEN', 'Email is already registered');
      }
      throw err;
    }
  }
}