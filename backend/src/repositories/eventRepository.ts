import type { Db } from '../db/database';
import type { Event, EventCategory, EventChanges, NewEvent } from '../domain/types';

interface EventRow {
  id: number;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  starts_at: string;
  price: number;
  seats_available: number;
}

const toEvent = (row: EventRow): Event => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  venue: row.venue,
  category: row.category,
  startsAt: row.starts_at,
  price: row.price,
  seatsAvailable: row.seats_available,
});

/** Maps camelCase domain fields to their snake_case columns. */
const COLUMN_FOR: Record<keyof NewEvent, string> = {
  code: 'code',
  name: 'name',
  description: 'description',
  venue: 'venue',
  category: 'category',
  startsAt: 'starts_at',
  price: 'price',
  seatsAvailable: 'seats_available',
};

/** Persistence for events. Contains no business rules. */
export class EventRepository {
  constructor(private readonly db: Db) {}

  findById(id: number): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
    return row && toEvent(row);
  }

  findByCode(code: string): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventRow | undefined;
    return row && toEvent(row);
  }

  /** Events starting strictly after `now`, soonest first. */
  listUpcoming(now: string): Event[] {
    const rows = this.db
      .prepare('SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at ASC, id ASC')
      .all(now) as EventRow[];
    return rows.map(toEvent);
  }

  create(event: NewEvent): Event {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO events (code, name, description, venue, category, starts_at, price, seats_available, created_at, updated_at)
         VALUES (@code, @name, @description, @venue, @category, @startsAt, @price, @seatsAvailable, @now, @now)`,
      )
      .run({ ...event, now });
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, changes: EventChanges): Event | undefined {
    const fields = (Object.keys(changes) as (keyof NewEvent)[]).filter((k) => changes[k] !== undefined);
    if (fields.length > 0) {
      const assignments = fields.map((f) => `${COLUMN_FOR[f]} = @${f}`).join(', ');
      this.db
        .prepare(`UPDATE events SET ${assignments}, updated_at = @updatedAt WHERE id = @id`)
        .run({ ...changes, id, updatedAt: new Date().toISOString() });
    }
    return this.findById(id);
  }

  delete(id: number): boolean {
    return this.db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0;
  }
}
