/**
 * Redis client factory.
 *
 * One place creates ioredis connections so options (TLS, retry, error logging) stay
 * consistent. The app client is created at boot and injected into the middleware
 * that needs it (idempotency, rate limiting) — nothing imports a hidden singleton,
 * which keeps everything testable with an in-memory double.
 */
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/** The only options callers vary. Kept narrow so the constructor literal stays concrete. */
export interface CreateRedisOptions {
  /** `null` for BullMQ (never abort blocking commands); default finite retries otherwise. */
  maxRetriesPerRequest?: number | null;
}

/**
 * Create a general-purpose Redis client for cache/idempotency/rate-limit use.
 * `lazyConnect` defers the socket until the first command (or an explicit
 * `connect()`), so importing this module never opens a connection as a side effect.
 */
export function createRedis(options: CreateRedisOptions = {}): Redis {
  // The literal is left un-annotated on purpose: annotating it as RedisOptions pulls
  // in ioredis's optional props whose `| undefined` members clash with the
  // constructor's stricter param under exactOptionalPropertyTypes. maxRetriesPerRequest
  // is spread in only when explicitly provided, so no key is ever set to undefined.
  const client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableReadyCheck: true,
    retryStrategy: (times: number) => Math.min(times * 200, 2_000),
    ...(options.maxRetriesPerRequest !== undefined
      ? { maxRetriesPerRequest: options.maxRetriesPerRequest }
      : {}),
  });
  client.on('error', (err: unknown) => logger.error({ err }, 'redis client error'));
  return client;
}

/**
 * A BullMQ-suitable connection. BullMQ requires `maxRetriesPerRequest: null` so its
 * blocking commands are never aborted mid-wait.
 */
export function createBullConnection(): Redis {
  return createRedis({ maxRetriesPerRequest: null });
}

/** Ping a client with a short deadline; used by the readiness probe. */
export async function pingRedis(client: Redis, timeoutMs = 1_000): Promise<boolean> {
  try {
    const pong = await Promise.race([
      client.ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('redis ping timeout')), timeoutMs),
      ),
    ]);
    return pong === 'PONG';
  } catch {
    return false;
  }
}
