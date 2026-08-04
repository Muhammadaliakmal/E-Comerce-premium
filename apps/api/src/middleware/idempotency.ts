/**
 * Idempotency for mutating commerce endpoints.
 *
 * Article VII: "Client sends `Idempotency-Key`; server stores key → response for 24h
 * in Redis and replays it on repeat." Article X-grade concurrency: a second request
 * that arrives while the first is still in flight gets a `409`, not a duplicate
 * side effect.
 *
 * Only responses with status < 500 are stored — a transient server error must be
 * retryable, not frozen behind a cached failure.
 */
import type { RequestHandler, Response } from 'express';
import type { Redis } from 'ioredis';
import { AppError, ErrorCode } from '../lib/app-error.js';

const HEADER = 'idempotency-key';
const TTL_MS = 24 * 60 * 60 * 1_000; // 24 hours
const IN_PROGRESS = '__in_progress__';

/** What we persist for a completed request, replayed verbatim on repeat. */
interface StoredResponse {
  status: number;
  body: unknown;
  /** method:path the key was first used on, to reject cross-endpoint reuse. */
  fingerprint: string;
}

function keyFor(idempotencyKey: string): string {
  return `idem:${idempotencyKey}`;
}

/**
 * Build the middleware. `redis` is injected so tests can supply an in-memory double.
 */
export function idempotency(redis: Redis): RequestHandler {
  return (req, res, next) => {
    void handle(redis, req, res, next);
  };
}

async function handle(
  redis: Redis,
  req: Parameters<RequestHandler>[0],
  res: Response,
  next: Parameters<RequestHandler>[2],
): Promise<void> {
  try {
    const rawKey = req.header(HEADER);
    if (!rawKey || rawKey.length < 1 || rawKey.length > 255) {
      throw AppError.validation('An Idempotency-Key header is required for this request.');
    }

    const storeKey = keyFor(rawKey);
    const fingerprint = `${req.method}:${req.path}`;

    // Try to claim the key. NX succeeds only for the very first caller.
    const claimed = await redis.set(storeKey, IN_PROGRESS, 'PX', TTL_MS, 'NX');

    if (claimed !== 'OK') {
      const existing = await redis.get(storeKey);
      if (existing === IN_PROGRESS || existing === null) {
        // A request with this key is still running (or just expired between calls).
        throw new AppError(
          ErrorCode.CONFLICT,
          'A request with this Idempotency-Key is already being processed.',
        );
      }
      const stored = JSON.parse(existing) as StoredResponse;
      if (stored.fingerprint !== fingerprint) {
        throw new AppError(
          ErrorCode.CONFLICT,
          'This Idempotency-Key was already used for a different request.',
        );
      }
      res.setHeader('Idempotent-Replayed', 'true');
      res.status(stored.status).json(stored.body);
      return;
    }

    // First caller: capture the response body, then persist on completion.
    let capturedBody: unknown;
    const originalJson = res.json.bind(res);
    res.json = (body: unknown): Response => {
      capturedBody = body;
      return originalJson(body);
    };

    res.on('finish', () => {
      void persist(redis, storeKey, res.statusCode, capturedBody, fingerprint, req.log);
    });

    next();
  } catch (err) {
    next(err);
  }
}

async function persist(
  redis: Redis,
  storeKey: string,
  status: number,
  body: unknown,
  fingerprint: string,
  log?: { error: (obj: object, msg: string) => void },
): Promise<void> {
  try {
    if (status >= 500 || body === undefined) {
      // Do not freeze a server error behind the key; free it for a genuine retry.
      await redis.del(storeKey);
      return;
    }
    const record: StoredResponse = { status, body, fingerprint };
    await redis.set(storeKey, JSON.stringify(record), 'PX', TTL_MS);
  } catch (err) {
    log?.error({ err }, 'failed to persist idempotency record');
  }
}
