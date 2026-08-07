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
  errorResponseSchema,
  type AuthResult,
  type LoginInput,
  type PasswordReset,
  type PasswordResetRequest,
  type RegisterInput,
} from '@cartflow/contracts';

/** Dev fallback: the API runs on :4000 (env.API_PORT). Prod sets VITE_PUBLIC_API_URL. */
const API_BASE = import.meta.env.VITE_PUBLIC_API_URL ?? 'http://localhost:4000';

/** A failed API call, carrying the envelope's stable code so callers can branch if needed. */
export class ApiError extends Error {
  readonly code: string;
  readonly details?: unknown;
  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

async function post(path: string, body?: unknown): Promise<Response> {
  const init: RequestInit = { method: 'POST', credentials: 'include' };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  try {
    return await fetch(`${API_BASE}/api/auth${path}`, init);
  } catch {
    // No response at all — network down, DNS, or CORS preflight rejected.
    throw new ApiError(
      'NETWORK',
      'Could not reach the server. Check your connection and try again.',
    );
  }
}

/** Turn any non-2xx response into an ApiError, reading the shared error envelope when present. */
async function toError(res: Response): Promise<ApiError> {
  try {
    const parsed = errorResponseSchema.safeParse(await res.json());
    if (parsed.success) {
      return new ApiError(
        parsed.data.error.code,
        parsed.data.error.message,
        parsed.data.error.details,
      );
    }
  } catch {
    // Body was not JSON or already consumed — fall through to a generic message.
  }
  return new ApiError('UNKNOWN', 'Something went wrong. Please try again.');
}

async function authResult(res: Response): Promise<AuthResult> {
  if (!res.ok) throw await toError(res);
  return authResultSchema.parse(await res.json());
}

export function register(input: RegisterInput): Promise<AuthResult> {
  return post('/register', input).then(authResult);
}

export function login(input: LoginInput): Promise<AuthResult> {
  return post('/login', input).then(authResult);
}

/** Always resolves on a 202 whether or not the email is registered (no account enumeration). */
export async function requestPasswordReset(input: PasswordResetRequest): Promise<void> {
  const res = await post('/password/forgot', input);
  if (!res.ok) throw await toError(res);
}

export async function resetPassword(input: PasswordReset): Promise<void> {
  const res = await post('/password/reset', input);
  if (!res.ok) throw await toError(res);
}

/** Best-effort server logout; the caller clears the in-memory session regardless. */
export async function logout(): Promise<void> {
  try {
    await post('/logout');
  } catch {
    // Ignore — the local session is cleared by the caller either way.
  }
}
