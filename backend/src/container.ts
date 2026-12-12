import type { Db } from './db/mongo';
import { UserRepository } from './repositories/userRepository';
import { TokenService } from './services/tokenService';
import { AuthService } from './services/authService';
import { EventRepository } from './repositories/eventRepository';
import { EventService } from './services/eventService';
import { systemClock, type Clock } from './domain/types';

export interface ServiceDependencies {
  db: Db;
  jwtSecret: string;
  jwtExpiresIn: string;
  /** Overridable for deterministic tests. */
  clock?: Clock;
  /** bcrypt cost factor (default 10). */
  passwordHashRounds?: number;
}

/**
 * Builds the object graph (repositories -> services). Keeping construction in
 * one place means classes depend on abstractions passed in, never on globals.
 */
export function createServices({
  db,
  jwtSecret,
  jwtExpiresIn,
  clock = systemClock,
  passwordHashRounds,
}: ServiceDependencies) {
  const users = new UserRepository(db);
  const tokenService = new TokenService(jwtSecret, jwtExpiresIn);
  const authService = new AuthService(users, tokenService, passwordHashRounds);
  const eventService = new EventService(new EventRepository(db), clock);
  return { tokenService, authService, eventService };
}

export type Services = ReturnType<typeof createServices>;
