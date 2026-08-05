/**
 * Rate limiting.
 *
 * Article IX: "Rate limiting on auth, checkout, and search." This module builds
 * limiters backed by Redis in a real deployment (so limits are shared across
 * instances) and by an in-process store when no client is supplied — which is what
 * the integration tests use, keeping them free of a live Redis.
 *
 * A tripped limit is funnelled through the one error envelope via `next(AppError)`,
 * never express-rate-limit's default plaintext response.
 */
import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import type { Redis } from 'ioredis';
import { AppError, ErrorCode } from '../lib/app-error.js';

export interface RateLimiterOptions {
  /** Window length in milliseconds. */
  windowMs: number;
  /** Max requests per window per key (IP by default). */
  limit: number;
  /** Redis client for a shared store; omit for an in-process store (tests). */
  redis?: Redis | undefined;
  /** Key prefix so distinct limiters do not collide in Redis. */
  prefix?: string;
}

/** Create a configured limiter. Reused for a general limiter and stricter ones. */
export function createRateLimiter(options: RateLimiterOptions): RateLimitRequestHandler {
  const { windowMs, limit, redis, prefix = 'rl:' } = options;

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(redis
      ? {
          store: new RedisStore({
            sendCommand: (...args: string[]) =>
              redis.call(...(args as [string, ...string[]])) as Promise<never>,
            prefix,
          }),
        }
      : {}),
    handler: (_req, _res, next) => {
      next(new AppError(ErrorCode.RATE_LIMITED, 'Too many requests. Please slow down.'));
    },
  });
}
