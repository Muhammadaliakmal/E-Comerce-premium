/**
 * Order routes. Creating an order is idempotent (Article VII: "Idempotency is required on every
 * mutating commerce endpoint") and validated at the edge; a replayed Idempotency-Key returns the
 * stored order instead of charging twice. Reading an order enforces ownership in the service
 * layer (Article IX). The Stripe webhook is mounted separately in app.ts — it needs the raw body.
 */
import { Router } from 'express';
import type { Redis } from 'ioredis';
import { checkoutInputSchema, orderIdParamSchema } from '@cartflow/contracts';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { createOrderController } from './order.controller.js';
import type { OrderService } from './order.service.js';

export interface OrderRoutesDeps {
  service: OrderService;
  redis: Redis;
}

export function orderRoutes(deps: OrderRoutesDeps): Router {
  const router = Router();
  const c = createOrderController(deps.service);
  const idempotent = idempotency(deps.redis);

  router.get('/delivery-options', c.deliveryOptions);
  router.post('/', idempotent, validate({ body: checkoutInputSchema }), c.create);
  router.get('/:id', validate({ params: orderIdParamSchema }), c.get);

  return router;
}
