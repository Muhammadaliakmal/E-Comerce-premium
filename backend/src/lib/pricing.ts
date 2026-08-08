/**
 * Order pricing — the single place a cart or order total is computed (Article VII: "the server
 * recomputes every total from its own product records on every request"). Both the cart summary
 * and the checkout order total resolve through `summarize`, so the two can never disagree.
 *
 * Money stays integer minor units end to end (Article VIII.1); tax is basis points so the maths
 * is integer. Shipping constants and the delivery methods are shared product decisions in
 * `@cartflow/config`; the tax rate is per-environment and read from the parsed env.
 */
import {
  CURRENCY,
  DEFAULT_DELIVERY_OPTION_ID,
  DELIVERY_OPTIONS,
  FREE_SHIPPING_THRESHOLD_MINOR,
  type DeliveryOption,
} from '@cartflow/config';
import type { CartSummary } from '@cartflow/contracts';
import { env } from '../config/env.js';

/** The delivery method by id, or `undefined` if the id is unknown (a rejected checkout). */
export function deliveryOptionById(id: string): DeliveryOption | undefined {
  return DELIVERY_OPTIONS.find((option) => option.id === id);
}

/** The method the cart summary assumes before checkout selects one. */
export const defaultDeliveryOption: DeliveryOption = (() => {
  const option =
    DELIVERY_OPTIONS.find((entry) => entry.id === DEFAULT_DELIVERY_OPTION_ID) ??
    DELIVERY_OPTIONS[0];
  if (!option) throw new Error('DELIVERY_OPTIONS must define at least one method.');
  return option;
})();

/** Shipping for a subtotal under a given method: free at zero, free over threshold if the method allows. */
function shippingFor(subtotalMinor: number, option: DeliveryOption): number {
  if (subtotalMinor === 0) return 0;
  if (option.freeOverThreshold && subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR) return 0;
  return option.priceMinor;
}

/**
 * The full money summary for a merchandise subtotal under a delivery method. Defaults to the
 * standard method so the pre-checkout cart summary matches what "Standard" charges at checkout.
 */
export function summarize(
  subtotalMinor: number,
  option: DeliveryOption = defaultDeliveryOption,
): CartSummary {
  const shippingMinor = shippingFor(subtotalMinor, option);
  const taxMinor = Math.round((subtotalMinor * env.TAX_RATE_BPS) / 10_000);
  return {
    currency: CURRENCY,
    subtotalMinor,
    shippingMinor,
    taxMinor,
    totalMinor: subtotalMinor + shippingMinor + taxMinor,
    freeShippingThresholdMinor: FREE_SHIPPING_THRESHOLD_MINOR,
  };
}
