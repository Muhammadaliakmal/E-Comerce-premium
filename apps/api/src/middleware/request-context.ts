/**
 * Request-scoped logging and correlation id.
 *
 * Stage 6 deliverable: "Pino + `pino-http` with request-scoped `requestId`". Every
 * request gets a stable id (honouring an inbound `X-Request-Id` if present), that id
 * is echoed on the response, and `req.log` is a child logger already bound to it.
 */
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { logger } from '../lib/logger.js';

/** Header used to accept and echo a correlation id across services. */
export const REQUEST_ID_HEADER = 'x-request-id';

export const requestContext = pinoHttp({
  logger,
  // Reuse an inbound id when a caller/proxy supplies one; otherwise mint a uuid.
  genReqId(req: IncomingMessage, res: ServerResponse): string {
    const existing = req.headers[REQUEST_ID_HEADER];
    const id = (Array.isArray(existing) ? existing[0] : existing) ?? randomUUID();
    res.setHeader(REQUEST_ID_HEADER, id);
    return id;
  },
  // Quieten the two health probes — they would otherwise dominate the log.
  autoLogging: {
    ignore: (req: IncomingMessage) => req.url === '/health' || req.url === '/ready',
  },
});

/** Read the correlation id off a request, for error envelopes and downstream calls. */
export function getRequestId(req: { id?: unknown }): string {
  return typeof req.id === 'string' ? req.id : String(req.id ?? 'unknown');
}
