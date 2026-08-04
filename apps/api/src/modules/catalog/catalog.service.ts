/**
 * Catalog service — read-side business rules for the storefront (Article VII: services
 * never touch req/res and never touch Mongoose directly).
 *
 * It resolves the URL-driven query (category slug → id, band keys → ranges, opaque
 * cursor → position), delegates the two index-backed reads to the repository, then
 * maps documents to the `@cartflow/contracts` shapes and labels the facet buckets.
 * Every response is parsed back through its contract schema so the wire shape is
 * guaranteed, not assumed.
 */
import { Types } from 'mongoose';
import {
  catalogListResponseSchema,
  productDetailSchema,
  type CatalogFacets,
  type CatalogListResponse,
  type CatalogQuery,
  type CatalogSort,
  type FacetBucket,
  type Media as MediaContract,
  type ProductDetail,
  type ProductSummary,
  type Variant as VariantContract,
} from '@cartflow/contracts';
import { PRICE_BANDS } from '@cartflow/config';
import { AppError } from '../../lib/app-error.js';
import { encodeCursor, decodeCursor } from '../../lib/cursor.js';
import type { CategoryDoc, MediaDoc, VariantDoc } from './catalog.model.js';
import * as repo from './catalog.repository.js';
import type {
  CursorPosition,
  FacetCounts,
  ProductDetailRow,
  ProductListRow,
  ResolvedFilter,
} from './catalog.repository.js';

export type CatalogService = ReturnType<typeof createCatalogService>;

const AVAILABILITY_LABELS: Record<'true' | 'false', string> = {
  true: 'In stock',
  false: 'Out of stock',
};

export function createCatalogService() {
  // ---- Document → contract mappers ----------------------------------------

  function toMedia(m: MediaDoc): MediaContract {
    return {
      id: m._id.toString(),
      alt: m.alt,
      width: m.width,
      height: m.height,
      sources: m.sources,
    };
  }

  function toVariant(v: VariantDoc): VariantContract {
    return {
      id: v._id.toString(),
      sku: v.sku,
      finish: v.finish,
      size: v.size,
      priceMinor: v.priceMinor,
      wasPriceMinor: v.wasPriceMinor,
      available: v.available,
    };
  }

  function toSummary(row: ProductListRow): ProductSummary {
    const lead = row.media[0];
    return {
      id: row._id.toString(),
      slug: row.slug,
      name: row.name,
      kicker: row.kicker,
      priceMinor: row.priceMinor,
      wasPriceMinor: row.wasPriceMinor,
      currency: row.currency,
      badge: row.badge,
      category: { slug: row.categoryId.slug, name: row.categoryId.name },
      finishes: row.finishes,
      available: row.available,
      image: lead ? toMedia(lead) : null,
    };
  }

  function toDetail(row: ProductDetailRow): ProductDetail {
    return {
      ...toSummary(row),
      description: row.description,
      media: row.media.map(toMedia),
      variants: row.variants.map(toVariant),
      specs: row.specs.map((s) => ({ label: s.label, value: s.value })),
    };
  }

  // ---- Cursor position for the last row of a page -------------------------

  function positionOf(row: ProductListRow, sort: CatalogSort): CursorPosition {
    const id = row._id.toString();
    switch (sort) {
      case 'newest':
        return { v: row.createdAt.getTime(), id };
      case 'price_asc':
      case 'price_desc':
        return { v: row.priceMinor, id };
      case 'name_asc':
        return { v: row.name, id };
    }
  }

  // ---- Facet labelling ----------------------------------------------------

  function facetsFrom(counts: FacetCounts, categories: CategoryDoc[]): CatalogFacets {
    const countByCategory = new Map(counts.categories.map((c) => [c._id.toString(), c.count]));

    // Categories keep their configured display order; drop any with no matches.
    const categoryBuckets: FacetBucket[] = categories
      .filter((c) => (countByCategory.get(c._id.toString()) ?? 0) > 0)
      .map((c) => ({
        value: c.slug,
        label: c.name,
        count: countByCategory.get(c._id.toString()) ?? 0,
      }));

    // Finishes sorted alphabetically; the stored value is both value and label.
    const finishBuckets: FacetBucket[] = counts.finishes
      .map((f) => ({ value: f._id, label: f._id, count: f.count }))
      .sort((a, b) => a.value.localeCompare(b.value));

    // Price bands keyed by their lower boundary, kept in configured order.
    const countByBandLower = new Map(
      counts.priceBands
        .filter((b) => typeof b._id === 'number')
        .map((b) => [b._id as number, b.count]),
    );
    const priceBandBuckets: FacetBucket[] = PRICE_BANDS.filter(
      (band) => (countByBandLower.get(band.minMinor) ?? 0) > 0,
    ).map((band) => ({
      value: band.key,
      label: band.label,
      count: countByBandLower.get(band.minMinor) ?? 0,
    }));

    // Availability in a fixed order: in stock, then out of stock.
    const countByAvailable = new Map(counts.availability.map((a) => [a._id, a.count]));
    const availabilityBuckets: FacetBucket[] = ([true, false] as const)
      .filter((flag) => (countByAvailable.get(flag) ?? 0) > 0)
      .map((flag) => {
        const key = flag ? 'true' : 'false';
        return {
          value: key,
          label: AVAILABILITY_LABELS[key],
          count: countByAvailable.get(flag) ?? 0,
        };
      });

    return {
      categories: categoryBuckets,
      finishes: finishBuckets,
      priceBands: priceBandBuckets,
      availability: availabilityBuckets,
    };
  }

  // ---- Public API ---------------------------------------------------------

  async function list(query: CatalogQuery): Promise<CatalogListResponse> {
    const categories = await repo.listCategories();
    const idBySlug = new Map(categories.map((c) => [c.slug, c._id]));

    // An unknown category slug matches nothing rather than erroring — the grid shows
    // its empty state and the facets reflect the (empty) result.
    const categoryId =
      query.category === undefined
        ? undefined
        : (idBySlug.get(query.category) ?? new Types.ObjectId());

    const priceBands = query.priceBand
      .map((key) => PRICE_BANDS.find((b) => b.key === key))
      .filter((b): b is (typeof PRICE_BANDS)[number] => b !== undefined);

    const filter: ResolvedFilter = {
      q: query.q,
      categoryId,
      finish: query.finish,
      priceBands: [...priceBands],
      available: query.available,
      sort: query.sort,
      cursor: decodeCursor<CursorPosition>(query.cursor),
      limit: query.limit,
    };

    const [rows, counts] = await Promise.all([
      repo.listProducts(filter),
      repo.computeFacets(filter),
    ]);

    const hasMore = rows.length > filter.limit;
    const pageRows = hasMore ? rows.slice(0, filter.limit) : rows;
    const items = pageRows.map(toSummary);
    const last = pageRows.at(-1);
    const nextCursor = hasMore && last ? encodeCursor(positionOf(last, filter.sort)) : null;

    return catalogListResponseSchema.parse({
      items,
      nextCursor,
      facets: facetsFrom(counts, categories),
      total: counts.total[0]?.value ?? 0,
    });
  }

  async function detail(slug: string): Promise<ProductDetail> {
    const row = await repo.findProductBySlug(slug);
    if (!row) throw AppError.notFound('That product could not be found.');
    return productDetailSchema.parse(toDetail(row));
  }

  return { list, detail };
}
