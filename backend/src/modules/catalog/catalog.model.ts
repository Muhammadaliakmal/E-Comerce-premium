/**
 * Catalog models: `Category`, `Media`, `Product`, `Variant`.
 *
 * The indexes here exist to serve the facet and sort queries (Stage 8 exit: "Every
 * facet query is index-backed — prove it with explain()"). Each compound index is
 * paired with the query shape it supports in a comment.
 *
 * Money is integer minor units (Article VIII.1). `finishes` and `available` are
 * denormalised onto the product so facet counts never fan out to the variants.
 */
import mongoose, { Schema, type Model, type Types } from 'mongoose';
import { applyBaseSchema } from '../../models/base.js';

export interface CategoryDoc {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
  deletedAt: Date | null;
}

const categorySchema = new Schema<CategoryDoc>({
  slug: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: null },
  position: { type: Number, default: 0 },
});
applyBaseSchema(categorySchema, { schemaVersion: 1, softDelete: true });

export interface MediaDoc {
  _id: Types.ObjectId;
  alt: string;
  width: number;
  height: number;
  sources: { avif: string | null; webp: string | null; jpeg: string };
  /** Storage key of the original upload; derivatives are produced by the image job. */
  storageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

const mediaSchema = new Schema<MediaDoc>({
  alt: { type: String, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  sources: {
    avif: { type: String, default: null },
    webp: { type: String, default: null },
    jpeg: { type: String, required: true },
  },
  storageKey: { type: String, default: null },
});
applyBaseSchema(mediaSchema, { schemaVersion: 1 });

export type ProductStatus = 'active' | 'draft' | 'archived';

export interface ProductDoc {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  kicker: string | null;
  description: string;
  categoryId: Types.ObjectId;
  priceMinor: number;
  wasPriceMinor: number | null;
  currency: string;
  badge: string | null;
  finishes: string[];
  available: boolean;
  media: Types.ObjectId[];
  specs: Array<{ label: string; value: string }>;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
  deletedAt: Date | null;
}

const productSchema = new Schema<ProductDoc>({
  slug: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  kicker: { type: String, default: null },
  description: { type: String, required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  priceMinor: { type: Number, required: true, min: 0 },
  wasPriceMinor: { type: Number, default: null, min: 0 },
  currency: { type: String, required: true, default: 'USD' },
  badge: { type: String, default: null },
  finishes: { type: [String], default: [] },
  available: { type: Boolean, default: true },
  media: { type: [{ type: Schema.Types.ObjectId, ref: 'Media' }], default: [] },
  specs: {
    type: [{ label: { type: String, required: true }, value: { type: String, required: true } }],
    default: [],
  },
  status: { type: String, enum: ['active', 'draft', 'archived'], default: 'draft' },
});
applyBaseSchema(productSchema, { schemaVersion: 1, softDelete: true, optimisticConcurrency: true });

// Facet: category filter + price band bucketing.
productSchema.index({ status: 1, categoryId: 1, priceMinor: 1 });
// Facet: finish filter (multikey).
productSchema.index({ status: 1, finishes: 1 });
// Facet: availability filter.
productSchema.index({ status: 1, available: 1 });
// Sort: newest, with _id as the cursor tiebreak.
productSchema.index({ status: 1, createdAt: -1, _id: -1 });
// Sort: price, with _id as the cursor tiebreak.
productSchema.index({ status: 1, priceMinor: 1, _id: 1 });
// Sort: name.
productSchema.index({ status: 1, name: 1, _id: 1 });
// Search: weighted text index.
productSchema.index(
  { name: 'text', kicker: 'text', description: 'text' },
  { weights: { name: 10, kicker: 5, description: 1 }, name: 'product_text' },
);

export interface VariantDoc {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  sku: string;
  finish: string;
  size: string | null;
  priceMinor: number;
  wasPriceMinor: number | null;
  available: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
  deletedAt: Date | null;
}

const variantSchema = new Schema<VariantDoc>({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  sku: { type: String, required: true, unique: true, trim: true },
  finish: { type: String, required: true },
  size: { type: String, default: null },
  priceMinor: { type: Number, required: true, min: 0 },
  wasPriceMinor: { type: Number, default: null, min: 0 },
  available: { type: Boolean, default: true },
  position: { type: Number, default: 0 },
});
applyBaseSchema(variantSchema, { schemaVersion: 1, softDelete: true, optimisticConcurrency: true });

export const Category: Model<CategoryDoc> =
  (mongoose.models.Category as Model<CategoryDoc>) ??
  mongoose.model<CategoryDoc>('Category', categorySchema);

export const Media: Model<MediaDoc> =
  (mongoose.models.Media as Model<MediaDoc>) ?? mongoose.model<MediaDoc>('Media', mediaSchema);

export const Product: Model<ProductDoc> =
  (mongoose.models.Product as Model<ProductDoc>) ??
  mongoose.model<ProductDoc>('Product', productSchema);

export const Variant: Model<VariantDoc> =
  (mongoose.models.Variant as Model<VariantDoc>) ??
  mongoose.model<VariantDoc>('Variant', variantSchema);
