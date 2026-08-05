/**
 * Application logger.
 *
 * Pino, with request-scoped correlation handled by `pino-http` (see
 * `middleware/request-context.ts`). Article IX: "Never log tokens, passwords, card
 * data, or full addresses" — the redaction paths below enforce that centrally so no
 * call site has to remember.
 */
import { pino } from 'pino';
import { env } from '../config/env.js';

/**
 * Paths Pino redacts before anything is written. Covers the common shapes these
 * secrets travel in: request headers, bodies, and nested auth/address objects.
 */
const redactPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordConfirm',
  '*.accessToken',
  '*.refreshToken',
  '*.token',
  '*.cardNumber',
  '*.cvc',
  '*.address',
  '*.shippingAddress',
  '*.billingAddress',
];

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: { paths: redactPaths, censor: '[redacted]' },
  base: { service: 'cartflow-api' },
  // Human-readable, colourised output in dev only. Test and production emit plain
  // structured JSON — no transport worker thread to slow the suite or the box.
  ...(env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
        },
      }
    : {}),
});

export type Logger = typeof logger;
