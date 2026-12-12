import type { Db } from './db/database';
import { UserRepository } from './repositories/userRepository';
import { TokenService } from './services/tokenService';
import { AuthService } from './services/authService';

export interface ServiceDependencies {
  db: Db;
  jwtSecret: string;
  jwtExpiresIn: string;
}

/**
 * Builds the object graph (repositories -> services). Keeping construction in
 * one place means classes depend on abstractions passed in, never on globals.
 */
export function createServices({ db, jwtSecret, jwtExpiresIn }: ServiceDependencies) {
  const users = new UserRepository(db);
  const tokenService = new TokenService(jwtSecret, jwtExpiresIn);
  const authService = new AuthService(users, tokenService);
  return { tokenService, authService };
}

export type Services = ReturnType<typeof createServices>;
