export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export type NewUser = Omit<User, 'id' | 'createdAt'>;

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  /** Must reject with ConflictError(EMAIL_TAKEN) if the email already exists. */
  create(data: NewUser): Promise<User>;
}