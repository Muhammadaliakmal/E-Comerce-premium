/**
 * Cart routes. Reads are open; every mutation is idempotent (Article VII: "Idempotency is
 * required on every mutating commerce endpoint") and validated at the edge. The cart identity
 * (user or guest) is resolved in the controller from middleware already run in app.ts.
 */
import { Router } from 'express';
import type { Redis } from 'ioredis';
import { addToCartSchema, cartLineIdParamSchema, updateCartLineSchema } from '@cartflow/contracts';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { createCartController } from './cart.controller.js';
import type { CartService } from './cart.service.js';

export interface CartRoutesDeps {
  service: CartService;
  redis: Redis;
}

export function cartRoutes(deps: CartRoutesDeps): Router {
  const router = Router();
  const c = createCartController(deps.service);
  const idempotent = idempotency(deps.redis);

  router.get('/', c.get);
  router.post('/items', idempotent, validate({ body: addToCartSchema }), c.add);
  router.patch(
    '/items/:lineId',
    idempotent,
    validate({ params: cartLineIdParamSchema, body: updateCartLineSchema }),
    c.update,
  );
  router.delete(
    '/items/:lineId',
    idempotent,
    validate({ params: cartLineIdParamSchema }),
    c.remove,
  );

  return router;
}
