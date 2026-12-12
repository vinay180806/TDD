import bcrypt from 'bcryptjs';
import type { UserRepository } from '../repositories/userRepository';
import type { TokenService } from './tokenService';
import { toPublicUser, type PublicUser, type User } from '../domain/types';
import { isDuplicateKeyError } from '../db/models';
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors';

const INVALID_CREDENTIALS = 'Invalid email or password';
const EMAIL_TAKEN = 'This email is already registered';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/** Registration, login and admin bootstrapping. */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
    /** bcrypt cost factor; lowered in tests for speed. */
    private readonly hashRounds = 10,
  ) {}

  async register(input: { name: string; email: string; password: string }): Promise<AuthResult> {
    if (await this.users.findByEmail(input.email)) throw new ConflictError(EMAIL_TAKEN);
    try {
      // Self-registration always yields a regular user; admins are provisioned out-of-band.
      const user = await this.users.create({
        name: input.name,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, this.hashRounds),
        role: 'user',
      });
      return this.issue(user);
    } catch (err) {
      if (isDuplicateKeyError(err)) throw new ConflictError(EMAIL_TAKEN);
      throw err;
    }
  }

  async login(input: { email: string; password: string }): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    // Same message for unknown email and wrong password to avoid account enumeration.
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    return this.issue(user);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return toPublicUser(user);
  }

  /** Idempotently ensures an admin account exists (used at startup and in tests). */
  async ensureAdmin(input: { name: string; email: string; password: string }): Promise<void> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (existing.role !== 'admin') await this.users.setRole(existing.id, 'admin');
      return;
    }
    await this.users.create({
      name: input.name,
      email,
      passwordHash: await bcrypt.hash(input.password, this.hashRounds),
      role: 'admin',
    });
  }

  private issue(user: User): AuthResult {
    return { token: this.tokens.sign(user), user: toPublicUser(user) };
  }
}
