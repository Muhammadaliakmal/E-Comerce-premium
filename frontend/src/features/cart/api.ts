/**
 * Cart API client — the one place the web app talks to the server-authoritative cart (mounted
 * at `/api/cart`, Article VII). The server recomputes every total from its own product records,
 * so the client sends only identifiers and quantities and never a price (Article VII/VIII).
 *
 * Every mutation carries a fresh `Idempotency-Key` (Article VII): a retried network call — the
 * same logical add — replays the stored response instead of reserving twice. Shapes come from
 * `@cartflow/contracts`, so client and server never define the cart twice (Article II).
 */
import { cartSchema, type Cart } from '@cartflow/contracts';
import { apiFetch, toApiError } from '../../lib/api.ts';

export { ApiError } from '../../lib/api.ts';

/** A new idempotency key per logical mutation. Held by the caller so retries reuse it. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

async function readCart(res: Response): Promise<Cart> {
  if (!res.ok) throw await toApiError(res);
  return cartSchema.parse(await res.json());
}

function mutate(path: string, method: string, key: string, body?: unknown): Promise<Response> {
  const init: RequestInit = {
    method,
    headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  return apiFetch(`/api/cart${path}`, init);
}

export function fetchCart(): Promise<Cart> {
  return apiFetch('/api/cart').then(readCart);
}

/** Add by a chosen variant (product page) or by product (catalog card — server picks default). */
export function addToCart(
  input: { variantId: string } | { productId: string },
  quantity: number,
  key: string,
): Promise<Cart> {
  return mutate('/items', 'POST', key, { ...input, quantity }).then(readCart);
}

export function setLineQuantity(lineId: string, quantity: number, key: string): Promise<Cart> {
  return mutate(`/items/${encodeURIComponent(lineId)}`, 'PATCH', key, { quantity }).then(readCart);
}

export function removeLine(lineId: string, key: string): Promise<Cart> {
  return mutate(`/items/${encodeURIComponent(lineId)}`, 'DELETE', key).then(readCart);
}
