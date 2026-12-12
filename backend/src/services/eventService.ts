import type { EventRepository } from '../repositories/eventRepository';
import type { Clock, Event, EventChanges, EventSearchCriteria, NewEvent } from '../domain/types';
import { isDuplicateKeyError } from '../db/models';
import { ConflictError, NotFoundError, ValidationError } from '../errors';

const duplicateCode = (code: string) => new ConflictError(`An event with code '${code}' already exists`);

/** Business rules for managing the event catalogue. */
export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  listUpcoming(): Promise<Event[]> {
    return this.search({});
  }

  /** Searches the catalogue; without an explicit `from`, only upcoming events are returned. */
  search(criteria: EventSearchCriteria): Promise<Event[]> {
    if (criteria.minPrice !== undefined && criteria.maxPrice !== undefined && criteria.minPrice > criteria.maxPrice) {
      throw new ValidationError('minPrice: must not be greater than maxPrice');
    }
    if (criteria.from && criteria.to && criteria.from > criteria.to) {
      throw new ValidationError('from: must not be after to');
    }
    return this.events.search({ ...criteria, from: criteria.from ?? this.clock().toISOString() });
  }

  async get(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) throw new NotFoundError(`Event ${id} not found`);
    return event;
  }

  async create(input: NewEvent): Promise<Event> {
    this.assertInFuture(input.startsAt);
    await this.assertCodeAvailable(input.code);
    return this.withUniqueCode(input.code, () => this.events.create(input));
  }

  async update(id: string, changes: EventChanges): Promise<Event> {
    await this.get(id);
    if (changes.startsAt !== undefined) this.assertInFuture(changes.startsAt);
    if (changes.code !== undefined) await this.assertCodeAvailable(changes.code, id);
    const updated = await this.withUniqueCode(changes.code ?? '', () => this.events.update(id, changes));
    if (!updated) throw new NotFoundError(`Event ${id} not found`);
    return updated;
  }

  /** Increases the seats available for an event (admin restock). */
  async addSeats(id: string, seats: number): Promise<Event> {
    const updated = await this.events.releaseSeats(id, seats);
    if (!updated) throw new NotFoundError(`Event ${id} not found`);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.events.delete(id))) throw new NotFoundError(`Event ${id} not found`);
  }

  /** Rule: no two events may share a code (codes are normalised to upper case). */
  private async assertCodeAvailable(code: string, ownId?: string): Promise<void> {
    const holder = await this.events.findByCode(code);
    if (holder && holder.id !== ownId) throw duplicateCode(code);
  }

  /** The unique index is the final guard against a race between check and write. */
  private async withUniqueCode<T>(code: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (err) {
      if (isDuplicateKeyError(err)) throw duplicateCode(code);
      throw err;
    }
  }

  private assertInFuture(startsAt: string): void {
    if (new Date(startsAt) <= this.clock()) {
      throw new ValidationError('startsAt: must be in the future');
    }
  }
}
