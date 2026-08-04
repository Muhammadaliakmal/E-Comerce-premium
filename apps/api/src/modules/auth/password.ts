/**
 * Password hashing — argon2id, per Article IX ("Passwords: argon2id. Never
 * bcrypt-with-defaults, never anything home-rolled").
 */
import argon2 from 'argon2';

const OPTIONS = { type: argon2.argon2id } as const;

/** Hash a plaintext password for storage. */
export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, OPTIONS);
}

/** Verify a plaintext password against a stored hash. Malformed hashes verify false. */
export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}
