/**
 * Auth API client — the one place the web app talks to the identity endpoints (mounted at
 * `/api/auth` on the API server, Article VII). Request and response shapes come from
 * `@cartflow/contracts`, so the client and server never define a shape twice (Article II).
 *
 * Every call sends credentials so the httpOnly refresh cookie is set and returned; the
 * short-lived access token comes back in the JSON body and is held in memory only (never
 * persisted — Article IX). Errors arrive as the one error envelope; they are surfaced as an
 * `ApiError` carrying the stable `code` and a human `message` the forms show verbatim.
 */
import {
  authResultSchema,
  type AuthResult,
  type LoginInput,
  type PasswordReset,
  type PasswordResetRequest,
  type RegisterInput,
} from '@cartflow/contracts';
import { apiFetch, toApiError } from '../../lib/api.ts';

// Re-exported so auth callers keep importing the one error type from one place.
export { ApiError } from '../../lib/api.ts';

async function post(path: string, body?: unknown): Promise<Response> {
  const init: RequestInit = { method: 'POST' };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  return apiFetch(`/api/auth${path}`, init);
}

async function authResult(res: Response): Promise<AuthResult> {
  if (!res.ok) throw await toApiError(res);
  return authResultSchema.parse(await res.json());
}

export function register(input: RegisterInput): Promise<AuthResult> {
  return post('/register', input).then(authResult);
}

export function login(input: LoginInput): Promise<AuthResult> {
  return post('/login', input).then(authResult);
}

/**
 * Silent session restore from the httpOnly refresh cookie. Used once on load — it must never
 * throw or surface an error: a missing/expired cookie (or an unreachable API) simply resolves
 * to `null`, meaning "no session", and the app renders signed out.
 */
export async function refresh(): Promise<AuthResult | null> {
  try {
    const res = await post('/refresh');
    if (!res.ok) return null;
    return authResultSchema.parse(await res.json());
  } catch {
    return null;
  }
}

/** Always resolves on a 202 whether or not the email is registered (no account enumeration). */
export async function requestPasswordReset(input: PasswordResetRequest): Promise<void> {
  const res = await post('/password/forgot', input);
  if (!res.ok) throw await toApiError(res);
}

export async function resetPassword(input: PasswordReset): Promise<void> {
  const res = await post('/password/reset', input);
  if (!res.ok) throw await toApiError(res);
}

/** Best-effort server logout; the caller clears the in-memory session regardless. */
export async function logout(): Promise<void> {
  try {
    await post('/logout');
  } catch {
    // Ignore — the local session is cleared by the caller either way.
  }
}
