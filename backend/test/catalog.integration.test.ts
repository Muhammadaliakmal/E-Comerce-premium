/**
 * Catalog read API end to end (Stage 8): faceted list, search, sort, cursor
 * pagination, and product detail — through the real validation middleware and rate
 * limiter. Facet counts exclude their own dimension; every query is index-backed
 * (proven separately in catalog-explain.integration.test.ts).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { Types } from 'mongoose';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { Category, Media, Product, Variant } from '../src/modules/catalog/catalog.model.js';

let ctx: TestContext;
let app: Express;

const seatingId = new Types.ObjectId();
const lightingId = new Types.ObjectId();
const leadMediaId = new Types.ObjectId();

async function seed(): Promise<void> {
  await Category.create([
    { _id: seatingId, slug: 'seating', name: 'Seating', position: 0 },
    { _id: lightingId, slug: 'lighting', name: 'Lighting', position: 1 },
  ]);

  await Media.create({
    _id: leadMediaId,
    alt: 'An oak chair against a plain wall',
    width: 1200,
    height: 1500,
    sources: { avif: null, webp: null, jpeg: 'https://cdn.test/oak-chair.jpg' },
  });

  // Prices chosen to land one product in each of four bands.
  const products = [
    {
      slug: 'oak-chair',
      name: 'Oak Chair',
      categoryId: seatingId,
      priceMinor: 12_000, // 100-200
      wasPriceMinor: 15_000,
      finishes: ['Oak', 'Walnut'],
      available: true,
      media: [leadMediaId],
      status: 'active',
      description: 'A solid oak dining chair.',
      specs: [{ label: 'Material', value: 'Solid oak' }],
    },
    {
      slug: 'ash-stool',
      name: 'Ash Stool',
      categoryId: seatingId,
      priceMinor: 4_500, // 25-50
      finishes: ['Ash'],
      available: true,
      media: [],
      status: 'active',
      description: 'A stackable ash stool.',
    },
    {
      slug: 'brass-lamp',
      name: 'Brass Lamp',
      categoryId: lightingId,
      priceMinor: 8_000, // 50-100
      finishes: ['Brass'],
      available: false,
      media: [],
      status: 'active',
      description: 'A weighted brass table lamp.',
    },
    {
      slug: 'steel-sconce',
      name: 'Steel Sconce',
      categoryId: lightingId,
      priceMinor: 2_200, // under-25
      finishes: ['Steel', 'Brass'],
      available: true,
      media: [],
      status: 'active',
      description: 'A minimal steel wall sconce.',
    },
    {
      slug: 'walnut-desk',
      name: 'Walnut Desk',
      categoryId: seatingId,
      priceMinor: 25_000, // 200-plus — but draft, so excluded everywhere
      finishes: ['Walnut'],
      available: true,
      media: [],
      status: 'draft',
      description: 'A draft product that must never surface.',
    },
  ];

  const created = await Product.create(products);
  const oak = created[0]!;
  await Variant.create([
    {
      productId: oak._id,
      sku: 'OAK-CHAIR-OAK',
      finish: 'Oak',
      size: null,
      priceMinor: 12_000,
      available: true,
      position: 0,
    },
    {
      productId: oak._id,
      sku: 'OAK-CHAIR-WAL',
      finish: 'Walnut',
      size: null,
      priceMinor: 12_500,
      available: true,
      position: 1,
    },
  ]);
}

beforeAll(async () => {
  ctx = await createTestContext();
  app = ctx.app;
  // Build the declared indexes so $text queries have their text index.
  await Promise.all([Product.init(), Category.init(), Media.init(), Variant.init()]);
  await seed();
});

afterAll(async () => {
  await ctx.teardown();
});

const list = (query: Record<string, unknown> = {}) =>
  request(app).get('/api/catalog/products').query(query);

describe('GET /api/catalog/products', () => {
  it('returns active products with facets and an accurate total', async () => {
    const res = await list();
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4); // the draft is excluded
    expect(res.body.items).toHaveLength(4);
    expect(res.body.items.map((i: { slug: string }) => i.slug)).not.toContain('walnut-desk');
  });

  it('shapes a summary with category, finishes, lead image, and struck price', async () => {
    const res = await list();
    const oak = res.body.items.find((i: { slug: string }) => i.slug === 'oak-chair');
    expect(oak).toMatchObject({
      name: 'Oak Chair',
      priceMinor: 12_000,
      wasPriceMinor: 15_000,
      currency: 'USD',
      category: { slug: 'seating', name: 'Seating' },
      available: true,
    });
    expect(oak.finishes).toEqual(['Oak', 'Walnut']);
    expect(oak.image.sources.jpeg).toBe('https://cdn.test/oak-chair.jpg');

    const stool = res.body.items.find((i: { slug: string }) => i.slug === 'ash-stool');
    expect(stool.image).toBeNull(); // empty-image path
  });

  it('counts every facet dimension over the active set', async () => {
    const { body } = await list();
    const count = (buckets: Array<{ value: string; count: number }>, value: string) =>
      buckets.find((b) => b.value === value)?.count ?? 0;

    expect(count(body.facets.categories, 'seating')).toBe(2);
    expect(count(body.facets.categories, 'lighting')).toBe(2);
    expect(count(body.facets.finishes, 'Brass')).toBe(2);
    expect(count(body.facets.finishes, 'Oak')).toBe(1);
    expect(count(body.facets.priceBands, 'under-25')).toBe(1);
    expect(count(body.facets.priceBands, '100-200')).toBe(1);
    expect(count(body.facets.availability, 'true')).toBe(3);
    expect(count(body.facets.availability, 'false')).toBe(1);
  });

  it('filters by category', async () => {
    const res = await list({ category: 'lighting' });
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((i: { slug: string }) => i.slug).sort()).toEqual([
      'brass-lamp',
      'steel-sconce',
    ]);
  });

  it('filters by finish (multi-value)', async () => {
    const res = await list({ finish: ['Oak', 'Steel'] });
    expect(res.body.items.map((i: { slug: string }) => i.slug).sort()).toEqual([
      'oak-chair',
      'steel-sconce',
    ]);
  });

  it('filters by price band', async () => {
    const res = await list({ priceBand: '50-100' });
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].slug).toBe('brass-lamp');
  });

  it('filters by availability but keeps both availability facet counts', async () => {
    const res = await list({ available: 'true' });
    expect(res.body.total).toBe(3);
    expect(res.body.items.map((i: { slug: string }) => i.slug)).not.toContain('brass-lamp');

    const count = (buckets: Array<{ value: string; count: number }>, value: string) =>
      buckets.find((b) => b.value === value)?.count ?? 0;
    // Own-dimension excluded: the out-of-stock count still shows.
    expect(count(res.body.facets.availability, 'false')).toBe(1);
    // Cross-dimension applies: lighting now only has the in-stock sconce.
    expect(count(res.body.facets.categories, 'lighting')).toBe(1);
  });

  it('searches product text', async () => {
    const res = await list({ q: 'lamp' });
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].slug).toBe('brass-lamp');
  });

  it('sorts by price ascending and descending', async () => {
    const asc = await list({ sort: 'price_asc' });
    expect(asc.body.items.map((i: { priceMinor: number }) => i.priceMinor)).toEqual([
      2_200, 4_500, 8_000, 12_000,
    ]);
    const desc = await list({ sort: 'price_desc' });
    expect(desc.body.items.map((i: { priceMinor: number }) => i.priceMinor)).toEqual([
      12_000, 8_000, 4_500, 2_200,
    ]);
  });

  it('paginates with an opaque cursor and no overlap', async () => {
    const first = await list({ sort: 'price_asc', limit: 2 });
    expect(first.body.items.map((i: { priceMinor: number }) => i.priceMinor)).toEqual([
      2_200, 4_500,
    ]);
    expect(first.body.nextCursor).toBeTruthy();

    const second = await list({ sort: 'price_asc', limit: 2, cursor: first.body.nextCursor });
    expect(second.body.items.map((i: { priceMinor: number }) => i.priceMinor)).toEqual([
      8_000, 12_000,
    ]);
    expect(second.body.nextCursor).toBeNull(); // last page

    const firstIds = new Set(first.body.items.map((i: { id: string }) => i.id));
    for (const item of second.body.items) expect(firstIds.has(item.id)).toBe(false);
  });

  it('rejects an out-of-range limit', async () => {
    const res = await list({ limit: 999 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /api/catalog/products/:slug', () => {
  it('returns full detail with media, variants, and specs', async () => {
    const res = await request(app).get('/api/catalog/products/oak-chair');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      slug: 'oak-chair',
      description: 'A solid oak dining chair.',
    });
    expect(res.body.media).toHaveLength(1);
    expect(res.body.variants.map((v: { sku: string }) => v.sku)).toEqual([
      'OAK-CHAIR-OAK',
      'OAK-CHAIR-WAL',
    ]);
    expect(res.body.specs).toEqual([{ label: 'Material', value: 'Solid oak' }]);
  });

  it('404s an unknown slug', async () => {
    const res = await request(app).get('/api/catalog/products/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('404s a draft product', async () => {
    const res = await request(app).get('/api/catalog/products/walnut-desk');
    expect(res.status).toBe(404);
  });
});
