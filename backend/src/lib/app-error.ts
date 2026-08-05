/**
 * The one and only application error type.
 *
 * Article VII: "A single `AppError` class and one terminal error middleware.
 * Responses are always `{ error: { code, message, details?, requestId } }`. `code`
 * is a stable machine string; `message` is human, plain, and never leaks an
 * internal cause."
 *
 * Anything thrown that is not an `AppError` is treated by the terminal middleware
 * as an unexpected 500 with a generic message — the real cause is logged, never
 * returned.
 */

/**
 * Stable, machine-readable error codes. Clients switch on these; they must not
 * change once shipped. Add new codes here rather than inventing strings inline.
 */
export const ErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL: 'INTERNAL',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** The HTTP status paired with each code. Kept beside the codes so they never drift. */
const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export interface AppErrorOptions {
  /** Structured, client-safe detail (e.g. per-field validation issues). */
  details?: unknown;
  /** The underlying cause — logged for diagnosis, never sent to the client. */
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;
  /** Distinguishes deliberate, client-facing errors from unexpected crashes. */
  readonly expected = true;

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    if (options.details !== undefined) this.details = options.details;
    Error.captureStackTrace?.(this, AppError);
  }

  /** Type guard used by the error middleware. */
  static is(value: unknown): value is AppError {
    return value instanceof AppError;
  }

  // Ergonomic factories for the common cases. Each carries a sensible default
  // message that call sites can override.
  static validation(message = 'The request is invalid.', details?: unknown): AppError {
    return new AppError(ErrorCode.VALIDATION_FAILED, message, { details });
  }
  static unauthorized(message = 'Sign in to continue.'): AppError {
    return new AppError(ErrorCode.UNAUTHORIZED, message);
  }
  static forbidden(message = 'You do not have access to this.'): AppError {
    return new AppError(ErrorCode.FORBIDDEN, message);
  }
  static notFound(message = 'Not found.'): AppError {
    return new AppError(ErrorCode.NOT_FOUND, message);
  }
  static conflict(message = 'That conflicts with the current state.', details?: unknown): AppError {
    return new AppError(ErrorCode.CONFLICT, message, { details });
  }
  static serviceUnavailable(message = 'A dependency is unavailable. Try again shortly.'): AppError {
    return new AppError(ErrorCode.SERVICE_UNAVAILABLE, message);
  }
}
