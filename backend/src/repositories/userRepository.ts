import type { Db } from '../db/database';
import type { Role, User } from '../domain/types';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: string;
}

const toUser = (row: UserRow): User => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  passwordHash: row.password_hash,
  createdAt: row.created_at,
});

/** Persistence for user accounts. Contains no business rules. */
export class UserRepository {
  constructor(private readonly db: Db) {}

  findByEmail(email: string): User | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    return row && toUser(row);
  }

  findById(id: number): User | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row && toUser(row);
  }

  create(input: { name: string; email: string; passwordHash: string; role: Role }): User {
    const result = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES (@name, @email, @passwordHash, @role, @createdAt)`,
      )
      .run({ ...input, createdAt: new Date().toISOString() });
    return this.findById(Number(result.lastInsertRowid))!;
  }

  setRole(id: number, role: Role): void {
    this.db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  }
}
