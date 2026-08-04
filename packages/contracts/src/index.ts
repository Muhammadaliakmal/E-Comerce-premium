/**
 * @cartflow/contracts — the single source of truth for shapes crossing the wire.
 *
 * Zod schemas here are imported by BOTH the API (to validate at the edge) and the
 * web client (to type responses). Neither app re-defines a shape the other owns
 * (CLAUDE.md, Shared / contracts).
 *
 * Domain contracts (product, cart, order, auth) are added in their stages. This
 * file starts with the cross-cutting primitives Stage 6 needs.
 */
import { z } from 'zod';

/**
 * The one and only error envelope. Every API error response is this shape
 * (Article VII — one error shape).
 */
export const errorResponseSchema = z.object({
  error: z.object({
    /** Stable, machine-readable string, e.g. "VALIDATION_FAILED". */
    code: z.string(),
    /** Human, plain-language message. Never leaks an internal cause. */
    message: z.string(),
    /** Optional structured detail (e.g. per-field validation issues). */
    details: z.unknown().optional(),
    /** Request-scoped correlation id (Article VII / IX logging). */
    requestId: z.string(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

/** Liveness probe response — GET /health (Stage 6). */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number(),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/** Readiness probe response — GET /ready (Stage 6). Reports dependency reachability. */
export const readyResponseSchema = z.object({
  status: z.enum(['ready', 'degraded']),
  checks: z.object({
    mongo: z.boolean(),
    redis: z.boolean(),
  }),
  timestamp: z.string(),
});
export type ReadyResponse = z.infer<typeof readyResponseSchema>;

/**
 * Cursor-pagination query primitive. Pagination is cursor-based on an indexed
 * sort key — never deep `skip` (Article VII).
 */
export const cursorPaginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});
export type CursorPaginationQuery = z.infer<typeof cursorPaginationQuerySchema>;

/** Envelope for a cursor-paginated list response. */
export const paginatedSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  });

// ---------------------------------------------------------------------------
// Identity (Stage 7). Shapes shared by the auth API and the web client.
// ---------------------------------------------------------------------------

/** Normalised email: trimmed and lower-cased before validation. */
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.');

/**
 * Password policy at the boundary. Deliberately length-based, not composition-based
 * (length beats character-class rules). Hashing is argon2id, server-side only.
 */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.');

export const roleSchema = z.enum(['customer', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const registerInputSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1, 'Enter your name.').max(80),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: emailSchema,
  // Not the policy schema: never reveal length rules on the login form.
  password: z.string().min(1, 'Enter your password.').max(128),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const passwordResetRequestSchema = z.object({ email: emailSchema });
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

export const passwordResetSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type PasswordReset = z.infer<typeof passwordResetSchema>;

export const emailVerificationSchema = z.object({ token: z.string().min(1) });
export type EmailVerification = z.infer<typeof emailVerificationSchema>;

/** The user shape the client is allowed to see — never the hash or security fields. */
export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
  emailVerified: z.boolean(),
  createdAt: z.string(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

/** Login/register/refresh response: the user plus a short-lived access token. */
export const authResultSchema = z.object({
  user: publicUserSchema,
  accessToken: z.string(),
});
export type AuthResult = z.infer<typeof authResultSchema>;

/** One authenticated session (a refresh-token family), for the session manager. */
export const sessionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string(),
  userAgent: z.string().nullable(),
  ip: z.string().nullable(),
  /** True for the session making the request. */
  current: z.boolean(),
});
export type Session = z.infer<typeof sessionSchema>;

export const sessionListSchema = z.object({ sessions: z.array(sessionSchema) });
export type SessionList = z.infer<typeof sessionListSchema>;

export const sessionIdParamSchema = z.object({ id: z.string().min(1) });
export type SessionIdParam = z.infer<typeof sessionIdParamSchema>;
