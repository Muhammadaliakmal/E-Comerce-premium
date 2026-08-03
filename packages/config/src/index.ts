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

/** Cursor-page sizes. Pagination is cursor-based (Article VII). */
export const PAGE_SIZE = {
  default: 24,
  min: 1,
  max: 60,
} as const;

/** Reservation time-to-live before a BullMQ job releases held stock (Article VIII). */
export const RESERVATION_TTL_SECONDS = 15 * 60; // 15 minutes

/** Access / refresh token lifetimes (Article IX). */
export const TOKEN_TTL = {
  accessSeconds: 15 * 60, // 15m
  refreshSeconds: 30 * 24 * 60 * 60, // 30d
} as const;

/** Theme storage key — the web client persists the chosen theme here (Article III.7). */
export const THEME_STORAGE_KEY = 'cartflow-theme';

export type Theme = 'light' | 'dark';
