/**
 * Health/readiness domain logic.
 *
 * A service never touches `req`/`res` (Article VII). It answers two questions:
 * "is the process alive?" (liveness) and "can it serve traffic?" (readiness, which
 * depends on Mongo and Redis being reachable).
 */
import type { Redis } from 'ioredis';
import { healthResponseSchema, readyResponseSchema } from '@cartflow/contracts';
import type { HealthResponse, ReadyResponse } from '@cartflow/contracts';
import { pingMongo } from '../../lib/mongoose.js';
import { pingRedis } from '../../lib/redis.js';

/** Liveness: the process is up and can build a valid payload. Never touches deps. */
export function buildHealth(): HealthResponse {
  return healthResponseSchema.parse({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
}

/** Readiness: probe every hard dependency and report per-check reachability. */
export async function checkReadiness(redis: Redis): Promise<ReadyResponse> {
  const [mongo, redisOk] = await Promise.all([pingMongo(), pingRedis(redis)]);
  const ready = mongo && redisOk;
  return readyResponseSchema.parse({
    status: ready ? 'ready' : 'degraded',
    checks: { mongo, redis: redisOk },
    timestamp: new Date().toISOString(),
  });
}
