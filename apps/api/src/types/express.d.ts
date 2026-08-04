/**
 * Express request augmentation.
 *
 * Validated input is stashed on `req.validated` by the `validate` middleware rather
 * than reassigning `req.query` (a read-only getter in Express 5). Controllers read
 * from here, never from the raw, untrusted `req.body`/`req.query`.
 */
import 'express';

declare global {
  namespace Express {
    interface Request {
      /** Zod-parsed request input, populated by the `validate` middleware. */
      validated?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
    }
  }
}

export {};
