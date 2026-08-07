/**
 * Identity service — all auth business rules live here (Article VII: services never
 * touch req/res; authorisation is enforced here, per resource).
 *
 * Security properties implemented:
 *  - argon2id password hashing (see password.ts).
 *  - Access JWT (15m) + opaque refresh token (30d), rotated on every use.
 *  - Reuse detection: replaying an already-rotated refresh token revokes the whole
 *    family (Article IX).
 *  - Progressive lockout on repeated login failure.
 *  - Password reset revokes every existing session.
 */
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import type {
  AuthResult,
  LoginInput,
  PublicUser,
  RegisterInput,
  Session,
  SessionList,
} from '@cartflow/contracts';
import { publicUserSchema } from '@cartflow/contracts';
import { TOKEN_TTL } from '@cartflow/config';
import { AppError } from '../../lib/app-error.js';
import { logger } from '../../lib/logger.js';
import * as repo from './auth.repository.js';
import type { UserDoc } from './auth.model.js';
import { hashPassword, verifyPassword } from './password.js';
import { generateSecret, hashSecret, signAccessToken } from './tokens.js';
import type { AuthMailer } from './mailer.js';

/** Per-request context threaded from the controller (never `req` itself). */
export interface AuthContext {
  userAgent: string | null;
  ip: string | null;
  guestId?: string | null;
  /** Family id of the refresh cookie on the current request, for "current session". */
  currentFamilyId?: string | null;
}

/** What login/register/refresh return: the client payload plus the raw refresh cookie value. */
export interface Issued {
  result: AuthResult;
  refresh: string;
  familyId: string;
}

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1_000;
const RESET_TTL_MS = 60 * 60 * 1_000; // 1 hour
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MAX_MS = 30 * 60 * 1_000;

export interface AuthServiceDeps {
  mailer: AuthMailer;
  /**
   * Guest-to-account cart merge, injected by the composition root so auth stays decoupled from
   * the cart module (Article VII: one-directional layers). No-op when absent — the tests that
   * only exercise auth need no cart.
   */
  mergeGuestCart?: (guestId: string, userId: string) => Promise<void>;
}

export type AuthService = ReturnType<typeof createAuthService>;

