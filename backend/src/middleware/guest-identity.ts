/**
 * Guest identity (Stage 7: "Guest identity via a signed cart cookie, merged into the
 * account on login").
 *
 * Ensures every request carries a stable `req.guestId`, minting and setting a signed
 * cookie the first time. The value the cart (Stage 9) will key an anonymous cart on,
 * and the value login reads to merge that cart into the account.
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { GUEST_COOKIE, setGuestCookie } from '../modules/auth/cookies.js';

export const guestIdentity: RequestHandler = (req, res, next) => {
  const existing = req.signedCookies?.[GUEST_COOKIE];
  const guestId = typeof existing === 'string' && existing.length > 0 ? existing : randomUUID();
  if (guestId !== existing) setGuestCookie(res, guestId);
  req.guestId = guestId;
  next();
};
