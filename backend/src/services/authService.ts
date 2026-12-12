import bcrypt from 'bcryptjs';
import type { UserRepository } from '../repositories/userRepository';
import type { TokenService } from './tokenService';
import { toPublicUser, type PublicUser, type User } from '../domain/types';
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors';

const BCRYPT_ROUNDS = 10;
const INVALID_CREDENTIALS = 'Invalid email or password';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/** Registration, login and admin bootstrapping. */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
  ) {}

  register(input: { name: string; email: string; password: string }): AuthResult {
    if (this.users.findByEmail(input.email)) {
      throw new ConflictError('This email is already registered');
    }
    // Self-registration always yields a regular user; admins are provisioned out-of-band.
    const user = this.users.create({
      name: input.name,
      email: input.email,
      passwordHash: bcrypt.hashSync(input.password, BCRYPT_ROUNDS),
      role: 'user',
    });
    return this.issue(user);
  }

  login(input: { email: string; password: string }): AuthResult {
    const user = this.users.findByEmail(input.email);
    // Same message for unknown email and wrong password to avoid account enumeration.
    if (!user || !bcrypt.compareSync(input.password, user.passwordHash)) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    return this.issue(user);
  }

  getProfile(userId: number): PublicUser {
    const user = this.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return toPublicUser(user);
  }

  /** Idempotently ensures an admin account exists (used at startup and in tests). */
  ensureAdmin(input: { name: string; email: string; password: string }): void {
    const email = input.email.trim().toLowerCase();
    const existing = this.users.findByEmail(email);
    if (existing) {
      if (existing.role !== 'admin') this.users.setRole(existing.id, 'admin');
      return;
    }
    this.users.create({
      name: input.name,
      email,
      passwordHash: bcrypt.hashSync(input.password, BCRYPT_ROUNDS),
      role: 'admin',
    });
  }

  private issue(user: User): AuthResult {
    return { token: this.tokens.sign(user), user: toPublicUser(user) };
  }
}
