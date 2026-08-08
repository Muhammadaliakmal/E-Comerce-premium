/**
 * @cartflow/config — cross-app constants shared by the API and the web client.
 *
 * These are static, environment-independent product decisions. Secrets and
 * per-environment settings are parsed from the environment by the API at boot
 * (Stage 6), never hard-coded here.
 */

/** The single storefront currency. Multi-currency is out of scope (Article I). */
export const CURRENCY = 'USD' as const;

/** Free-shipping threshold, in minor units (Article VIII — money is integer minor units). */
export const FREE_SHIPPING_THRESHOLD_MINOR = 8000; // $80.00

/**
 * Flat standard shipping charged below the free-shipping threshold, minor units. The plan
 * names "free over $80" but not the paid rate — a product decision, kept here as one versioned
 * constant rather than a magic number in the cart service. Adjust deliberately in a commit.
 */
export const STANDARD_SHIPPING_MINOR = 800; // $8.00

/**
 * Delivery methods offered at checkout (Stage 10). The plan names "delivery options as
 * full-width rows" but not their labels, prices, or estimates — a product decision, kept here
 * as one versioned constant rather than magic numbers in the order service. `standard` honours
 * the free-shipping-over-$80 rule; `express` is a flat charge always applied. The cart summary,
 * shown before a method is chosen, uses `standard`. Adjust deliberately in a dedicated commit.
 */
export interface DeliveryOption {
  /** Stable id sent in the checkout body and snapshotted onto the order. */
  id: string;
  label: string;
  /** Plain-language delivery estimate. */
  estimate: string;
  /** Flat charge before the free-shipping rule, minor units. */
  priceMinor: number;
  /** Whether this method is free once the subtotal clears FREE_SHIPPING_THRESHOLD_MINOR. */
  freeOverThreshold: boolean;
}

export const DELIVERY_OPTIONS: readonly DeliveryOption[] = [
  {
    id: 'standard',
    label: 'Standard',
    estimate: '3–5 business days',
    priceMinor: STANDARD_SHIPPING_MINOR,
    freeOverThreshold: true,
  },
  {
    id: 'express',
    label: 'Express',
    estimate: '1–2 business days',
    priceMinor: 1_500, // $15.00 — product decision, adjust deliberately.
    freeOverThreshold: false,
  },
] as const;

/** The delivery method assumed by the cart summary before checkout selects one. */
export const DEFAULT_DELIVERY_OPTION_ID = 'standard';

/** Cursor-page sizes. Pagination is cursor-based (Article VII). */
export const PAGE_SIZE = {
  default: 24,
  min: 1,
  max: 60,
} as const;

/** Reservation time-to-live before a BullMQ job releases held stock (Article VIII). */
export const RESERVATION_TTL_SECONDS = 15 * 60; // 15 minutes

/**
 * How long a placed-but-unpaid order holds its stock before a sweep cancels it and returns the
 * units (Article VIII.4 — reservations expire). Covers an abandoned payment where no webhook
 * ever arrives; the failed-payment webhook releases immediately, well inside this window.
 */
export const PENDING_ORDER_TTL_SECONDS = 60 * 60; // 1 hour

/**
 * Catalog price-band facets (Stage 8). A band matches `minMinor <= price < maxMinor`;
 * a `null` upper bound is open-ended. These boundaries are a product decision — the
 * plan names the facet but not the bands — so they live here as one versioned constant
 * rather than scattered magic numbers. Adjust deliberately in a dedicated commit.
 */
export interface PriceBand {
  /** Stable key used in the URL query and facet buckets. */
  key: string;
  /** Human label rendered on the filter chip. */
  label: string;
  /** Inclusive lower bound, minor units. */
  minMinor: number;
  /** Exclusive upper bound, minor units; `null` means open-ended. */
  maxMinor: number | null;
}

export const PRICE_BANDS: readonly PriceBand[] = [
  { key: 'under-25', label: 'Under $25', minMinor: 0, maxMinor: 2_500 },
  { key: '25-50', label: '$25 to $50', minMinor: 2_500, maxMinor: 5_000 },
  { key: '50-100', label: '$50 to $100', minMinor: 5_000, maxMinor: 10_000 },
  { key: '100-200', label: '$100 to $200', minMinor: 10_000, maxMinor: 20_000 },
  { key: '200-plus', label: '$200 and up', minMinor: 20_000, maxMinor: null },
] as const;

/** Access / refresh token lifetimes (Article IX). */
export const TOKEN_TTL = {
  accessSeconds: 15 * 60, // 15m
  refreshSeconds: 30 * 24 * 60 * 60, // 30d
} as const;

/** Theme storage key — the web client persists the chosen theme here (Article III.7). */
export const THEME_STORAGE_KEY = 'cartflow-theme';

export type Theme = 'light' | 'dark';
