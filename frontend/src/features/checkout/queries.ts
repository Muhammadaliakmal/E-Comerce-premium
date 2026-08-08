/**
 * Checkout query + mutation hooks. Delivery options and a placed order are server state, so
 * TanStack Query owns them (Article II). Creating an order is a mutation whose success clears the
 * cart cache (the server emptied it) and hands back the client secret the payment step confirms.
 */
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CheckoutInput, CreateOrderResponse, Order } from '@cartflow/contracts';
import { cartQuery } from '../cart/queries.ts';
import { createOrder, fetchDeliveryOptions, fetchOrder, newIdempotencyKey } from './api.ts';

export const deliveryOptionsQuery = queryOptions({
  queryKey: ['delivery-options'] as const,
  queryFn: fetchDeliveryOptions,
  staleTime: 60 * 60 * 1_000, // methods rarely change within a session
});

/** One order by id. Polls briefly while the payment webhook reconciles it to `paid`. */
export function orderQuery(id: string) {
  return queryOptions({
    queryKey: ['order', id] as const,
    queryFn: () => fetchOrder(id),
    refetchInterval: (query) => (query.state.data?.status === 'pending_payment' ? 2_000 : false),
  });
}

/**
 * Create the pending order. The idempotency key is generated once per call and passed through, so
 * the caller can safely retry the exact submit. On success the cart cache is invalidated because
 * the server has cleared it.
 */
export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation<CreateOrderResponse, unknown, CheckoutInput>({
    mutationFn: (input) => createOrder(input, newIdempotencyKey()),
    onSuccess: (result) => {
      qc.setQueryData<Order>(['order', result.order.id], result.order);
      void qc.invalidateQueries({ queryKey: cartQuery.queryKey });
    },
  });
}
