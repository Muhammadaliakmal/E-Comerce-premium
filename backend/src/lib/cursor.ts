/**
 * Opaque cursor encoding for keyset pagination (Article VII: "Pagination is
 * cursor-based on an indexed sort key. Never `skip` past page 5").
 *
 * A cursor is just the sort key of the last row on the page, base64url-encoded so it
 * is opaque to clients. Decoding tolerates garbage — a tampered cursor yields null and
 * the caller starts from the first page rather than erroring.
 */
export function encodeCursor(payload: unknown): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor<T>(cursor: string | undefined): T | null {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}
