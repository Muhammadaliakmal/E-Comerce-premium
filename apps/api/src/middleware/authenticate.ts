/**
 * Access-token authentication.
 *
 * Reads the `Authorization: Bearer <jwt>` header and, on a valid token, populates
 * `req.user`. `required()` rejects an absent/invalid token with 401; `optional()`
 * lets the request continue anonymously (used where a route serves both).
 *
 * Note: this establishes *identity*, not *authorisation*. Per-resource authorisation
 * is enforced in the service layer (Article IX).
 */
import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';

function bearer(req: Parameters<RequestHandler>[0]): string | undefined {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) return undefined;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : undefined;
}

function build(required: boolean): RequestHandler {
  return (req, _res, next) => {
    const token = bearer(req);
    if (!token) {
      if (required) return next(AppError.unauthorized());
      return next();
    }
    verifyAccessToken(token)
      .then((claims) => {
        req.user = { id: claims.sub, role: claims.role, email: claims.email };
        next();
      })
      .catch(() => {
        if (required) next(AppError.unauthorized('Your session has expired. Sign in again.'));
        else next();
      });
  };
}

export const authenticate = {
  required: (): RequestHandler => build(true),
  optional: (): RequestHandler => build(false),
};
