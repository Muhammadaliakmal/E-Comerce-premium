/**
 * Health routes.
 *
 * `/health` (liveness) and `/ready` (readiness — Mongo + Redis reachable) per the
 * Stage 6 deliverables. Mounted at the app root, outside rate limiting, so probes
 * are never throttled.
 */
import { Router } from 'express';
import { getHealth, makeGetReady, type HealthDeps } from './health.controller.js';

export function healthRoutes(deps: HealthDeps): Router {
  const router = Router();
  router.get('/health', getHealth);
  router.get('/ready', makeGetReady(deps));
  return router;
}
