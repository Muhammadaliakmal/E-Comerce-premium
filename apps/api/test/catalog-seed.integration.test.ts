/**
 * Catalog seed (Stage 8): the seed is real and idempotent (Article I). Running it twice
 * converges to the same catalogue with no duplicates, and the seeded data is queryable
 * through the read API.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { seedCatalog } from '../src/modules/catalog/catalog.seed.js';
import { Category, Media, Product, Variant } from '../src/modules/catalog/catalog.model.js';

let ctx: TestContext;
let app: Express;

beforeAll(async () => {
  ctx = await createTestContext();
  app = ctx.app;
  await Promise.all([Product.init(), Category.init(), Media.init(), Variant.init()]);
});

afterAll(async () => {
  await ctx.teardown();
});

async function counts(): Promise<Record<string, number>> {
  const [categories, media, products, variants] = await Promise.all([
    Category.countDocuments(),
    Media.countDocuments(),
    Product.countDocuments(),
    Variant.countDocuments(),
  ]);
  return { categories, media, products, variants };
}

describe('seedCatalog', () => {
  it('reports what it wrote and inserts on the first run', async () => {
    const result = await seedCatalog();
    expect(result).toEqual({ categories: 4, media: 8, products: 8, variants: 16 });
    expect(await counts()).toEqual({ categories: 4, media: 8, products: 8, variants: 16 });
  });

  it('is idempotent — a second run duplicates nothing', async () => {
    await seedCatalog();
    await seedCatalog();
    expect(await counts()).toEqual({ categories: 4, media: 8, products: 8, variants: 16 });
  });

  it('produces products the read API can list and detail', async () => {
    await seedCatalog();

    const listed = await request(app).get('/api/catalog/products').query({ limit: 60 });
    expect(listed.status).toBe(200);
    expect(listed.body.total).toBe(8);
    expect(listed.body.facets.categories.map((c: { value: string }) => c.value)).toEqual(
      expect.arrayContaining(['seating', 'lighting', 'storage', 'tabletop']),
    );

    const detail = await request(app).get('/api/catalog/products/oak-dining-chair');
    expect(detail.status).toBe(200);
    expect(detail.body.name).toBe('Oak Dining Chair');
    expect(detail.body.variants).toHaveLength(2);
    expect(detail.body.image.sources.jpeg).toContain('oak-dining-chair');
  });
});
