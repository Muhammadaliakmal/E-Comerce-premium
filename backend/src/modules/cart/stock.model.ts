/**
 * Stock as a ledger, not a counter (Article VIII.2). `StockMovement` is append-only: every
 * change to a variant's stock is a new document with a type, a positive quantity, a reason, and
 * an actor — so every on-hand number is auditable. On-hand is DERIVED by summing the ledger; it
 * is never stored as a mutable count.
 *
 * `StockLevel` is NOT that count — it is a per-variant lock. Reserving bumps its `version` inside
 * the transaction so two concurrent reservations of the same variant conflict on one document and
 * are serialised by Mongo (one retries and re-reads the ledger). This is what makes overselling
 * impossible while keeping the ledger the single source of truth.
 */
import mongoose, { Schema, type Model, type Types } from 'mongoose';
import { applyBaseSchema } from '../../models/base.js';

export type StockMovementType = 'RECEIPT' | 'RESERVE' | 'RELEASE' | 'SHIP' | 'ADJUST';

export interface StockMovementDoc {
  _id: Types.ObjectId;
  variantId: Types.ObjectId;
  type: StockMovementType;
  /** Positive unit count this movement concerns. */
  quantity: number;
  /** Why it happened — every movement carries a reason (Article VIII.2). */
  reason: string;
  /** Who caused it: a user id, a guest id, or a system actor (e.g. 'system:reservation-expiry'). */
  actor: string;
  /** The cart a RESERVE/RELEASE belongs to; null for RECEIPT/SHIP/ADJUST. */
  cartKey: string | null;
  /** When a RESERVE lapses if not released or converted; null otherwise (audit only). */
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

const stockMovementSchema = new Schema<StockMovementDoc>({
  variantId: { type: Schema.Types.ObjectId, ref: 'Variant', required: true },
  type: { type: String, enum: ['RECEIPT', 'RESERVE', 'RELEASE', 'SHIP', 'ADJUST'], required: true },
  quantity: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true },
  actor: { type: String, required: true },
  cartKey: { type: String, default: null },
  expiresAt: { type: Date, default: null },
});
applyBaseSchema(stockMovementSchema, { schemaVersion: 1 });
// On-hand derivation: group a variant's movements by type.
stockMovementSchema.index({ variantId: 1, type: 1 });

export interface StockLevelDoc {
  _id: Types.ObjectId;
  variantId: Types.ObjectId;
  /** Bumped on every reserve/release to force write-conflict serialisation. Not a stock count. */
  version: number;
}

const stockLevelSchema = new Schema<StockLevelDoc>({
  variantId: { type: Schema.Types.ObjectId, ref: 'Variant', required: true, unique: true },
  version: { type: Number, required: true, default: 0 },
});
applyBaseSchema(stockLevelSchema, { schemaVersion: 1 });

export const StockMovement: Model<StockMovementDoc> =
  (mongoose.models.StockMovement as Model<StockMovementDoc>) ??
  mongoose.model<StockMovementDoc>('StockMovement', stockMovementSchema);

export const StockLevel: Model<StockLevelDoc> =
  (mongoose.models.StockLevel as Model<StockLevelDoc>) ??
  mongoose.model<StockLevelDoc>('StockLevel', stockLevelSchema);
