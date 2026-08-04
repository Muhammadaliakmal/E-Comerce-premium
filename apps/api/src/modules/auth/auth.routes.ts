/**
 * Identity routes.
 *
 * Every mutating route validates its body at the edge (Article VII) and the sensitive
 * ones sit behind a rate limiter (Article IX). Session management routes require a
 * valid access token; per-resource authorisation is still enforced in the service.
 */
import { Router } from 'express';
import type { Redis } from 'ioredis';
import {
  registerInputSchema,
  loginInputSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  emailVerificationSchema,
  sessionIdParamSchema,
} from '@cartflow/contracts';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { createAuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';

export interface AuthRoutesDeps {
  service: AuthService;
  redis?: Redis | undefined;
}

export function authRoutes(deps: AuthRoutesDeps): Router {
  const router = Router();
  const c = createAuthController(deps.service);
  const window = 15 * 60 * 1_000;

  // Sensitive credential endpoints: coarse per-IP protection on top of per-account
  // lockout. Refresh is used routinely, so it gets a looser limit.
  const sensitive = createRateLimiter({
    windowMs: window,
    limit: 100,
    redis: deps.redis,
    prefix: 'rl:auth:',
  });
  const refreshLimit = createRateLimiter({
    windowMs: window,
    limit: 240,
    redis: deps.redis,
    prefix: 'rl:refresh:',
  });

  router.post('/register', sensitive, validate({ body: registerInputSchema }), c.register);
  router.post('/login', sensitive, validate({ body: loginInputSchema }), c.login);
  router.post('/refresh', refreshLimit, c.refresh);
  router.post('/logout', c.logout);

  router.post(
    '/password/forgot',
    sensitive,
    validate({ body: passwordResetRequestSchema }),
    c.requestPasswordReset,
  );
  router.post(
    '/password/reset',
    sensitive,
    validate({ body: passwordResetSchema }),
    c.resetPassword,
  );
  router.post('/email/verify', validate({ body: emailVerificationSchema }), c.verifyEmail);

  router.get('/me', authenticate.required(), c.me);
  router.get('/sessions', authenticate.required(), c.listSessions);
  router.delete(
    '/sessions/:id',
    authenticate.required(),
    validate({ params: sessionIdParamSchema }),
    c.revokeSession,
  );

  return router;
}
