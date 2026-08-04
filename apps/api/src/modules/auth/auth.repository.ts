/**
 * Identity persistence. The only layer that touches Mongoose (Article VII). Returns
 * plain objects so the service never handles hydrated documents.
 */
import { Types } from 'mongoose';
import type { Role } from '@cartflow/contracts';
import { User, RefreshToken, type UserDoc, type RefreshTokenDoc } from './auth.model.js';

// ---- Users ----------------------------------------------------------------

export interface NewUser {
  email: string;
  passwordHash: string;
  name: string;
  role?: Role;
}

export async function createUser(input: NewUser): Promise<UserDoc> {
  const doc = await User.create(input);
  return doc.toObject();
}

export function findUserByEmail(email: string): Promise<UserDoc | null> {
  return User.findOne({ email }).lean<UserDoc>().exec();
}

export function findUserById(id: string): Promise<UserDoc | null> {
  if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
  return User.findById(id).lean<UserDoc>().exec();
}

/** Reset the lockout counters after a successful login. */
export async function recordLoginSuccess(id: Types.ObjectId): Promise<void> {
  await User.updateOne({ _id: id }, { $set: { failedLoginCount: 0, lockedUntil: null } }).exec();
}

/** Persist the new failure count and (optional) lockout window. */
export async function recordLoginFailure(
  id: Types.ObjectId,
  failedLoginCount: number,
  lockedUntil: Date | null,
): Promise<void> {
  await User.updateOne({ _id: id }, { $set: { failedLoginCount, lockedUntil } }).exec();
}

/** Set a new password hash and clear any outstanding reset token. */
export async function setPassword(id: Types.ObjectId, passwordHash: string): Promise<void> {
  await User.updateOne(
    { _id: id },
    { $set: { passwordHash, passwordReset: { tokenHash: null, expiresAt: null } } },
  ).exec();
}

export async function setEmailVerification(
  id: Types.ObjectId,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> {
  await User.updateOne(
    { _id: id },
    { $set: { emailVerification: { tokenHash, expiresAt } } },
  ).exec();
}

export async function markEmailVerified(id: Types.ObjectId): Promise<void> {
  await User.updateOne(
    { _id: id },
    { $set: { emailVerified: true, emailVerification: { tokenHash: null, expiresAt: null } } },
  ).exec();
}

export async function setPasswordReset(
  id: Types.ObjectId,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> {
  await User.updateOne({ _id: id }, { $set: { passwordReset: { tokenHash, expiresAt } } }).exec();
}

export function findUserByEmailVerificationHash(tokenHash: string): Promise<UserDoc | null> {
  return User.findOne({
    'emailVerification.tokenHash': tokenHash,
    'emailVerification.expiresAt': { $gt: new Date() },
  })
    .lean<UserDoc>()
    .exec();
}

export function findUserByPasswordResetHash(tokenHash: string): Promise<UserDoc | null> {
  return User.findOne({
    'passwordReset.tokenHash': tokenHash,
    'passwordReset.expiresAt': { $gt: new Date() },
  })
    .lean<UserDoc>()
    .exec();
}

// ---- Refresh tokens (sessions) --------------------------------------------

export interface NewRefreshToken {
  userId: Types.ObjectId;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
}

export async function createRefreshToken(input: NewRefreshToken): Promise<RefreshTokenDoc> {
  const doc = await RefreshToken.create({ ...input, lastUsedAt: new Date() });
  return doc.toObject();
}

export function findRefreshTokenById(id: string): Promise<RefreshTokenDoc | null> {
  if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
  return RefreshToken.findById(id).lean<RefreshTokenDoc>().exec();
}

/** Mark a link rotated: revoked, pointing at its successor. */
export async function markRotated(id: Types.ObjectId, replacedById: Types.ObjectId): Promise<void> {
  await RefreshToken.updateOne(
    { _id: id },
    { $set: { revokedAt: new Date(), replacedById, lastUsedAt: new Date() } },
  ).exec();
}

/** Revoke every link in a family — used on logout and on reuse detection. */
export async function revokeFamily(familyId: string): Promise<void> {
  await RefreshToken.updateMany(
    { familyId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  ).exec();
}

/** Revoke every active session a user has — used after a password reset. */
export async function revokeAllUserTokens(userId: Types.ObjectId): Promise<void> {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  ).exec();
}

/** The owning user of a family, or null if the family is unknown. */
export async function findFamilyOwner(familyId: string): Promise<Types.ObjectId | null> {
  const link = await RefreshToken.findOne({ familyId }).select('userId').lean<{
    userId: Types.ObjectId;
  }>();
  return link?.userId ?? null;
}

/** Active sessions for a user: one live link per family. */
export function listActiveSessions(userId: Types.ObjectId): Promise<RefreshTokenDoc[]> {
  return RefreshToken.find({ userId, revokedAt: null, expiresAt: { $gt: new Date() } })
    .sort({ lastUsedAt: -1 })
    .lean<RefreshTokenDoc[]>()
    .exec();
}
