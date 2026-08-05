/**
 * The single terminal error middleware.
 *
 * Article VII: "One error shape. A single `AppError` class and one terminal error
 * middleware. Responses are always `{ error: { code, message, details?, requestId } }`."
 *
 * Deliberate `AppError`s are returned faithfully. Everything else — including
 * body-parser failures and genuine crashes — is mapped to a safe envelope; the real
 * cause is logged against the request id and never sent to the client.
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ErrorResponse } from '@cartflow/contracts';
import { AppError, ErrorCode } from '../lib/app-error.js';
import { getRequestId } from './request-context.js';

/** Body-parser and Express errors carry `type`/`status`; narrow without `any`. */
interface HttpishError {
  type?: string;
  status?: number;
  statusCode?: number;
  expose?: boolean;
  message?: string;
}

function fromInfrastructure(err: unknown): AppError | null {
  if (typeof err !== 'object' || err === null) return null;
  const e = err as HttpishError;

  if (e.type === 'entity.too.large') {
    return new AppError(ErrorCode.PAYLOAD_TOO_LARGE, 'The request body is too large.');
  }
  if (e.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    return AppError.validation('The request body is not valid JSON.');
  }
  return null;
}

/** 404 for any route that matched nothing. Registered after all routes. */
export const notFound: RequestHandler = (_req, _res, next) => {
  next(AppError.notFound('That endpoint does not exist.'));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = getRequestId(req);
  const appError = AppError.is(err) ? err : fromInfrastructure(err);

  if (appError) {
    // A deliberate, client-facing error. Log at info; it is expected traffic.
    req.log?.info({ code: appError.code, err: appError }, 'handled application error');
    const body: ErrorResponse = {
      error: {
        code: appError.code,
        message: appError.message,
        requestId,
        ...(appError.details === undefined ? {} : { details: appError.details }),
      },
    };
    res.status(appError.status).json(body);
    return;
  }

  // An unexpected error: log the real cause, return a generic 500.
  req.log?.error({ err }, 'unhandled error');
  const body: ErrorResponse = {
    error: {
      code: ErrorCode.INTERNAL,
      message: 'Something went wrong on our side. Please try again.',
      requestId,
    },
  };
  res.status(500).json(body);
};
