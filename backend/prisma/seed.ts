import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { seedAdmin } from '../src/modules/auth/admin-seeder';
import { BcryptPasswordHasher } from '../src/modules/auth/bcrypt-password-hasher';
import { PrismaUserRepository } from '../src/modules/auth/prisma-user.repository';

const env = z
  .object({
    ADMIN_NAME: z.string().default('Admin'),
    ADMIN_EMAIL: z.string().email(),
    ADMIN_PASSWORD: z.string().min(8),
  })
  .parse(process.env);

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedAdmin(new PrismaUserRepository(prisma), new BcryptPasswordHasher(), {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    });
    console.log(`Admin ${result}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});