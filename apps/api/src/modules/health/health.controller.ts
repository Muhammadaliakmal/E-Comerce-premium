/**
 * Health/readiness HTTP adapters.
 *
 * Controllers translate between HTTP and the service; they hold no logic
 * (Article VII). The readiness endpoint returns 503 when degraded so orchestrators
 * and load balancers can act on the status code alone.
 */
import type { RequestHandler } from 'express';
import type { Redis } from 'ioredis';
import { buildHealth, checkReadiness } from './health.service.js';

export interface HealthDeps {
  redis: Redis;
}

/** GET /health — liveness. Always 200 while the event loop is turning. */
export const getHealth: RequestHandler = (_req, res) => {
  res.status(200).json(buildHealth());
};

/** GET /ready — readiness. 200 when every dependency is reachable, else 503. */
export function makeGetReady(deps: HealthDeps): RequestHandler {
  return async (_req, res) => {
    const report = await checkReadiness(deps.redis);
    res.status(report.status === 'ready' ? 200 : 503).json(report);
  };
}
