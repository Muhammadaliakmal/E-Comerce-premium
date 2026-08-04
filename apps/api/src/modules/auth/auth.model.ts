/**
 * Identity models: `User` and `RefreshToken`.
 *
 * A `RefreshToken` document is one link in a rotation **family**; a family is what a
 * user perceives as a "session". Reuse detection (Article IX) works by revoking every
 * document sharing a `familyId` the moment an already-rotated token is replayed.
 */
import mongoose, { Schema, type Model, type Types } from 'mongoose';
import type { Role } from '@cartflow/contracts';
import { applyBaseSchema } from '../../models/base.js';

export interface UserDoc {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  /** Consecutive failed logins since the last success — drives progressive lockout. */
  failedLoginCount: number;
  /** When set and in the future, authentication is refused. */
  lockedUntil: Date | null;
  emailVerification: { tokenHash: string | null; expiresAt: Date | null };
  passwordReset: { tokenHash: string | null; expiresAt: Date | null };
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
  deletedAt: Date | null;
}

const userSchema = new Schema<UserDoc>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
  emailVerified: { type: Boolean, default: false, required: true },
  failedLoginCount: { type: Number, default: 0, required: true },
  lockedUntil: { type: Date, default: null },
  emailVerification: {
    tokenHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
  },
  passwordReset: {
    tokenHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
  },
});
applyBaseSchema(userSchema, { schemaVersion: 1, softDelete: true, optimisticConcurrency: true });

export interface RefreshTokenDoc {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  /** Rotation family id — all links a single session ever produces share it. */
  familyId: string;
  /** SHA-256 (peppered) of the opaque secret; the plaintext never touches the DB. */
  tokenHash: string;
  expiresAt: Date;
  /** Set when rotated or explicitly revoked; a set value means "no longer valid". */
  revokedAt: Date | null;
  /** The link that superseded this one during rotation. */
  replacedById: Types.ObjectId | null;
  userAgent: string | null;
  ip: string | null;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

const refreshTokenSchema = new Schema<RefreshTokenDoc>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  familyId: { type: String, required: true, index: true },
  tokenHash: { type: String, required: true, index: true },
  // TTL index: expired links are reaped automatically (reuse detection only ever needs
  // links that are still within their 30-day window).
  expiresAt: { type: Date, required: true, expires: 0 },
  revokedAt: { type: Date, default: null },
  replacedById: { type: Schema.Types.ObjectId, default: null },
  userAgent: { type: String, default: null },
  ip: { type: String, default: null },
  lastUsedAt: { type: Date, required: true, default: () => new Date() },
});
applyBaseSchema(refreshTokenSchema, { schemaVersion: 1, optimisticConcurrency: true });

// Guard against model re-compilation across test connect/disconnect cycles.
export const User: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) ?? mongoose.model<UserDoc>('User', userSchema);

export const RefreshToken: Model<RefreshTokenDoc> =
  (mongoose.models.RefreshToken as Model<RefreshTokenDoc>) ??
  mongoose.model<RefreshTokenDoc>('RefreshToken', refreshTokenSchema);
