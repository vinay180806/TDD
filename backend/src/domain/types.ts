/** Core domain types shared across repositories, services and routes. */

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

/** The safe-to-expose subset of a user. */
export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'role'>;

/** Claims carried inside the JWT and attached to authenticated requests. */
export interface AuthPrincipal {
  id: number;
  role: Role;
}

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'comedy', 'festival', 'other'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface Event {
  id: number;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  /** ISO-8601 UTC timestamp of when the event starts. */
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export type NewEvent = Omit<Event, 'id'>;
export type EventChanges = Partial<NewEvent>;

/** Optional filters for catalogue search; every supplied filter must match. */
export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: EventCategory;
  /** Inclusive lower bound on start time. */
  from?: string;
  /** Inclusive upper bound on start time. */
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Injectable clock so time-dependent rules are deterministic in tests. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

export const toPublicUser = ({ id, name, email, role }: User): PublicUser => ({ id, name, email, role });
