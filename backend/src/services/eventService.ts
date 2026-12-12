import type { EventRepository } from '../repositories/eventRepository';
import type { Clock, Event, EventChanges, EventSearchCriteria, NewEvent } from '../domain/types';
import { ConflictError, NotFoundError, ValidationError } from '../errors';

/** Business rules for managing the event catalogue. */
export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  listUpcoming(): Event[] {
    return this.search({});
  }

  /** Searches the catalogue; without an explicit `from`, only upcoming events are returned. */
  search(criteria: EventSearchCriteria): Event[] {
    if (criteria.minPrice !== undefined && criteria.maxPrice !== undefined && criteria.minPrice > criteria.maxPrice) {
      throw new ValidationError('minPrice: must not be greater than maxPrice');
    }
    if (criteria.from && criteria.to && criteria.from > criteria.to) {
      throw new ValidationError('from: must not be after to');
    }
    return this.events.search({ ...criteria, from: criteria.from ?? this.clock().toISOString() });
  }

  get(id: number): Event {
    const event = this.events.findById(id);
    if (!event) throw new NotFoundError(`Event ${id} not found`);
    return event;
  }

  create(input: NewEvent): Event {
    this.assertInFuture(input.startsAt);
    this.assertCodeAvailable(input.code);
    return this.events.create(input);
  }

  update(id: number, changes: EventChanges): Event {
    this.get(id);
    if (changes.startsAt !== undefined) this.assertInFuture(changes.startsAt);
    if (changes.code !== undefined) this.assertCodeAvailable(changes.code, id);
    return this.events.update(id, changes)!;
  }

  delete(id: number): void {
    if (!this.events.delete(id)) throw new NotFoundError(`Event ${id} not found`);
  }

  /** Rule: no two events may share a code (codes are normalised to upper case). */
  private assertCodeAvailable(code: string, ownId?: number): void {
    const holder = this.events.findByCode(code);
    if (holder && holder.id !== ownId) {
      throw new ConflictError(`An event with code '${code}' already exists`);
    }
  }

  private assertInFuture(startsAt: string): void {
    if (new Date(startsAt) <= this.clock()) {
      throw new ValidationError('startsAt: must be in the future');
    }
  }
}
