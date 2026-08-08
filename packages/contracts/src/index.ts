/**
 * @cartflow/contracts — the single source of truth for shapes crossing the wire.
 *
 * Zod schemas here are imported by BOTH the API (to validate at the edge) and the
 * web client (to type responses). Neither app re-defines a shape the other owns
 * (CLAUDE.md, Shared / contracts).
 *
 * Domain contracts (product, cart, order, auth) are added in their stages. This
 * file starts with the cross-cutting primitives Stage 6 needs.
 */
import { z } from 'zod';

/**
 * The one and only error envelope. Every API error response is this shape
 * (Article VII — one error shape).
 */
export const errorResponseSchema = z.object({
  error: z.object({
    /** Stable, machine-readable string, e.g. "VALIDATION_FAILED". */
    code: z.string(),
    /** Human, plain-language message. Never leaks an internal cause. */
    message: z.string(),
    /** Optional structured detail (e.g. per-field validation issues). */
    details: z.unknown().optional(),
    /** Request-scoped correlation id (Article VII / IX logging). */
    requestId: z.string(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

/** Liveness probe response — GET /health (Stage 6). */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number(),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/** Readiness probe response — GET /ready (Stage 6). Reports dependency reachability. */
export const readyResponseSchema = z.object({
  status: z.enum(['ready', 'degraded']),
  checks: z.object({
    mongo: z.boolean(),
    redis: z.boolean(),
  }),
  timestamp: z.string(),
});
export type ReadyResponse = z.infer<typeof readyResponseSchema>;

/**
 * Cursor-pagination query primitive. Pagination is cursor-based on an indexed
 * sort key — never deep `skip` (Article VII).
 */
export const cursorPaginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});
export type CursorPaginationQuery = z.infer<typeof cursorPaginationQuerySchema>;

/** Envelope for a cursor-paginated list response. */
export const paginatedSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  });

// ---------------------------------------------------------------------------
// Identity (Stage 7). Shapes shared by the auth API and the web client.
// ---------------------------------------------------------------------------

/** Normalised email: trimmed and lower-cased before validation. */
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.');

/**
 * Password policy at the boundary. Deliberately length-based, not composition-based
 * (length beats character-class rules). Hashing is argon2id, server-side only.
 */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.');

export const roleSchema = z.enum(['customer', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const registerInputSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1, 'Enter your name.').max(80),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: emailSchema,
  // Not the policy schema: never reveal length rules on the login form.
  password: z.string().min(1, 'Enter your password.').max(128),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const passwordResetRequestSchema = z.object({ email: emailSchema });
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

export const passwordResetSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type PasswordReset = z.infer<typeof passwordResetSchema>;

export const emailVerificationSchema = z.object({ token: z.string().min(1) });
export type EmailVerification = z.infer<typeof emailVerificationSchema>;

/** The user shape the client is allowed to see — never the hash or security fields. */
export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
  emailVerified: z.boolean(),
  createdAt: z.string(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

/** Login/register/refresh response: the user plus a short-lived access token. */
export const authResultSchema = z.object({
  user: publicUserSchema,
  accessToken: z.string(),
});
export type AuthResult = z.infer<typeof authResultSchema>;

/** One authenticated session (a refresh-token family), for the session manager. */
export const sessionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string(),
  userAgent: z.string().nullable(),
  ip: z.string().nullable(),
  /** True for the session making the request. */
  current: z.boolean(),
});
export type Session = z.infer<typeof sessionSchema>;

export const sessionListSchema = z.object({ sessions: z.array(sessionSchema) });
export type SessionList = z.infer<typeof sessionListSchema>;

export const sessionIdParamSchema = z.object({ id: z.string().min(1) });
export type SessionIdParam = z.infer<typeof sessionIdParamSchema>;

// ---------------------------------------------------------------------------
// Catalog (Stage 8). Product, variant, category, media, and the faceted list.
// ---------------------------------------------------------------------------

/** One responsive image with its derivative sources. `jpeg` is the guaranteed baseline. */
export const mediaSchema = z.object({
  id: z.string(),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sources: z.object({
    avif: z.string().nullable(),
    webp: z.string().nullable(),
    jpeg: z.string(),
  }),
});
export type Media = z.infer<typeof mediaSchema>;

export const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
});
export type Category = z.infer<typeof categorySchema>;

/** A buyable variant — a finish and optional size. Money is integer minor units. */
export const variantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  finish: z.string(),
  size: z.string().nullable(),
  priceMinor: z.number().int().nonnegative(),
  wasPriceMinor: z.number().int().nonnegative().nullable(),
  available: z.boolean(),
});
export type Variant = z.infer<typeof variantSchema>;

