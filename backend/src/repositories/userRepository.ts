import { isValidObjectId, type Model } from 'mongoose';
import type { Db } from '../db/mongo';
import { createModels, type UserDoc } from '../db/models';
import type { Role, User } from '../domain/types';

const toUser = (doc: UserDoc): User => ({
  id: doc._id.toString(),
  name: doc.name,
  email: doc.email,
  role: doc.role,
  passwordHash: doc.passwordHash,
  createdAt: doc.createdAt.toISOString(),
});

/** Persistence for user accounts. Contains no business rules. */
export class UserRepository {
  private readonly users: Model<UserDoc>;

  constructor(db: Db) {
    this.users = createModels(db).User;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const doc = await this.users.findOne({ email: email.toLowerCase() }).lean<UserDoc>();
    return doc ? toUser(doc) : undefined;
  }

  async findById(id: string): Promise<User | undefined> {
    if (!isValidObjectId(id)) return undefined;
    const doc = await this.users.findById(id).lean<UserDoc>();
    return doc ? toUser(doc) : undefined;
  }

  async create(input: { name: string; email: string; passwordHash: string; role: Role }): Promise<User> {
    const doc = await this.users.create(input);
    return toUser(doc.toObject());
  }

  async setRole(id: string, role: Role): Promise<void> {
    await this.users.updateOne({ _id: id }, { role });
  }
}
