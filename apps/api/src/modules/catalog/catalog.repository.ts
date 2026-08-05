/**
 * Catalog persistence — the only layer that touches Mongoose (Article VII).
 *
 * Every query here is served by a compound index declared in `catalog.model.ts`
 * (Stage 8 exit: "Every facet query is index-backed — prove it with explain()"):
 *  - the list uses one of the sort indexes plus a keyset cursor predicate;
 *  - the facet aggregation matches on `status`/`deletedAt` (+ optional `$text`) first,
 *    then counts each dimension with the *other* dimensions applied, so multi-select
 *    within a dimension widens rather than narrows its own counts.
 *
 * The service resolves the category slug to an id and the price-band keys to ranges,
 * then passes this `ResolvedFilter` down; the repository never re-reads product copy
 * to interpret a query.
 */
import { Types, type PipelineStage, type FilterQuery } from 'mongoose';
import type { CatalogSort } from '@cartflow/contracts';
import { PRICE_BANDS, type PriceBand } from '@cartflow/config';
import {
  Category,
  Media,
  Product,
  Variant,
  type CategoryDoc,
  type MediaDoc,
  type ProductDoc,
  type VariantDoc,
} from './catalog.model.js';

/** The last row's sort position, used to resume a keyset page. Opaque to clients. */
export interface CursorPosition {
  /** Primary sort value: epoch ms for `newest`, `priceMinor` for price, `name` for name. */
  v: number | string;
  /** Tiebreak `_id` as a hex string. */
  id: string;
}

/** A query with slugs/keys resolved to database values, ready to execute. */
export interface ResolvedFilter {
  q?: string | undefined;
  categoryId?: Types.ObjectId | undefined;
  finish: string[];
  priceBands: PriceBand[];
  available?: boolean | undefined;
  sort: CatalogSort;
  cursor?: CursorPosition | null;
  limit: number;
}

/** A product row for the grid, with its category and lead image resolved. */
export interface ProductListRow extends Omit<ProductDoc, 'categoryId' | 'media'> {
  categoryId: Pick<CategoryDoc, '_id' | 'slug' | 'name'>;
  media: MediaDoc[];
}

/** A full product with its category, ordered media, and variants resolved. */
export interface ProductDetailRow extends ProductListRow {
  variants: VariantDoc[];
}

/** Raw `$facet` output. Ids are the grouped values; counts are per bucket. */
export interface FacetCounts {
  categories: Array<{ _id: Types.ObjectId; count: number }>;
  finishes: Array<{ _id: string; count: number }>;
  priceBands: Array<{ _id: number | string; count: number }>;
  availability: Array<{ _id: boolean; count: number }>;
  total: Array<{ value: number }>;
}

/** Sort index → Mongo sort spec. Each matches an index in `catalog.model.ts`. */
const SORT_SPEC: Record<CatalogSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { priceMinor: 1, _id: 1 },
  price_desc: { priceMinor: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
};

/** `$bucket` lower boundaries, derived from the shared band definitions. */
function bucketBoundaries(bands: readonly PriceBand[]): number[] {
  const lowers = bands.map((b) => b.minMinor);
  // A finite closing boundary is required; nothing is priced near this ceiling.
  return [...lowers, Number.MAX_SAFE_INTEGER];
}

/** OR of the selected bands' ranges: `[minMinor, maxMinor)`, open-ended when null. */
function priceBandOr(bands: PriceBand[]): FilterQuery<ProductDoc> {
  return {
    $or: bands.map((b) =>
      b.maxMinor === null
        ? { priceMinor: { $gte: b.minMinor } }
        : { priceMinor: { $gte: b.minMinor, $lt: b.maxMinor } },
    ),
  };
}

type Dimension = 'category' | 'finish' | 'priceBand' | 'available';

/** The structural (non-text) filters, optionally dropping one dimension for its facet. */
function structuralMatch(f: ResolvedFilter, exclude?: Dimension): FilterQuery<ProductDoc> {
  const match: FilterQuery<ProductDoc> = {};
  const and: FilterQuery<ProductDoc>[] = [];
  if (exclude !== 'category' && f.categoryId) match.categoryId = f.categoryId;
  if (exclude !== 'finish' && f.finish.length > 0) match.finishes = { $in: f.finish };
  if (exclude !== 'available' && f.available !== undefined) match.available = f.available;
  if (exclude !== 'priceBand' && f.priceBands.length > 0) and.push(priceBandOr(f.priceBands));
  if (and.length > 0) match.$and = and;
  return match;
}