/** The card-sized product shape returned by the grid. */
export const productSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  kicker: z.string().nullable(),
  priceMinor: z.number().int().nonnegative(),
  wasPriceMinor: z.number().int().nonnegative().nullable(),
  currency: z.string(),
  badge: z.string().nullable(),
  category: z.object({ slug: z.string(), name: z.string() }),
  finishes: z.array(z.string()),
  available: z.boolean(),
  image: mediaSchema.nullable(),
});
export type ProductSummary = z.infer<typeof productSummarySchema>;

/** The full product detail shape for the product page. */
export const productDetailSchema = productSummarySchema.extend({
  description: z.string(),
  media: z.array(mediaSchema),
  variants: z.array(variantSchema),
  specs: z.array(z.object({ label: z.string(), value: z.string() })),
});
export type ProductDetail = z.infer<typeof productDetailSchema>;

/** One facet value with its count, ready to render as a filter chip. */
export const facetBucketSchema = z.object({
  value: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative(),
});
export type FacetBucket = z.infer<typeof facetBucketSchema>;

export const catalogFacetsSchema = z.object({
  categories: z.array(facetBucketSchema),
  finishes: z.array(facetBucketSchema),
  priceBands: z.array(facetBucketSchema),
  availability: z.array(facetBucketSchema),
});
export type CatalogFacets = z.infer<typeof catalogFacetsSchema>;

export const catalogSortSchema = z
  .enum(['newest', 'price_asc', 'price_desc', 'name_asc'])
  .default('newest');
export type CatalogSort = z.infer<typeof catalogSortSchema>;

/** Normalise a repeated/comma-joined query param into a trimmed string array. */
const multiString = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') return [];
  const parts = Array.isArray(value) ? value : [value];
  return parts
    .flatMap((part) => String(part).split(','))
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}, z.array(z.string()));

/** The URL-driven catalog query: search, facets, sort, and cursor page. */
export const catalogQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().optional(),
  finish: multiString,
  priceBand: multiString,
  available: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: catalogSortSchema,
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

export const catalogListResponseSchema = z.object({
  items: z.array(productSummarySchema),
  nextCursor: z.string().nullable(),
  facets: catalogFacetsSchema,
  total: z.number().int().nonnegative(),
});
export type CatalogListResponse = z.infer<typeof catalogListResponseSchema>;

export const productSlugParamSchema = z.object({ slug: z.string().min(1) });
export type ProductSlugParam = z.infer<typeof productSlugParamSchema>;

// ---------------------------------------------------------------------------
// Cart (Stage 9). The server is authoritative: it recomputes every line and total
// from its own product records and ignores any client-supplied price (Article VII).
// ---------------------------------------------------------------------------

/**
 * Add to cart by a specific `variantId` (the product page, where a finish is chosen) or by
 * `productId` (a catalog card, which has no finish picker — the server picks the default
 * variant). Exactly one identifier is required; the server never trusts a client price.
 */
export const addToCartSchema = z
  .object({
    variantId: z.string().min(1).optional(),
    productId: z.string().min(1).optional(),
    quantity: z.number().int().min(1).max(99),
  })
  .refine((value) => Boolean(value.variantId) !== Boolean(value.productId), {
    message: 'Provide either a variantId or a productId, not both.',
  });
export type AddToCart = z.infer<typeof addToCartSchema>;

/** Quantity update; 0 removes the line. */
export const updateCartLineSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});
export type UpdateCartLine = z.infer<typeof updateCartLineSchema>;

export const cartLineIdParamSchema = z.object({ lineId: z.string().min(1) });
export type CartLineIdParam = z.infer<typeof cartLineIdParamSchema>;

/** One server-computed cart line. Price and totals are derived from the current variant. */
export const cartLineSchema = z.object({
  id: z.string(),
  productId: z.string(),
  variantId: z.string(),
  slug: z.string(),
  name: z.string(),
  finish: z.string(),
  size: z.string().nullable(),
  image: mediaSchema.nullable(),
  unitPriceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotalMinor: z.number().int().nonnegative(),
  available: z.boolean(),
});
export type CartLine = z.infer<typeof cartLineSchema>;

/** The order summary — every figure computed server-side (Article VII). */
export const cartSummarySchema = z.object({
  currency: z.string(),
  subtotalMinor: z.number().int().nonnegative(),
  shippingMinor: z.number().int().nonnegative(),
  taxMinor: z.number().int().nonnegative(),
  totalMinor: z.number().int().nonnegative(),
  freeShippingThresholdMinor: z.number().int().nonnegative(),
});
export type CartSummary = z.infer<typeof cartSummarySchema>;

