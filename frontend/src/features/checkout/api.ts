/**
 * Checkout API client — the web app's one door to order creation and reads (mounted at
 * `/api/orders`). The client sends an address and a delivery choice, never a price: the server
 * recomputes every total from its own records (Article VII/VIII). Order creation carries a fresh
 * `Idempotency-Key` so a retried submit replays the one order instead of charging twice
 * (Article VII). Shapes come from `@cartflow/contracts`, so client and server never disagree.
 */
import {
  createOrderResponseSchema,
  deliveryOptionsResponseSchema,
  orderSchema,
  type CheckoutInput,
  type CreateOrderResponse,
  type DeliveryOption,
  type Order,
} from '@cartflow/contracts';
import { apiFetch, toApiError } from '../../lib/api.ts';

export { ApiError } from '../../lib/api.ts';

/** A new idempotency key per checkout attempt. Held by the caller so a retry reuses it. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** The delivery methods offered at checkout. */
export async function fetchDeliveryOptions(): Promise<DeliveryOption[]> {
  const res = await apiFetch('/api/orders/delivery-options');
  if (!res.ok) throw await toApiError(res);
  return deliveryOptionsResponseSchema.parse(await res.json()).options;
}

/** Read one order (confirmation page). Ownership is enforced server-side (Article IX). */
export async function fetchOrder(id: string): Promise<Order> {
  const res = await apiFetch(`/api/orders/${encodeURIComponent(id)}`);
  if (!res.ok) throw await toApiError(res);
  return orderSchema.parse(await res.json());
}

/** Create the pending order and its PaymentIntent. Returns the order + Stripe client secret. */
export async function createOrder(input: CheckoutInput, key: string): Promise<CreateOrderResponse> {
  const res = await apiFetch('/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw await toApiError(res);
  return createOrderResponseSchema.parse(await res.json());
}