/** Keyset predicate for "everything after the cursor", matching the sort direction. */
function cursorPredicate(sort: CatalogSort, cursor: CursorPosition): FilterQuery<ProductDoc> {
  const id = new Types.ObjectId(cursor.id);
  switch (sort) {
    case 'newest': {
      const at = new Date(cursor.v as number);
      return { $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: id } }] };
    }
    case 'price_asc':
      return {
        $or: [{ priceMinor: { $gt: cursor.v } }, { priceMinor: cursor.v, _id: { $gt: id } }],
      };
    case 'price_desc':
      return {
        $or: [{ priceMinor: { $lt: cursor.v } }, { priceMinor: cursor.v, _id: { $lt: id } }],
      };
    case 'name_asc':
      return { $or: [{ name: { $gt: cursor.v } }, { name: cursor.v, _id: { $gt: id } }] };
  }
}

/** All non-deleted categories, in display order. Small set; read once per request. */
export function listCategories(): Promise<CategoryDoc[]> {
  return Category.find().sort({ position: 1, name: 1 }).lean<CategoryDoc[]>().exec();
}

/**
 * One page of products for the grid. Fetches `limit + 1` so the caller can tell
 * whether a next page exists without a second count. Soft-deleted rows are excluded
 * by the base-schema hook.
 */
export async function listProducts(f: ResolvedFilter): Promise<ProductListRow[]> {
  const filter: FilterQuery<ProductDoc> = { status: 'active', ...structuralMatch(f) };
  if (f.q) filter.$text = { $search: f.q };
  if (f.cursor) {
    filter.$and = [...(filter.$and ?? []), cursorPredicate(f.sort, f.cursor)];
  }

  return Product.find(filter)
    .sort(SORT_SPEC[f.sort])
    .limit(f.limit + 1)
    .populate<{ categoryId: Pick<CategoryDoc, '_id' | 'slug' | 'name'> }>('categoryId', 'slug name')
    .populate<{ media: MediaDoc[] }>('media')
    .lean<ProductListRow[]>()
    .exec();
}

/**
 * Facet counts for the current query. One aggregation, four dimensions, each counted
 * with the *other* dimensions applied (so selecting a finish does not zero the finish
 * counts). `$text` — when present — must be the first stage, so structural filters run
 * inside the `$facet` branches.
 */
export function computeFacets(f: ResolvedFilter): Promise<FacetCounts> {
  const firstMatch: FilterQuery<ProductDoc> = { status: 'active' };
  if (f.q) firstMatch.$text = { $search: f.q };

  const pipeline: PipelineStage[] = [
    { $match: firstMatch },
    {
      $facet: {
        categories: [
          { $match: structuralMatch(f, 'category') },
          { $group: { _id: '$categoryId', count: { $sum: 1 } } },
        ],
        finishes: [
          { $match: structuralMatch(f, 'finish') },
          { $unwind: '$finishes' },
          { $group: { _id: '$finishes', count: { $sum: 1 } } },
        ],
        priceBands: [
          { $match: structuralMatch(f, 'priceBand') },
          {
            // Always bucket over every band — the price-band dimension is excluded
            // from its own facet, so the counts must span the full range.
            $bucket: {
              groupBy: '$priceMinor',
              boundaries: bucketBoundaries(PRICE_BANDS),
              default: 'other',
              output: { count: { $sum: 1 } },
            },
          },
        ],
        availability: [
          { $match: structuralMatch(f, 'available') },
          { $group: { _id: '$available', count: { $sum: 1 } } },
        ],
        total: [{ $match: structuralMatch(f) }, { $count: 'value' }],
      },
    },
  ];

  return Product.aggregate<FacetCounts>(pipeline)
    .exec()
    .then((rows) => rows[0] ?? emptyFacets());
}

/** A product with everything the detail page needs: category, media, variants. */
export async function findProductBySlug(slug: string): Promise<ProductDetailRow | null> {
  const product = await Product.findOne({ slug, status: 'active' })
    .populate<{ categoryId: Pick<CategoryDoc, '_id' | 'slug' | 'name'> }>('categoryId', 'slug name')
    .populate<{ media: MediaDoc[] }>('media')
    .lean<ProductListRow | null>()
    .exec();
  if (!product) return null;

  const variants = await Variant.find({ productId: product._id })
    .sort({ position: 1, _id: 1 })
    .lean<VariantDoc[]>()
    .exec();

  return { ...product, variants };
}

function emptyFacets(): FacetCounts {
  return { categories: [], finishes: [], priceBands: [], availability: [], total: [] };
}

// ---- Media (image pipeline) -----------------------------------------------

export function findMediaById(id: string): Promise<MediaDoc | null> {
  if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
  return Media.findById(id).lean<MediaDoc>().exec();
}

/** Store the derived source URLs and the true pixel dimensions on a media row. */
export async function updateMediaDerivatives(
  id: string,
  sources: MediaDoc['sources'],
  dimensions: { width: number; height: number },
): Promise<void> {
  await Media.updateOne(
    { _id: id },
    { $set: { sources, width: dimensions.width, height: dimensions.height } },
  ).exec();
}

// Re-export the model handles so callers (seed, image job) import from one place.
export { Category, Media, Product, Variant };
