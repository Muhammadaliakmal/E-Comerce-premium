/**
 * Migration runner (Stage 6 deliverable). Applies pending migrations in order,
 * records them, and is idempotent on re-run.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { runMigrations } from '../migrations/runner.js';
import type { Db, Migration } from '../migrations/types.js';
import { createTestContext, type TestContext } from './helpers/harness.js';

let ctx: TestContext;
let db: Db;

beforeAll(async () => {
  ctx = await createTestContext();
  const handle = mongoose.connection.db;
  if (!handle) throw new Error('no db handle');
  db = handle;
});

afterAll(async () => {
  await ctx.teardown();
});

describe('runMigrations', () => {
  it('applies pending migrations once and records them', async () => {
    const first: Migration = {
      version: '0001-seed-flag',
      up: async (d) => {
        await d.collection('_mig_probe').insertOne({ step: 1 });
      },
    };

    const ran = await runMigrations(db, [first]);
    expect(ran).toEqual(['0001-seed-flag']);
    expect(await db.collection('_mig_probe').countDocuments()).toBe(1);

    // Re-running the same set applies nothing and does not duplicate the side effect.
    const again = await runMigrations(db, [first]);
    expect(again).toEqual([]);
    expect(await db.collection('_mig_probe').countDocuments()).toBe(1);
  });

  it('applies only newly added migrations, in version order', async () => {
    const set: Migration[] = [
      {
        version: '0002-b',
        up: async (d) => void (await d.collection('_mig_order').insertOne({ v: 2 })),
      },
      {
        version: '0003-c',
        up: async (d) => void (await d.collection('_mig_order').insertOne({ v: 3 })),
      },
    ];
    const ran = await runMigrations(db, set);
    expect(ran).toEqual(['0002-b', '0003-c']);
    expect(await db.collection('_mig_order').countDocuments()).toBe(2);
  });
});
