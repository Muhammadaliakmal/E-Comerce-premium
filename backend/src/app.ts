/**
 * Express application assembly.
 *
 * `buildApp` wires middleware and routes but never calls `listen` — so tests can
 * drive it in-process with Supertest, and `server.ts` owns the network and lifecycle.
 * Dependencies (Redis) are injected, keeping the app testable with in-memory doubles.
 *
 * Middleware order is deliberate: correlation first (so every later log is bound to a
 * request id), then security, then body parsing, then routes, and finally the single
 * terminal error handler.
 */
import express, { type Express, type RequestHandler } from 'express';
import helmetImport from 'helmet';
import cors, { type CorsOptions } from 'cors';
import cookieParser from 'cookie-parser';
import type { Redis } from 'ioredis';
import { env, stripeConfig } from './config/env.js';
import { requestContext } from './middleware/request-context.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { guestIdentity } from './middleware/guest-identity.js';
import { authenticate } from './middleware/authenticate.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { createCatalogService } from './modules/catalog/catalog.service.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { createCartService } from './modules/cart/cart.service.js';
import { orderRoutes } from './modules/order/order.routes.js';
import { createOrderService } from './modules/order/order.service.js';
import { orderWebhookHandler } from './modules/order/order.controller.js';
import { createStripeGateway, type PaymentGateway } from './modules/order/payment.gateway.js';
import { noopMailer } from './modules/auth/mailer.js';
import type { AuthMailer } from './modules/auth/mailer.js';
import { AppError } from './lib/app-error.js';

/**
 * helmet ships dual `.d.mts`/`.d.cts` typings that export the middleware as a *named* default with
 * no `types` condition in its `exports`. On a clean install (Vercel) a resolver types the default
 * as the non-callable module namespace, breaking the build — even though at runtime our ESM entry
 * loads helmet's `index.mjs`, whose default IS the middleware factory. The value is correct; only
 * the compile-time type is wrong, so force it through `unknown` (never `any`).
 */
const helmet = helmetImport as unknown as () => RequestHandler;

export interface AppDeps {
  /** Redis client — required for the readiness probe and shared rate-limit store. */
  redis: Redis;
  /** Outbound auth mail. Defaults to a no-op until delivery lands in Stage 10. */
  mailer?: AuthMailer;
  /**
   * Payment gateway override. Tests inject a fake; omit in production to build the Stripe gateway
   * from config (null when unconfigured, so checkout answers 503 rather than failing to boot).
   * Pass `null` explicitly to force the unconfigured path.
   */
  paymentGateway?: PaymentGateway | null;
  /** Notified with an order id after payment is reconciled — wired to enqueue the confirmation mail. */
  onOrderPaid?: (orderId: string) => Promise<void>;
}

/** CORS restricted to the explicit allowlist. Same-origin/server calls (no Origin) pass. */
function corsOptions(): CorsOptions {
  const allowlist = new Set(env.CORS_ORIGINS);
  return {
    origin(origin, callback) {
      if (!origin || allowlist.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError('FORBIDDEN', 'This origin is not allowed.'));
    },
    credentials: true,
  };
}

export function buildApp(deps: AppDeps): Express {
  const app = express();

  // Behind a proxy/load balancer in production; trust it so req.ip is the client.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // 1. Correlation + request logging.
  app.use(requestContext);

  // 2. Security headers, CORS allowlist (Article IX).
  app.use(helmet());
  app.use(cors(corsOptions()));

  // Payments + orders. The gateway is injected in tests; otherwise built from Stripe config.
  const stripe = stripeConfig();
  const paymentGateway =
    deps.paymentGateway !== undefined
      ? deps.paymentGateway
      : stripe
        ? createStripeGateway(stripe)
        : null;
  const orderService = createOrderService({
    gateway: paymentGateway,
    ...(deps.onOrderPaid ? { onOrderPaid: deps.onOrderPaid } : {}),
  });

  // The Stripe webhook is mounted here, before the JSON parser, so its handler receives the raw
  // request bytes the signature is computed over (Article IX). It carries no idempotency
  // middleware — reconciliation is idempotent by Stripe event.id inside the service.
  app.post('/api/orders/webhook', express.raw({ type: '*/*' }), orderWebhookHandler(orderService));

  // Body size cap + cookie parsing for every other route (Article IX).
  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(cookieParser(env.JWT_REFRESH_SECRET));

  // 3. Health probes — mounted before rate limiting so they are never throttled.
  app.use(healthRoutes({ redis: deps.redis }));

  // 4. Baseline rate limit for all application traffic. A shared Redis store is used
  //    everywhere except the test environment, which uses an in-process store to stay
  //    independent of a live Redis. Stricter per-route limits (auth, checkout, search)
  //    are layered on in their stages.
  const rateLimitRedis = env.NODE_ENV === 'test' ? undefined : deps.redis;
  app.use(
    createRateLimiter({
      windowMs: 15 * 60 * 1_000,
      limit: 300,
      redis: rateLimitRedis,
      prefix: 'rl:g:',
    }),
  );

  // 5. Guest identity, then a soft authentication pass so any route can read req.user.
  app.use(guestIdentity);
  app.use(authenticate.optional());

  // 6. Application routes. Cart is built first so auth can fold a guest cart into the account
  //    on login without the auth module depending on the cart module (injected merge seam).
  const cartService = createCartService();

  const authService = createAuthService({
    mailer: deps.mailer ?? noopMailer,
    mergeGuestCart: (guestId, userId) =>
      cartService.mergeCarts(guestId, userId).then(() => undefined),
  });
  app.use('/api/auth', authRoutes({ service: authService, redis: rateLimitRedis }));

  const catalogService = createCatalogService();
  app.use('/api/catalog', catalogRoutes({ service: catalogService, redis: rateLimitRedis }));

  app.use('/api/cart', cartRoutes({ service: cartService, redis: deps.redis }));

  app.use('/api/orders', orderRoutes({ service: orderService, redis: deps.redis }));

  // 7. Fallthrough 404, then the one terminal error handler.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
