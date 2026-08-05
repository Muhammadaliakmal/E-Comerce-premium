/**
 * Stage 8 exit criterion: "Every facet query is index-backed — prove it with
 * explain()." Runs the 0001 index migration, then asks MongoDB to explain each of the
 * catalog list/filter/sort/search queries and asserts the winning plan scans an index
 * (IXSCAN or a TEXT stage) rather than the whole collection (COLLSCAN).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { runMigrations } from '../migrations/runner.js';
import { migrations } from '../migrations/index.js';
import { Category, Product } from '../src/modules/catalog/catalog.model.js';

let ctx: TestContext;

const CATEGORIES = ['seating', 'lighting', 'storage'];
const FINISHES = ['Oak', 'Walnut', 'Ash', 'Brass', 'Steel'];

/** Collect every stage `type`/`stage` name in an explain plan tree. */
function planStages(node: unknown, acc: string[] = []): string[] {
  if (node === null || typeof node !== 'object') return acc;
  const obj = node as Record<string, unknown>;
  if (typeof obj.stage === 'string') acc.push(obj.stage);
  for (const value of Object.values(obj)) {
    if (Array.isArray(value)) value.forEach((v) => planStages(v, acc));
    else if (value && typeof value === 'object') planStages(value, acc);
  }
  return acc;
}

/** The winning plan's stage names for a find query. */
async function winningStages(explain: Record<string, unknown>): Promise<string[]> {
  const queryPlanner = explain.queryPlanner as Record<string, unknown> | undefined;
  return planStages(queryPlanner?.winningPlan);
}

beforeAll(async () => {
  ctx = await createTestContext();

  const db = mongoose.connection.db;
  if (!db) throw new Error('no db handle');
  await runMigrations(db, migrations);

  const categoryIds = await Category.insertMany(
    CATEGORIES.map((slug, i) => ({ slug, name: slug, position: i })),
  );

  // Enough rows that an index plan beats a collection scan + blocking sort.
  const products = Array.from({ length: 120 }, (_v, i) => ({
    slug: `product-${i}`,
    name: `Product ${String(i).padStart(3, '0')}`,
    description: `A well-made object number ${i} for the home.`,
    categoryId: categoryIds[i % CATEGORIES.length]!._id,
    priceMinor: 1_000 + i * 250,
    finishes: [FINISHES[i % FINISHES.length]!],
    available: i % 4 !== 0,
    status: 'active' as const,
  }));
  await Product.insertMany(products);
});

afterAll(async () => {
  await ctx.teardown();
});

const activeSeating = () => Category.findOne({ slug: 'seating' }).lean();

describe('catalog queries are index-backed (explain)', () => {
  it('newest sort uses an index, not a collection scan', async () => {
    const explain = (await Product.find({ status: 'active', deletedAt: null })
      .sort({ createdAt: -1, _id: -1 })
      .limit(24)
      .explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('price sort uses an index', async () => {
    const explain = (await Product.find({ status: 'active', deletedAt: null })
      .sort({ priceMinor: 1, _id: 1 })
      .limit(24)
      .explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('name sort uses an index', async () => {
    const explain = (await Product.find({ status: 'active', deletedAt: null })
      .sort({ name: 1, _id: 1 })
      .limit(24)
      .explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('category filter uses an index', async () => {
    const seating = await activeSeating();
    const explain = (await Product.find({
      status: 'active',
      deletedAt: null,
      categoryId: seating!._id,
    })
      .sort({ priceMinor: 1, _id: 1 })
      .explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('finish filter uses the multikey index', async () => {
    const explain = (await Product.find({
      status: 'active',
      deletedAt: null,
      finishes: { $in: ['Oak', 'Brass'] },
    }).explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('availability filter uses an index', async () => {
    const explain = (await Product.find({
      status: 'active',
      deletedAt: null,
      available: true,
    }).explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });

  it('text search uses the text index', async () => {
    const explain = (await Product.find({
      status: 'active',
      deletedAt: null,
      $text: { $search: 'object' },
    }).explain('queryPlanner')) as Record<string, unknown>;
    const stages = await winningStages(explain);
    expect(stages.some((s) => s === 'TEXT_MATCH' || s === 'TEXT' || s === 'IXSCAN')).toBe(true);
    expect(stages).not.toContain('COLLSCAN');
  });

  it('the facet aggregation opens on an index scan', async () => {
    const explain = (await Product.aggregate([
      { $match: { status: 'active' } },
      {
        $facet: {
          availability: [{ $group: { _id: '$available', count: { $sum: 1 } } }],
        },
      },
    ]).explain()) as Record<string, unknown> | Record<string, unknown>[];
    // Aggregation explain shape varies; flatten and scan every stage name present.
    const stages = planStages(explain);
    expect(stages).toContain('IXSCAN');
    expect(stages).not.toContain('COLLSCAN');
  });
});
