/**
 * Boot-time environment configuration.
 *
 * Article IX (Security law): "Secrets come from the environment and are parsed by
 * Zod at boot. The process refuses to start on an invalid or missing config."
 *
 * This module parses `process.env` exactly once, at import time. If anything is
 * missing or malformed it throws a readable, aggregated message and the process
 * never reaches `listen()`. Nothing else in the app reads `process.env` directly —
 * they import the frozen `env` object from here.
 */
import { z } from 'zod';

/** Comma-separated origin list → a validated, de-duplicated string array. */
const originList = z
  .string()
  .min(1, 'at least one origin is required')
  .transform((raw) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  )
  .pipe(z.array(z.string().url()).min(1));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  /** Port the HTTP server binds to. */
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),

  /** Mongo connection string. A replica set is required for transactions. */
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  /** Redis connection string — cache, rate limiting, idempotency, BullMQ. */
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),

  /** Secret signing the short-lived access JWT (Article IX). */
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),

  /** Secret for hashing refresh tokens and signing the guest cookie. */
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),

  /**
   * Domain the auth cookies are scoped to. Empty means host-only — the cookie binds to whatever
   * host served it, which is what a cross-origin/proxied deploy needs (a `Domain=localhost` on a
   * *.vercel.app response is rejected by the browser). Set it only to share cookies across
   * subdomains of one registrable domain. Defaults to localhost for local dev.
   */
  COOKIE_DOMAIN: z.string().default('localhost'),

  /** Explicit CORS allowlist. No wildcard in any environment. */
  CORS_ORIGINS: originList,

  /** Maximum accepted request body size (Article IX — body size cap). */
  BODY_LIMIT: z.string().default('100kb'),

  /** Pino log level. */
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // ---- Media storage (S3-compatible) --------------------------------------
  // Optional as a group: the API and catalog reads boot without it. The image
  // derivative worker requires a complete config and refuses to run otherwise
  // (checked via `s3Config()`), keeping the fail-fast contract at the worker edge.
  S3_BUCKET: z.string().min(1).optional(),
  S3_REGION: z.string().min(1).default('us-east-1'),
  /** Custom endpoint for S3-compatible stores (MinIO, R2); omit for AWS S3. */
  S3_ENDPOINT: z.string().url().optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  /** Public base URL derivatives are served from, e.g. a CDN in front of the bucket. */
  S3_PUBLIC_URL: z.string().url().optional(),
  /** Path-style addressing, required by most S3-compatible stores. */
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .default('false'),
});

/** The validated shape, inferred from the schema — the single config type. */
export type Env = z.infer<typeof envSchema>;

/**
 * Parse and return the environment. Exported for tests, which pass an explicit
 * source rather than mutating `process.env`.
 *
 * @throws a single Error listing every invalid/missing key when parsing fails.
 */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(
    `Invalid environment configuration. The API cannot start.\n${issues}\n` +
      `See .env.example for the required variables.`,
  );
}

/**
 * The frozen, validated environment. Importing this module parses immediately, so
 * a bad config fails at startup — before any server, database, or queue is touched.
 */
export const env: Env = parseEnv();

/** Convenience flags derived from NODE_ENV. */
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

/** A complete, validated media-storage configuration. */
export interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl: string;
  forcePathStyle: boolean;
}

/**
 * The media-storage config if every required part is present, else `null`. Callers
 * that need storage (the image worker) treat `null` as "not configured" and refuse to
 * start, rather than the whole process failing to boot without it.
 */
export function s3Config(): S3Config | null {
  if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY || !env.S3_PUBLIC_URL) {
    return null;
  }
  return {
    bucket: env.S3_BUCKET,
    region: env.S3_REGION,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    publicUrl: env.S3_PUBLIC_URL,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
  };
}
