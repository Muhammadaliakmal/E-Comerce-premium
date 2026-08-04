/**
 * Catalog routes — public storefront reads.
 *
 * The list route doubles as search, so it sits behind a rate limiter (Article IX:
 * "Rate limiting on auth, checkout, and search"). Both routes validate their input at
 * the edge (Article VII) with schemas from `@cartflow/contracts`.
 */
import { Router } from 'express';
import type { Redis } from 'ioredis';
import { catalogQuerySchema, productSlugParamSchema } from '@cartflow/contracts';
import { validate } from '../../middleware/validate.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { createCatalogController } from './catalog.controller.js';
import type { CatalogService } from './catalog.service.js';

export interface CatalogRoutesDeps {
  service: CatalogService;
  redis?: Redis | undefined;
}

export function catalogRoutes(deps: CatalogRoutesDeps): Router {
  const router = Router();
  const c = createCatalogController(deps.service);

  // Search/browse is the most-hit and most-abusable read; cap it per IP.
  const searchLimit = createRateLimiter({
    windowMs: 60 * 1_000,
    limit: 120,
    redis: deps.redis,
    prefix: 'rl:catalog:',
  });

  router.get('/products', searchLimit, validate({ query: catalogQuerySchema }), c.list);
  router.get('/products/:slug', validate({ params: productSlugParamSchema }), c.detail);

  return router;
}
