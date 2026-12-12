import { normalizeEmail } from './email';
import type { PasswordHasher } from './password-hasher';
import type { UserRepository } from './user.repository';

export interface AdminCredentials {
  name: string;
  email: string;
  password: string;
}

/** Creates the admin account once. Safe to run repeatedly. */
export async function seedAdmin(
  users: UserRepository,
  hasher: PasswordHasher,
  admin: AdminCredentials,
): Promise<'created' | 'exists'> {
  const email = normalizeEmail(admin.email);
  if (await users.findByEmail(email)) return 'exists';
  await users.create({
    name: admin.name.trim(),
    email,
    passwordHash: await hasher.hash(admin.password),
    role: 'ADMIN',
  });
  return 'created';
}