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
