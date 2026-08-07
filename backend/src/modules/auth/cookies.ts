/**
 * Auth cookie policy in one place (Article IX).
 *
 * The refresh cookie is httpOnly + Secure + SameSite=Strict and scoped to the auth
 * path, so it never rides along on ordinary API calls. The guest cookie is signed and
 * SameSite=Lax so it survives normal navigation before an account exists.
 */
import type { Response } from 'express';
import { TOKEN_TTL } from '@cartflow/config';
import { env, isProduction } from '../../config/env.js';

export const REFRESH_COOKIE = 'cf_refresh';
export const GUEST_COOKIE = 'cf_guest';

/** Refresh cookie is sent only to the auth endpoints that need it. */
const REFRESH_PATH = '/api/auth';
const GUEST_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1_000; // 180 days

/** Include `domain` only when configured; an empty COOKIE_DOMAIN yields a host-only cookie. */
const cookieDomain = env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {};

export function setRefreshCookie(res: Response, value: string): void {
  res.cookie(REFRESH_COOKIE, value, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    ...cookieDomain,
    path: REFRESH_PATH,
    maxAge: TOKEN_TTL.refreshSeconds * 1_000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    ...cookieDomain,
    path: REFRESH_PATH,
  });
}

export function setGuestCookie(res: Response, guestId: string): void {
  res.cookie(GUEST_COOKIE, guestId, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    ...cookieDomain,
    path: '/',
    maxAge: GUEST_MAX_AGE_MS,
    signed: true,
  });
}
