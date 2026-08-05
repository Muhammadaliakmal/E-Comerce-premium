/**
 * Edge validation.
 *
 * Article VII: "Every route parses `body`, `params`, and `query` through a Zod
 * schema from `@cartflow/contracts` before the controller runs. An unvalidated route
 * is a defect." Parsed, typed values land on `req.validated`; controllers read from
 * there and never touch the raw request.
 */
import type { RequestHandler, Request } from 'express';
import type { ZodTypeAny, infer as ZodInfer } from 'zod';
import { AppError } from '../lib/app-error.js';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

interface FieldIssue {
  path: string;
  message: string;
}

/**
 * Build a middleware that validates the named request parts against Zod schemas.
 * On failure it throws a single `VALIDATION_FAILED` error whose `details` list every
 * offending field, so the client can render inline errors without guessing.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const issues: FieldIssue[] = [];
    const validated: NonNullable<Request['validated']> = {};

    for (const part of ['body', 'params', 'query'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            path: [part, ...issue.path.map(String)].join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) {
      next(AppError.validation('Some fields need attention.', issues));
      return;
    }

    req.validated = validated;
    next();
  };
}

/**
 * Typed accessor for a validated part. Pass the same schema used in `validate` to
 * recover the inferred type at the controller with no cast.
 *
 * @example
 * const body = validated(req, 'body', createThingSchema);
 */
export function validated<S extends ZodTypeAny>(
  req: Request,
  part: 'body' | 'params' | 'query',
  _schema: S,
): ZodInfer<S> {
  return req.validated?.[part] as ZodInfer<S>;
}