export const cartSchema = z.object({
  lines: z.array(cartLineSchema),
  summary: cartSummarySchema,
  /** Total item quantity across lines — the bag badge count. */
  count: z.number().int().nonnegative(),
});
export type Cart = z.infer<typeof cartSchema>;

// ---------------------------------------------------------------------------
// Checkout & orders (Stage 10). The amount is ALWAYS server-computed (Article VII):
// the client sends an address and a delivery choice, never a price. Order lines
// snapshot price, title, and options at order time and never change afterwards
// (Article VIII.3). Checkout is open to guests and signed-in customers alike.
// ---------------------------------------------------------------------------

/** A shipping method offered at checkout. Prices are integer minor units (Article VIII.1). */
export const deliveryOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  /** Plain-language delivery estimate, e.g. "3–5 business days". */
  estimate: z.string(),
  /** Flat charge for this method before any free-shipping rule, minor units. */
  priceMinor: z.number().int().nonnegative(),
});
export type DeliveryOption = z.infer<typeof deliveryOptionSchema>;

/** A postal shipping address. Reused by the API edge and the React Hook Form resolver. */
export const shippingAddressSchema = z.object({
  name: z.string().trim().min(1, 'Enter the recipient’s name.').max(120),
  line1: z.string().trim().min(1, 'Enter the street address.').max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(1, 'Enter the city.').max(80),
  region: z.string().trim().min(1, 'Enter the state or region.').max(80),
  postalCode: z.string().trim().min(1, 'Enter the postal code.').max(20),
  /** ISO 3166-1 alpha-2 country code, upper-cased. */
  country: z.string().trim().toUpperCase().length(2, 'Enter a 2-letter country code.'),
});
export type ShippingAddress = z.infer<typeof shippingAddressSchema>;

/**
 * The checkout request body. It carries no money and no line prices — the server recomputes
 * every figure from its own cart and product records (Article VII). `email` is where the order
 * confirmation goes and is what links a guest order to an account that later registers it.
 */
export const checkoutInputSchema = z.object({
  email: emailSchema,
  shippingAddress: shippingAddressSchema,
  deliveryOptionId: z.string().min(1, 'Choose a delivery method.'),
});
export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

export const orderStatusSchema = z.enum(['pending_payment', 'paid', 'payment_failed', 'cancelled']);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

/** A snapshotted product image on an order line — the responsive sources, no live media id. */
export const orderLineImageSchema = z.object({
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sources: mediaSchema.shape.sources,
});
export type OrderLineImage = z.infer<typeof orderLineImageSchema>;

/**
 * One ordered line, snapshotted at order time. Every field is a copy — a later product edit or
 * price change never rewrites a placed order (Article VIII.3). Money is integer minor units.
 */
export const orderLineSchema = z.object({
  productId: z.string(),
  variantId: z.string(),
  slug: z.string(),
  name: z.string(),
  finish: z.string(),
  size: z.string().nullable(),
  sku: z.string(),
  image: orderLineImageSchema.nullable(),
  unitPriceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotalMinor: z.number().int().nonnegative(),
});
export type OrderLine = z.infer<typeof orderLineSchema>;

/** A placed order as the client is allowed to see it. Reuses the cart summary shape (Article II). */
export const orderSchema = z.object({
  id: z.string(),
  /** Human-friendly reference shown on the confirmation page and in the email. */
  number: z.string(),
  status: orderStatusSchema,
  email: z.string(),
  lines: z.array(orderLineSchema),
  summary: cartSummarySchema,
  shippingAddress: shippingAddressSchema,
  /** Snapshot of the delivery method chosen at checkout. */
  delivery: deliveryOptionSchema,
  createdAt: z.string(),
});
export type Order = z.infer<typeof orderSchema>;

/**
 * The create-order response: the pending order plus the Stripe PaymentIntent client secret the
 * embedded Payment Element confirms against. The order exists in `pending_payment` until the
 * signed webhook reconciles the payment (Article IX).
 */
export const createOrderResponseSchema = z.object({
  order: orderSchema,
  clientSecret: z.string(),
});
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>;

export const orderIdParamSchema = z.object({ id: z.string().min(1) });
export type OrderIdParam = z.infer<typeof orderIdParamSchema>;

/** The delivery methods offered at checkout, for the options list. */
export const deliveryOptionsResponseSchema = z.object({
  options: z.array(deliveryOptionSchema),
});
export type DeliveryOptionsResponse = z.infer<typeof deliveryOptionsResponseSchema>;
