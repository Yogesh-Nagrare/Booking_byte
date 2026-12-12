import type { PrismaClient } from '@prisma/client';

/** Empties every table. Refuses to run unless the database name contains "test". */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const dbName = new URL(process.env.DATABASE_URL ?? '').pathname;
  if (!dbName.includes('test')) {
    throw new Error('resetDatabase refused: DATABASE_URL is not a test database');
  }
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}