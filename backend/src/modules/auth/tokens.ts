/**
 * Token minting and hashing.
 *
 * Two kinds of token live here:
 *  - the **access JWT** — short-lived (15m), HS256, carries `sub`/`role`/`email`;
 *  - opaque **secrets** (refresh, email-verification, password-reset) — high-entropy
 *    random strings whose SHA-256 hash (peppered with the refresh secret) is what we
 *    store. A leaked database therefore never yields a usable token.
 */
import { SignJWT, jwtVerify } from 'jose';
import { randomBytes, createHash } from 'node:crypto';
import type { Role } from '@cartflow/contracts';
import { TOKEN_TTL } from '@cartflow/config';
import { env } from '../../config/env.js';

const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export interface AccessClaims {
  sub: string;
  role: Role;
  email: string;
}

/** Sign a 15-minute access token. */
export async function signAccessToken(claims: AccessClaims): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ role: claims.role, email: claims.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuedAt(now)
    .setExpirationTime(now + TOKEN_TTL.accessSeconds)
    .sign(accessKey);
}

/** Verify and decode an access token. Throws if invalid/expired. */
export async function verifyAccessToken(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, accessKey);
  const { sub, role, email } = payload as { sub?: string; role?: Role; email?: string };
  if (!sub || !role || !email) throw new Error('malformed access token');
  return { sub, role, email };
}

/** A fresh, URL-safe opaque secret (256 bits of entropy). */
export function generateSecret(): string {
  return randomBytes(32).toString('base64url');
}

/** Deterministic, peppered hash for storing opaque secrets. */
export function hashSecret(secret: string): string {
  return createHash('sha256').update(`${secret}:${env.JWT_REFRESH_SECRET}`).digest('hex');
}
