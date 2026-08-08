/**
 * Order — immutable once placed (Article VIII.3). Every line snapshots the product's price,
 * title, options, sku, and image at order time, so a later catalog edit never rewrites history.
 * The money summary and the chosen delivery method are snapshotted too. Money is integer minor
 * units (Article VIII.1).
 *
 * An order owns its stock hold: the cart's RESERVE is re-keyed to `order:<id>` at creation, and
 * the payment webhook converts it to SHIP (paid) or RELEASE (failed/expired). `paymentIntentId`
 * is unique so a webhook can find the one order a Stripe event concerns. Ownership is a user id
 * (signed-in) or a guest key + email (guest checkout); one of the two is always set.
 *
 * `WebhookEvent` records the Stripe event ids already reconciled. A processed id is inserted in
 * the same transaction as the reconciliation, so a replayed event hits the unique index and the
 * transaction aborts — the reconciliation runs exactly once (Article IX: webhooks are idempotent
 * by `event.id`).
 */
import mongoose, { Schema, type Model, type Types } from 'mongoose';
import type { OrderStatus } from '@cartflow/contracts';
import { applyBaseSchema } from '../../models/base.js';

/** A snapshotted responsive image on an order line — a copy, never a ref (orders are immutable). */
export interface OrderLineImage {
  alt: string;
  width: number;
  height: number;
  sources: { avif: string | null; webp: string | null; jpeg: string };
}

export interface OrderLineSub {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  slug: string;
  name: string;
  finish: string;
  size: string | null;
  sku: string;
  image: OrderLineImage | null;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface OrderAddress {
  name: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

export interface OrderDelivery {
  id: string;
  label: string;
  estimate: string;
  priceMinor: number;
}

export interface OrderDoc {
  _id: Types.ObjectId;
  /** Human-friendly reference, derived from the id at creation. */
  number: string;
  /** Signed-in owner, or null for a guest order. */
  userId: Types.ObjectId | null;
  /** Guest cart key for a guest order, or null when a user owns it. */
  guestKey: string | null;
  /** Where the confirmation goes; also links a guest order to an account that later registers it. */
  email: string;
  status: OrderStatus;
  lines: OrderLineSub[];
  currency: string;
  subtotalMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  freeShippingThresholdMinor: number;
  shippingAddress: OrderAddress;
  delivery: OrderDelivery;
  /** The Stripe PaymentIntent this order is paid by. Unique — one order per intent. */
  paymentIntentId: string;
  /** When the pending hold lapses if payment never completes; null once paid/failed/cancelled. */
  holdExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
  deletedAt: Date | null;
}

const orderLineImageSchema = new Schema<OrderLineImage>(
  {
    alt: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    sources: {
      avif: { type: String, default: null },
      webp: { type: String, default: null },
      jpeg: { type: String, required: true },
    },
  },
  { _id: false },
);

const orderLineSchema = new Schema<OrderLineSub>({
  productId: { type: Schema.Types.ObjectId, required: true },
  variantId: { type: Schema.Types.ObjectId, required: true },
  slug: { type: String, required: true },
  name: { type: String, required: true },
  finish: { type: String, required: true },
  size: { type: String, default: null },
  sku: { type: String, required: true },
  image: { type: orderLineImageSchema, default: null },
  unitPriceMinor: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  lineTotalMinor: { type: Number, required: true, min: 0 },
});

const orderAddressSchema = new Schema<OrderAddress>(
  {
    name: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    region: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const orderDeliverySchema = new Schema<OrderDelivery>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    estimate: { type: String, required: true },
    priceMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>({
  number: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  guestKey: { type: String, default: null },
  email: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending_payment', 'paid', 'payment_failed', 'cancelled'],
    required: true,
    default: 'pending_payment',
  },
  lines: { type: [orderLineSchema], required: true },
  currency: { type: String, required: true },
  subtotalMinor: { type: Number, required: true, min: 0 },
  shippingMinor: { type: Number, required: true, min: 0 },
  taxMinor: { type: Number, required: true, min: 0 },
  totalMinor: { type: Number, required: true, min: 0 },
  freeShippingThresholdMinor: { type: Number, required: true, min: 0 },
  shippingAddress: { type: orderAddressSchema, required: true },
  delivery: { type: orderDeliverySchema, required: true },
  paymentIntentId: { type: String, required: true, unique: true },
  holdExpiresAt: { type: Date, default: null },
});
applyBaseSchema(orderSchema, { schemaVersion: 1, softDelete: true, optimisticConcurrency: true });

// Account order history: a customer's orders, newest first, with _id as the cursor tiebreak.
orderSchema.index({ userId: 1, createdAt: -1, _id: -1 });
// The pending-order expiry sweep's work list.
orderSchema.index({ status: 1, holdExpiresAt: 1 });

export const Order: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc>) ?? mongoose.model<OrderDoc>('Order', orderSchema);

export interface WebhookEventDoc {
  _id: Types.ObjectId;
  /** The Stripe `event.id`; unique so each event reconciles exactly once. */
  eventId: string;
  type: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

const webhookEventSchema = new Schema<WebhookEventDoc>({
  eventId: { type: String, required: true, unique: true },
  type: { type: String, required: true },
});
applyBaseSchema(webhookEventSchema, { schemaVersion: 1 });

export const WebhookEvent: Model<WebhookEventDoc> =
  (mongoose.models.WebhookEvent as Model<WebhookEventDoc>) ??
  mongoose.model<WebhookEventDoc>('WebhookEvent', webhookEventSchema);
