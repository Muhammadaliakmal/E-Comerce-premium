/**
 * Cart & reservations end to end (Stage 9 exit). Proves the data-law guarantees:
 *  - server recomputes every total from its own product records (no client price is trusted);
 *  - N simultaneous adds against stock of 1 yield exactly ONE reservation (no oversell);
 *  - replaying an add with the same Idempotency-Key does not double-reserve;
 *  - an expired cart's holds are released back to available stock.
 * Everything runs through the real validation, idempotency, and guest-identity middleware.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import type { Express } from 'express';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { Category, Media, Product, Variant } from '../src/modules/catalog/catalog.model.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { StockLevel, StockMovement } from '../src/modules/cart/stock.model.js';
import { createCartService } from '../src/modules/cart/cart.service.js';

let ctx: TestContext;
let app: Express;

interface SeedOptions {
  priceMinor: number;
  receipt: number;
  available?: boolean;
}

/** Seed one buyable variant with an initial RECEIPT and its stock-lock document. */
async function seedVariant(opts: SeedOptions): Promise<string> {
  const suffix = new Types.ObjectId().toString();
  const categoryId = new Types.ObjectId();
  const mediaId = new Types.ObjectId();
  const productId = new Types.ObjectId();
  const variantId = new Types.ObjectId();
  const available = opts.available ?? true;

  await Category.create({ _id: categoryId, slug: `cat-${suffix}`, name: 'Seating', position: 0 });
  await Media.create({
    _id: mediaId,
    alt: 'A chair',
    width: 800,
    height: 1000,
    sources: { avif: null, webp: null, jpeg: 'https://cdn.test/chair.jpg' },
  });
  await Product.create({
    _id: productId,
    slug: `chair-${suffix}`,
    name: 'Chair',
    categoryId,
    priceMinor: opts.priceMinor,
    currency: 'USD',
    description: 'A solid chair.',
    finishes: ['Oak'],
    available,
    media: [mediaId],
    status: 'active',
  });
  await Variant.create({
    _id: variantId,
    productId,
    sku: `sku-${suffix}`,
    finish: 'Oak',
    priceMinor: opts.priceMinor,
    available,
  });
  if (opts.receipt > 0) {
    await StockMovement.create({
      variantId,
      type: 'RECEIPT',
      quantity: opts.receipt,
      reason: 'seed',
      actor: 'system:seed',
    });
  }
  // Pre-create the lock so concurrent reserves only ever update one existing document.
  await StockLevel.create({ variantId, version: 0 });
  return variantId.toString();
}

/**
 * The signed guest cookie from a response, to thread the same guest across requests. Tests set
 * COOKIE_DOMAIN=localhost, so supertest's agent won't resend the cookie to 127.0.0.1 — the auth
 * tests thread it manually for the same reason.
 */
function guestCookie(res: request.Response): string {
  const cookies = (res.headers['set-cookie'] as string[] | undefined) ?? [];
  return cookies.find((cookie) => cookie.startsWith('cf_guest='))?.split(';')[0] ?? '';
}

beforeAll(async () => {
  ctx = await createTestContext();
  app = ctx.app;
});

afterAll(async () => {
  await ctx.teardown();
});

