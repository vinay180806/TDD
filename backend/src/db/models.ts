import { Schema, Types, type Connection, type Model } from 'mongoose';
import { EVENT_CATEGORIES, type EventCategory, type Role } from '../domain/types';

/* ------------------------------------------------------------------ *
 * Persistence documents. These are deliberately separate from the
 * domain types: repositories translate between the two so the rest
 * of the code never depends on Mongoose.
 * ------------------------------------------------------------------ */

export interface UserDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export interface EventDoc {
  _id: Types.ObjectId;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
}

export interface BookingDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  event: Types.ObjectId;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: Date;
  cancelledAt: Date | null;
}

const userSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true },
    // Unique index enforces "one account per email" at the database level.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
  },
  { timestamps: true },
);

const eventSchema = new Schema<EventDoc>(
  {
    // Codes are stored upper-cased, so the unique index is effectively case-insensitive.
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    venue: { type: String, required: true, trim: true },
    category: { type: String, enum: EVENT_CATEGORIES, required: true },
    startsAt: { type: Date, required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    // `min: 0` plus conditional atomic updates guarantee seats never go negative.
    seatsAvailable: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

const bookingSchema = new Schema<BookingDoc>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  tickets: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true },
  totalPrice: { type: Number, required: true },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  bookedAt: { type: Date, required: true },
  cancelledAt: { type: Date, default: null },
});

export interface Models {
  User: Model<UserDoc>;
  Event: Model<EventDoc>;
  Booking: Model<BookingDoc>;
}

/** Registers (or reuses) the models on a given connection. */
export function createModels(connection: Connection): Models {
  const model = <T>(name: string, schema: Schema<T>) =>
    (connection.models[name] as Model<T> | undefined) ?? connection.model<T>(name, schema);
  return {
    User: model('User', userSchema),
    Event: model('Event', eventSchema),
    Booking: model('Booking', bookingSchema),
  };
}

/** True when the error is MongoDB's duplicate-key error (unique index violation). */
export const isDuplicateKeyError = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;
