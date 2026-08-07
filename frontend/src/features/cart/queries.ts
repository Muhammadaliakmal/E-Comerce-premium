/**
 * Cart query + mutation hooks. The cart is server state, so TanStack Query owns it (Article II);
 * it is never mirrored into Zustand. One query key backs the whole app — the badge, the bag
 * surface, and the full bag page all read the same cache entry.
 *
 * Mutations are optimistic (Article VI): the quantity the user drives and the bag-badge count
 * update instantly, then reconcile with the server's authoritative response. Money is never
 * computed here — every total comes back from the server (Article VIII: arithmetic is
 * server-side), so an optimistic step touches only counts, not currency. On failure the cache
 * rolls back and a toast names what went wrong.
 */
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import type { Cart } from '@cartflow/contracts';
import { ApiError } from '../../lib/api.ts';
import { useToast } from '../../ui/Toast.tsx';
import { addToCart, fetchCart, newIdempotencyKey, removeLine, setLineQuantity } from './api.ts';

const cartKey = ['cart'] as const;

export const cartQuery = queryOptions({ queryKey: cartKey, queryFn: fetchCart });

/** The current cart. The shell is always mounted, so the badge always has a live count. */
export function useCart() {
  return useQuery(cartQuery);
}

function snapshot(qc: QueryClient): Cart | undefined {
  return qc.getQueryData<Cart>(cartKey);
}

/** Optimistically set the cached count (a plain item tally — never money). */
function bumpCount(qc: QueryClient, delta: number): void {
  qc.setQueryData<Cart>(cartKey, (prev) =>
    prev ? { ...prev, count: Math.max(0, prev.count + delta) } : prev,
  );
}

function failureMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/**
 * All cart mutations, sharing rollback + toast handling. Each returns the server's recomputed
 * cart, which replaces the cache; the optimistic step only makes the count and the stepper feel
 * immediate while that round-trip completes.
 */
export function useCartMutations() {
  const qc = useQueryClient();
  const { toast } = useToast();

  async function cancel(): Promise<Cart | undefined> {
    await qc.cancelQueries({ queryKey: cartKey });
    return snapshot(qc);
  }

  function rollback(previous: Cart | undefined): void {
    if (previous) qc.setQueryData(cartKey, previous);
  }

  const add = useMutation({
    mutationFn: (vars: {
      input: { variantId: string } | { productId: string };
      quantity: number;
    }) => addToCart(vars.input, vars.quantity, newIdempotencyKey()),
    onMutate: async (vars) => {
      const previous = await cancel();
      bumpCount(qc, vars.quantity);
      return { previous };
    },
    onError: (error, _vars, context) => {
      rollback(context?.previous);
      toast(failureMessage(error, 'Could not add that to your bag.'));
    },
    onSuccess: (cart) => {
      qc.setQueryData(cartKey, cart);
      toast('Added to bag');
    },
  });

  const setQuantity = useMutation({
    mutationFn: (vars: { lineId: string; quantity: number }) =>
      setLineQuantity(vars.lineId, vars.quantity, newIdempotencyKey()),
    onMutate: async (vars) => {
      const previous = await cancel();
      qc.setQueryData<Cart>(cartKey, (prev) => {
        if (!prev) return prev;
        const lines = prev.lines.map((line) =>
          line.id === vars.lineId ? { ...line, quantity: vars.quantity } : line,
        );
        const count = lines.reduce((sum, line) => sum + line.quantity, 0);
        return { ...prev, lines, count };
      });
      return { previous };
    },
    onError: (error, _vars, context) => {
      rollback(context?.previous);
      toast(failureMessage(error, 'Could not update the quantity.'));
    },
    onSuccess: (cart) => qc.setQueryData(cartKey, cart),
  });

  const remove = useMutation({
    mutationFn: (vars: { lineId: string }) => removeLine(vars.lineId, newIdempotencyKey()),
    onMutate: async (vars) => {
      const previous = await cancel();
      qc.setQueryData<Cart>(cartKey, (prev) => {
        if (!prev) return prev;
        const lines = prev.lines.filter((line) => line.id !== vars.lineId);
        const count = lines.reduce((sum, line) => sum + line.quantity, 0);
        return { ...prev, lines, count };
      });
      return { previous };
    },
    onError: (error, _vars, context) => {
      rollback(context?.previous);
      toast(failureMessage(error, 'Could not remove that item.'));
    },
    onSuccess: (cart) => {
      qc.setQueryData(cartKey, cart);
      toast('Removed from bag');
    },
  });

  return { add, setQuantity, remove };
}
