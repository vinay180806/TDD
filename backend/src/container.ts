import type { Db } from './db/mongo';
import { systemClock, type Clock } from './domain/types';
import { UserRepository } from './repositories/userRepository';
import { EventRepository } from './repositories/eventRepository';
import { BookingRepository } from './repositories/bookingRepository';
import { TokenService } from './services/tokenService';
import { AuthService } from './services/authService';
import { EventService } from './services/eventService';
import { BookingService } from './services/bookingService';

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
 * one place means classes receive their collaborators, never reach for globals.
 */
export function createServices({
  db,
  jwtSecret,
  jwtExpiresIn,
  clock = systemClock,
  passwordHashRounds,
}: ServiceDependencies) {
  const users = new UserRepository(db);
  const events = new EventRepository(db);
  const bookings = new BookingRepository(db);

  const tokenService = new TokenService(jwtSecret, jwtExpiresIn);
  return {
    tokenService,
    authService: new AuthService(users, tokenService, passwordHashRounds),
    eventService: new EventService(events, clock),
    bookingService: new BookingService(bookings, events, clock),
  };
}

export type Services = ReturnType<typeof createServices>;