describe('cart', () => {
  it('adds an item and computes totals server-side, including flat shipping under the threshold', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });
    const agent = request.agent(app);

    const res = await agent
      .post('/api/cart/items')
      .set('Idempotency-Key', `add-${variantId}`)
      .send({ variantId, quantity: 1 });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.lines).toHaveLength(1);
    expect(res.body.lines[0].unitPriceMinor).toBe(3_000);
    expect(res.body.lines[0].lineTotalMinor).toBe(3_000);
    // 3000 < 8000 free-ship threshold → flat $8 shipping, no tax.
    expect(res.body.summary.subtotalMinor).toBe(3_000);
    expect(res.body.summary.shippingMinor).toBe(800);
    expect(res.body.summary.totalMinor).toBe(3_800);
  });

  it('gives free shipping at or above the threshold', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });
    const agent = request.agent(app);
    const res = await agent
      .post('/api/cart/items')
      .set('Idempotency-Key', `add-free-${variantId}`)
      .send({ variantId, quantity: 3 }); // 9000 >= 8000
    expect(res.status).toBe(200);
    expect(res.body.summary.subtotalMinor).toBe(9_000);
    expect(res.body.summary.shippingMinor).toBe(0);
    expect(res.body.summary.totalMinor).toBe(9_000);
  });

  it('adds by productId (a catalog card) by resolving the default variant', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });
    const variant = await Variant.findById(variantId).exec();
    const productId = variant?.productId.toString() ?? '';

    const res = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `by-product-${productId}`)
      .send({ productId, quantity: 1 });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.lines[0].variantId).toBe(variantId);
  });

  it('replays an add with the same Idempotency-Key without double-reserving', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });
    const key = `idem-${variantId}`;

    const first = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', key)
      .send({ variantId, quantity: 1 });
    const cookie = guestCookie(first);
    await new Promise((r) => setTimeout(r, 25));
    const second = await request(app)
      .post('/api/cart/items')
      .set('Cookie', cookie)
      .set('Idempotency-Key', key)
      .send({ variantId, quantity: 1 });

    expect(first.body.count).toBe(1);
    expect(second.body.count).toBe(1); // replayed, not re-run
    expect(second.headers['idempotent-replayed']).toBe('true');
    const reserves = await StockMovement.countDocuments({
      variantId: new Types.ObjectId(variantId),
      type: 'RESERVE',
    });
    expect(reserves).toBe(1);
  });

  it('reserves exactly once when many carts add the last unit at the same time', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 1 });

    // Ten independent guests (no shared agent → distinct guest cookies/carts) race for stock 1.
    const attempts = Array.from({ length: 10 }, (_, i) =>
      request(app)
        .post('/api/cart/items')
        .set('Idempotency-Key', `race-${variantId}-${i}`)
        .send({ variantId, quantity: 1 }),
    );
    const results = await Promise.all(attempts);

    const ok = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);
    expect(ok).toHaveLength(1);
    expect(conflicts).toHaveLength(9);

    const reserves = await StockMovement.countDocuments({
      variantId: new Types.ObjectId(variantId),
      type: 'RESERVE',
    });
    expect(reserves).toBe(1);
  });

  it('updates quantity, releasing or holding the delta, and removes a line', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });
    const added = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `u1-${variantId}`)
      .send({ variantId, quantity: 1 });
    const cookie = guestCookie(added);
    const lineId = added.body.lines[0].id;

    const bumped = await request(app)
      .patch(`/api/cart/items/${lineId}`)
      .set('Cookie', cookie)
      .set('Idempotency-Key', `u2-${variantId}`)
      .send({ quantity: 3 });
    expect(bumped.body.count).toBe(3);

    const removed = await request(app)
      .delete(`/api/cart/items/${lineId}`)
      .set('Cookie', cookie)
      .set('Idempotency-Key', `u3-${variantId}`)
      .send();
    expect(removed.body.count).toBe(0);
    expect(removed.body.lines).toHaveLength(0);
  });

  it('merges a guest cart into the account on login, keeping the held units', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 5 });

    // A guest adds one unit, then registers — the guest cart must survive as a merge.
    const guestAdd = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `merge-${variantId}`)
      .send({ variantId, quantity: 1 });
    const cookie = guestCookie(guestAdd);
    expect(guestAdd.body.count).toBe(1);

    const email = `merge-${new Types.ObjectId().toString()}@test.dev`;
    const registered = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookie)
      .send({ email, password: 'a-strong-passphrase-9', name: 'Merge Tester' });
    expect(registered.status).toBe(201);
    const auth = `Bearer ${registered.body.accessToken as string}`;

    // The account's cart now carries the guest line, and the unit is still reserved exactly once.
    const accountCart = await request(app).get('/api/cart').set('Authorization', auth);
    expect(accountCart.body.count).toBe(1);
    expect(accountCart.body.lines[0].variantId).toBe(variantId);
    const reserves = await StockMovement.countDocuments({
      variantId: new Types.ObjectId(variantId),
      type: 'RESERVE',
    });
    expect(reserves).toBe(1);
  });

  it('releases holds when a cart reservation expires', async () => {
    const variantId = await seedVariant({ priceMinor: 3_000, receipt: 2 });
    const added = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `exp-${variantId}`)
      .send({ variantId, quantity: 2 });
    const cookie = guestCookie(added);

    // Backdate the reservation horizon, then run the expiry sweep.
    await Cart.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1_000) } });
    const released = await createCartService().releaseExpired();
    expect(released).toBeGreaterThanOrEqual(1);

    // The cart is emptied and the two units are back in stock.
    const after = await request(app).get('/api/cart').set('Cookie', cookie);
    expect(after.body.count).toBe(0);
    const reserve = await StockMovement.countDocuments({
      variantId: new Types.ObjectId(variantId),
      type: 'RESERVE',
    });
    const release = await StockMovement.countDocuments({
      variantId: new Types.ObjectId(variantId),
      type: 'RELEASE',
    });
    expect(reserve).toBe(1);
    expect(release).toBe(1);
  });
});
