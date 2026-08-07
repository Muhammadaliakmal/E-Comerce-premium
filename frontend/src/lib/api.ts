/**
 * The web app's HTTP foundation — one base URL, one error type, one place that turns the
 * shared error envelope into something the UI can show. Feature clients (auth, catalog) build
 * on `apiFetch` / `getJson` so credentials, error shaping, and schema parsing are never
 * reimplemented (Article II / VII).
 */
import type { ZodType } from 'zod';
import { errorResponseSchema } from '@cartflow/contracts';

/**
 * API base URL. Defaults to '' — a RELATIVE, same-origin base — so the browser calls `/api/*`
 * on its own origin. In production a Vercel rewrite proxies `/api/*` to the backend (keeping the
 * frontend and API same-origin, so the cart/auth cookies flow and no CORS is needed); in local
 * dev the Vite dev server proxies `/api` to :4000 (see vite.config.ts). Set VITE_PUBLIC_API_URL
 * only to talk to a fully separate origin directly (then CORS + cross-site cookies apply).
 */
export const API_BASE = import.meta.env.VITE_PUBLIC_API_URL ?? '';

/** A failed API call, carrying the envelope's stable `code` and the HTTP `status`. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** fetch against the API with cookies always included; a transport failure becomes an ApiError. */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, { credentials: 'include', ...init });
  } catch {
    throw new ApiError(
      'NETWORK',
      'Could not reach the server. Check your connection and try again.',
      0,
    );
  }
}

/** Turn any non-2xx response into an ApiError, reading the shared error envelope when present. */
export async function toApiError(res: Response): Promise<ApiError> {
  try {
    const parsed = errorResponseSchema.safeParse(await res.json());
    if (parsed.success) {
      return new ApiError(
        parsed.data.error.code,
        parsed.data.error.message,
        res.status,
        parsed.data.error.details,
      );
    }
  } catch {
    // Body was not JSON or already consumed — fall through to a generic message.
  }
  return new ApiError('UNKNOWN', 'Something went wrong. Please try again.', res.status);
}

/** GET `path`, throw an ApiError on failure, and validate the JSON against `schema`. */
export async function getJson<T>(path: string, schema: ZodType<T>): Promise<T> {
  const res = await apiFetch(path);
  if (!res.ok) throw await toApiError(res);
  return schema.parse(await res.json());
}