export function createAuthService(deps: AuthServiceDeps) {
  const { mailer } = deps;

  function toPublicUser(user: UserDoc): PublicUser {
    return publicUserSchema.parse({
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt.toISOString(),
    });
  }

  /** Mint one refresh link and return its cookie value (`<id>.<secret>`). */
  async function mintRefreshLink(
    userId: Types.ObjectId,
    familyId: string,
    ctx: AuthContext,
  ): Promise<{ refresh: string; id: Types.ObjectId }> {
    const secret = generateSecret();
    const doc = await repo.createRefreshToken({
      userId,
      familyId,
      tokenHash: hashSecret(secret),
      expiresAt: new Date(Date.now() + TOKEN_TTL.refreshSeconds * 1_000),
      userAgent: ctx.userAgent,
      ip: ctx.ip,
    });
    return { refresh: `${doc._id.toString()}.${secret}`, id: doc._id };
  }

  /** Start a brand-new session (new family) and issue access + refresh. */
  async function issueSession(user: UserDoc, ctx: AuthContext): Promise<Issued> {
    const familyId = randomUUID();
    const { refresh } = await mintRefreshLink(user._id, familyId, ctx);
    const accessToken = await signAccessToken({
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    });
    return { result: { user: toPublicUser(user), accessToken }, refresh, familyId };
  }

  async function issueEmailVerification(user: UserDoc): Promise<void> {
    const token = generateSecret();
    await repo.setEmailVerification(
      user._id,
      hashSecret(token),
      new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
    );
    await mailer.sendVerificationEmail({ email: user.email, name: user.name }, token);
  }

  /**
   * The guest-to-account merge seam: on login/register, the guest's cart is folded into the
   * account's, not replaced (Stage 7 exit). The actual merge lives in the cart service and is
   * injected, so auth never depends on the cart module.
   */
  async function mergeGuestIdentity(
    guestId: string | null | undefined,
    userId: string,
  ): Promise<void> {
    if (!guestId || !deps.mergeGuestCart) return;
    await deps.mergeGuestCart(guestId, userId);
  }

  function computeLockout(failedCount: number): Date | null {
    if (failedCount < LOCKOUT_THRESHOLD) return null;
    const backoff = Math.min(2 ** (failedCount - LOCKOUT_THRESHOLD) * 60_000, LOCKOUT_MAX_MS);
    return new Date(Date.now() + backoff);
  }

  return {
    async register(input: RegisterInput, ctx: AuthContext): Promise<Issued> {
      const existing = await repo.findUserByEmail(input.email);
      if (existing) throw AppError.conflict('An account with this email already exists.');
      const passwordHash = await hashPassword(input.password);
      const user = await repo.createUser({
        email: input.email,
        passwordHash,
        name: input.name,
      });
      await issueEmailVerification(user);
      await mergeGuestIdentity(ctx.guestId, user._id.toString());
      return issueSession(user, ctx);
    },

    async login(input: LoginInput, ctx: AuthContext): Promise<Issued> {
      const user = await repo.findUserByEmail(input.email);
      if (!user) throw AppError.unauthorized('Email or password is incorrect.');

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new AppError('RATE_LIMITED', 'Too many attempts. Try again in a few minutes.');
      }

      const ok = await verifyPassword(user.passwordHash, input.password);
      if (!ok) {
        const failedCount = user.failedLoginCount + 1;
        await repo.recordLoginFailure(user._id, failedCount, computeLockout(failedCount));
        throw AppError.unauthorized('Email or password is incorrect.');
      }

      await repo.recordLoginSuccess(user._id);
      await mergeGuestIdentity(ctx.guestId, user._id.toString());
      return issueSession(user, ctx);
    },

    async refresh(rawRefresh: string | undefined, ctx: AuthContext): Promise<Issued> {
      const parsed = parseRefresh(rawRefresh);
      if (!parsed) throw AppError.unauthorized('Your session is no longer valid.');

      const link = await repo.findRefreshTokenById(parsed.id);
      if (!link) throw AppError.unauthorized('Your session is no longer valid.');

      // Reuse detection: a revoked (already-rotated) link being presented again means
      // the cookie leaked. Burn the whole family.
      if (link.revokedAt) {
        await repo.revokeFamily(link.familyId);
        logger.warn({ familyId: link.familyId }, 'refresh token reuse detected; family revoked');
        throw AppError.unauthorized('Your session was ended for security. Sign in again.');
      }
      if (link.expiresAt <= new Date()) {
        throw AppError.unauthorized('Your session has expired. Sign in again.');
      }
      if (hashSecret(parsed.secret) !== link.tokenHash) {
        await repo.revokeFamily(link.familyId);
        throw AppError.unauthorized('Your session is no longer valid.');
      }

      const user = await repo.findUserById(link.userId.toString());
      if (!user) {
        await repo.revokeFamily(link.familyId);
        throw AppError.unauthorized('Your session is no longer valid.');
      }

      const minted = await mintRefreshLink(user._id, link.familyId, ctx);
      await repo.markRotated(link._id, minted.id);
      const accessToken = await signAccessToken({
        sub: user._id.toString(),
        role: user.role,
        email: user.email,
      });
      return {
        result: { user: toPublicUser(user), accessToken },
        refresh: minted.refresh,
        familyId: link.familyId,
      };
    },

    async logout(rawRefresh: string | undefined): Promise<void> {
      const parsed = parseRefresh(rawRefresh);
      if (!parsed) return;
      const link = await repo.findRefreshTokenById(parsed.id);
      if (link) await repo.revokeFamily(link.familyId);
    },

    async requestPasswordReset(email: string): Promise<void> {
      const user = await repo.findUserByEmail(email);
      // Always succeed silently — never reveal whether an email is registered.
      if (!user) return;
      const token = generateSecret();
      await repo.setPasswordReset(user._id, hashSecret(token), new Date(Date.now() + RESET_TTL_MS));
      await mailer.sendPasswordReset({ email: user.email, name: user.name }, token);
    },

    async resetPassword(token: string, password: string): Promise<void> {
      const user = await repo.findUserByPasswordResetHash(hashSecret(token));
      if (!user) throw AppError.validation('This reset link is invalid or has expired.');
      const passwordHash = await hashPassword(password);
      await repo.setPassword(user._id, passwordHash);
      // Any session that existed before the reset is no longer trusted.
      await repo.revokeAllUserTokens(user._id);
    },

    async verifyEmail(token: string): Promise<void> {
      const user = await repo.findUserByEmailVerificationHash(hashSecret(token));
      if (!user) throw AppError.validation('This verification link is invalid or has expired.');
      await repo.markEmailVerified(user._id);
    },

    /** Resolve the family id behind a refresh cookie, to mark the "current" session. */
    async currentFamily(rawRefresh: string | undefined): Promise<string | null> {
      const parsed = parseRefresh(rawRefresh);
      if (!parsed) return null;
      const link = await repo.findRefreshTokenById(parsed.id);
      return link?.familyId ?? null;
    },

    async me(userId: string): Promise<PublicUser> {
      const user = await repo.findUserById(userId);
      if (!user) throw AppError.unauthorized();
      return toPublicUser(user);
    },

    async listSessions(userId: string, currentFamilyId: string | null): Promise<SessionList> {
      const links = await repo.listActiveSessions(new Types.ObjectId(userId));
      const sessions: Session[] = links.map((link) => ({
        id: link.familyId,
        createdAt: link.createdAt.toISOString(),
        lastUsedAt: link.lastUsedAt.toISOString(),
        userAgent: link.userAgent,
        ip: link.ip,
        current: link.familyId === currentFamilyId,
      }));
      return { sessions };
    },

    /**
     * Revoke a session. Authorisation is enforced HERE, per resource: a family owned by
     * another user is a 403, not a 404 — proving the check lives in the service, not the
     * route (Stage 7 exit criterion).
     */
    async revokeSession(userId: string, familyId: string): Promise<void> {
      const owner = await repo.findFamilyOwner(familyId);
      if (!owner) throw AppError.notFound('That session does not exist.');
      if (owner.toString() !== userId) {
        throw AppError.forbidden('You cannot manage another account’s sessions.');
      }
      await repo.revokeFamily(familyId);
    },
  };
}

/** Split a `<id>.<secret>` refresh cookie value. */
function parseRefresh(raw: string | undefined): { id: string; secret: string } | null {
  if (!raw) return null;
  const dot = raw.indexOf('.');
  if (dot <= 0 || dot === raw.length - 1) return null;
  return { id: raw.slice(0, dot), secret: raw.slice(dot + 1) };
}
