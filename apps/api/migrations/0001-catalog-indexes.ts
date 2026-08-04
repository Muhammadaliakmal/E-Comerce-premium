/**
 * 0001 — catalog indexes.
 *
 * Creates the compound, text, and unique indexes that serve the Stage 8 facet and
 * sort queries. The schemas in `catalog.model.ts` declare the same indexes for local
 * dev (Mongoose `autoIndex`), but production runs with `autoIndex` off, so the indexes
 * must exist as a versioned migration (Article VIII.6). `createIndex` is idempotent for
 * an identical key + name, so this is safe to run after autoIndex has already built them.
 *
 * Each product index is annotated with the query shape it serves — proven index-backed
 * in `catalog-explain.integration.test.ts`.
 */
import type { Db, Migration } from './types.js';

const migration: Migration = {
  version: '0001-catalog-indexes',
  async up(db: Db): Promise<void> {
    const products = db.collection('products');
    await Promise.all([
      // Facet: category filter + price-band bucketing.
      products.createIndex({ status: 1, categoryId: 1, priceMinor: 1 }),
      // Facet: finish filter (multikey).
      products.createIndex({ status: 1, finishes: 1 }),
      // Facet: availability filter.
      products.createIndex({ status: 1, available: 1 }),
      // Sort: newest, with _id as the cursor tiebreak.
      products.createIndex({ status: 1, createdAt: -1, _id: -1 }),
      // Sort: price, with _id as the cursor tiebreak.
      products.createIndex({ status: 1, priceMinor: 1, _id: 1 }),
      // Sort: name.
      products.createIndex({ status: 1, name: 1, _id: 1 }),
      // Search: weighted text index.
      products.createIndex(
        { name: 'text', kicker: 'text', description: 'text' },
        { weights: { name: 10, kicker: 5, description: 1 }, name: 'product_text' },
      ),
      // Uniqueness + soft-delete filtering.
      products.createIndex({ slug: 1 }, { unique: true }),
      products.createIndex({ deletedAt: 1 }),
    ]);

    const variants = db.collection('variants');
    await Promise.all([
      variants.createIndex({ productId: 1 }),
      variants.createIndex({ sku: 1 }, { unique: true }),
      variants.createIndex({ deletedAt: 1 }),
    ]);

    const categories = db.collection('categories');
    await Promise.all([
      categories.createIndex({ slug: 1 }, { unique: true }),
      categories.createIndex({ deletedAt: 1 }),
    ]);
  },

  async down(db: Db): Promise<void> {
    await Promise.all([
      db.collection('products').dropIndexes(),
      db.collection('variants').dropIndexes(),
      db.collection('categories').dropIndexes(),
    ]);
  },
};

export default migration;
