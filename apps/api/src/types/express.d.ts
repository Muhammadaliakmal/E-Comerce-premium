/**
 * Express request augmentation.
 *
 * Validated input is stashed on `req.validated` by the `validate` middleware rather
 * than reassigning `req.query` (a read-only getter in Express 5). Controllers read
 * from here, never from the raw, untrusted `req.body`/`req.query`.
 */
import 'express';
import type { Role } from '@cartflow/contracts';

declare global {
  namespace Express {
    interface Request {
      /** Zod-parsed request input, populated by the `validate` middleware. */
      validated?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
      /** The authenticated principal, set by the `authenticate` middleware. */
      user?: {
        id: string;
        role: Role;
        email: string;
      };
      /** Stable guest identifier, set by the `guestIdentity` middleware. */
      guestId?: string;
    }
  }
}

export {};
