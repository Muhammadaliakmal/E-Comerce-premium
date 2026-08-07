/**
 * Cart — server-authoritative and keyed by user id or guest id (Article VII). A line stores only
 * the variant, its product, and a quantity; price, name, and availability are recomputed from the
 * current product records on every read, so a client can never influence a total. `expiresAt` is
 * the reservation horizon, extended on every mutation; the expiry job releases holds past it.
 * Optimistic concurrency guards contended writes (Article VIII.7).
 */
import mongoose, { Schema, type Model, type Types } from 'mongoose';
import { applyBaseSchema } from '../../models/base.js';

export interface CartLineSub {
  _id: Types.ObjectId;
  variantId: Types.ObjectId;
  productId: Types.ObjectId;
  quantity: number;
}

export interface CartDoc {
  _id: Types.ObjectId;
  /** userId (signed-in) or guestId (anonymous). One cart per key. */
  key: string;
  lines: CartLineSub[];
  /** When the held reservations lapse if the cart is untouched. */
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

const cartLineSchema = new Schema<CartLineSub>({
  variantId: { type: Schema.Types.ObjectId, ref: 'Variant', required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: 1, max: 99 },
});

const cartSchema = new Schema<CartDoc>({
  key: { type: String, required: true, unique: true },
  lines: { type: [cartLineSchema], default: [] },
  expiresAt: { type: Date, required: true },
});
applyBaseSchema(cartSchema, { schemaVersion: 1, optimisticConcurrency: true });

export const Cart: Model<CartDoc> =
  (mongoose.models.Cart as Model<CartDoc>) ?? mongoose.model<CartDoc>('Cart', cartSchema);
