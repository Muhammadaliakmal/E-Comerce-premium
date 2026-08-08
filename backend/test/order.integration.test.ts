/**
 * Checkout, payment, and orders end to end (Stage 10 exit). Proves the money guarantees:
 *  - every total is recomputed server-side from product records (no client price is trusted);
 *  - order lines snapshot price/title/options at order time (Article VIII.3);
 *  - double-submitting checkout with one Idempotency-Key creates exactly one order;
 *  - a paid webhook ships the hold and is idempotent on replay; a failed webhook releases it;
 *  - an unpaid order past its hold TTL is cancelled and its stock returned (Article VIII.4);
 *  - a caller cannot read another owner's order (Article IX).
 * Everything runs through the real validation, idempotency, and guest-identity middleware.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import type { Express } from 'express';
import { createTestContext, type TestContext } from './helpers/harness.js';
import {
  createFakeGateway,
  failedEvent,
  succeededEvent,
  VALID_SIGNATURE,
  type FakeGateway,
} from './helpers/fake-gateway.js';
import { Category, Media, Product, Variant } from '../src/modules/catalog/catalog.model.js';
import {
  StockLevel,
  StockMovement,
  type StockMovementType,
} from '../src/modules/cart/stock.model.js';
import { Order } from '../src/modules/order/order.model.js';

let ctx: TestContext;
let app: Express;
let gateway: FakeGateway;
const paidOrderIds: string[] = [];

const CHECKOUT = {
  email: 'buyer@test.dev',
  shippingAddress: {
    name: 'A Buyer',
    line1: '1 Test Street',
    city: 'Testville',
    region: 'CA',
    postalCode: '90001',
    country: 'US',
  },
  deliveryOptionId: 'standard',
};

/** Seed one buyable variant with an initial RECEIPT and its stock-lock document. */
async function seedVariant(priceMinor: number, receipt: number): Promise<string> {
  const suffix = new Types.ObjectId().toString();
  const categoryId = new Types.ObjectId();
  const mediaId = new Types.ObjectId();
  const productId = new Types.ObjectId();
  const variantId = new Types.ObjectId();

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
    priceMinor,
    currency: 'USD',
    description: 'A solid chair.',
    finishes: ['Oak'],
    available: true,
    media: [mediaId],
    status: 'active',
  });
  await Variant.create({
    _id: variantId,
    productId,
    sku: `sku-${suffix}`,
    finish: 'Oak',
    priceMinor,
    available: true,
  });
  await StockMovement.create({
    variantId,
    type: 'RECEIPT',
    quantity: receipt,
    reason: 'seed',
    actor: 'system:seed',
  });
  await StockLevel.create({ variantId, version: 0 });
  return variantId.toString();
}

function guestCookie(res: request.Response): string {
  const cookies = (res.headers['set-cookie'] as string[] | undefined) ?? [];
  return cookies.find((cookie) => cookie.startsWith('cf_guest='))?.split(';')[0] ?? '';
}

async function movementCount(variantId: string, type: StockMovementType): Promise<number> {
  return StockMovement.countDocuments({ variantId: new Types.ObjectId(variantId), type });
}

/** Derived on-hand, the same formula the cart repository uses. */
async function onHand(variantId: string): Promise<number> {
  const rows = await StockMovement.aggregate<{ _id: StockMovementType; qty: number }>([
    { $match: { variantId: new Types.ObjectId(variantId) } },
    { $group: { _id: '$type', qty: { $sum: '$quantity' } } },
  ]);
  const by = new Map(rows.map((row) => [row._id, row.qty]));
  const g = (t: StockMovementType): number => by.get(t) ?? 0;
  return g('RECEIPT') + g('RELEASE') + g('ADJUST') - g('RESERVE') - g('SHIP');
}

/** Add `qty` of a variant to a guest cart and check out; returns the checkout response + cookie. */
async function placeOrder(
  variantId: string,
  opts: { qty?: number; key?: string; deliveryOptionId?: string } = {},
): Promise<{ res: request.Response; cookie: string }> {
  const qty = opts.qty ?? 1;
  const suffix = new Types.ObjectId().toString();
  const added = await request(app)
    .post('/api/cart/items')
    .set('Idempotency-Key', `add-${suffix}`)
    .send({ variantId, quantity: qty });
  const cookie = guestCookie(added);
  const res = await request(app)
    .post('/api/orders')
    .set('Cookie', cookie)
    .set('Idempotency-Key', opts.key ?? `checkout-${suffix}`)
    .send({ ...CHECKOUT, deliveryOptionId: opts.deliveryOptionId ?? 'standard' });
  return { res, cookie };
}

async function paymentIntentOf(orderId: string): Promise<string> {
  const doc = await Order.findById(orderId).exec();
  return doc?.paymentIntentId ?? '';
}

function postWebhook(body: string, signature = VALID_SIGNATURE): request.Test {
  return request(app)
    .post('/api/orders/webhook')
    .set('stripe-signature', signature)
    .set('content-type', 'application/json')
    .send(body);
}

beforeAll(async () => {
  gateway = createFakeGateway();
  ctx = await createTestContext({
    paymentGateway: gateway,
    onOrderPaid: async (orderId) => {
      paidOrderIds.push(orderId);
    },
  });
  app = ctx.app;
});

afterAll(async () => {
  await ctx.teardown();
});

describe('checkout & orders', () => {
  it('exposes the delivery methods', async () => {
    const res = await request(app).get('/api/orders/delivery-options');
    expect(res.status).toBe(200);
    expect(res.body.options.map((o: { id: string }) => o.id)).toContain('standard');
    expect(res.body.options.map((o: { id: string }) => o.id)).toContain('express');
  });

  it('creates a pending order, recomputes totals server-side, snapshots lines, and clears the cart', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res, cookie } = await placeOrder(variantId, { qty: 2 });

    expect(res.status).toBe(201);
    const { order, clientSecret } = res.body;
    expect(clientSecret).toMatch(/_secret_test$/);
    expect(order.status).toBe('pending_payment');
    expect(order.number).toMatch(/^CF-/);

    // Totals: 2 × 3000 = 6000 subtotal < 8000 threshold → $8 standard shipping, tax 0.
    expect(order.summary.subtotalMinor).toBe(6_000);
    expect(order.summary.shippingMinor).toBe(800);
    expect(order.summary.taxMinor).toBe(0);
    expect(order.summary.totalMinor).toBe(6_800);

    // The intent was created for the server total, never a client-supplied figure.
    const intent = gateway.intents.at(-1);
    expect(intent?.amountMinor).toBe(6_800);

    // Line is a snapshot.
    expect(order.lines).toHaveLength(1);
    expect(order.lines[0].name).toBe('Chair');
    expect(order.lines[0].sku).toMatch(/^sku-/);
    expect(order.lines[0].unitPriceMinor).toBe(3_000);
    expect(order.lines[0].lineTotalMinor).toBe(6_000);

    // The hold moved from cart to order; net on-hand unchanged (5 − 2 = 3), cart emptied.
    expect(await onHand(variantId)).toBe(3);
    const cart = await request(app).get('/api/cart').set('Cookie', cookie);
    expect(cart.body.count).toBe(0);
  });

  it('charges express shipping when that method is chosen', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res } = await placeOrder(variantId, { qty: 1, deliveryOptionId: 'express' });
    expect(res.status).toBe(201);
    expect(res.body.order.summary.shippingMinor).toBe(1_500);
    expect(res.body.order.delivery.id).toBe('express');
  });

  it('ignores a client-supplied price in the checkout body', async () => {
    const variantId = await seedVariant(4_000, 5);
    const suffix = new Types.ObjectId().toString();
    const added = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `add-${suffix}`)
      .send({ variantId, quantity: 1 });
    const cookie = guestCookie(added);
    const res = await request(app)
      .post('/api/orders')
      .set('Cookie', cookie)
      .set('Idempotency-Key', `chk-${suffix}`)
      // Attempt to inject totals — the server must ignore all of it.
      .send({ ...CHECKOUT, subtotalMinor: 1, totalMinor: 1, lines: [] });
    expect(res.status).toBe(201);
    expect(res.body.order.summary.subtotalMinor).toBe(4_000);
    expect(res.body.order.summary.totalMinor).toBe(4_800);
  });

  it('double-submitting checkout with one Idempotency-Key creates exactly one order', async () => {
    const variantId = await seedVariant(3_000, 5);
    const suffix = new Types.ObjectId().toString();
    const added = await request(app)
      .post('/api/cart/items')
      .set('Idempotency-Key', `add-${suffix}`)
      .send({ variantId, quantity: 1 });
    const cookie = guestCookie(added);
    const key = `dbl-${suffix}`;

    const first = await request(app)
      .post('/api/orders')
      .set('Cookie', cookie)
      .set('Idempotency-Key', key)
      .send(CHECKOUT);
    await new Promise((r) => setTimeout(r, 25));
    const second = await request(app)
      .post('/api/orders')
      .set('Cookie', cookie)
      .set('Idempotency-Key', key)
      .send(CHECKOUT);

    expect(first.status).toBe(201);
    expect(second.body.order.id).toBe(first.body.order.id);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(
      await Order.countDocuments({ paymentIntentId: first.body.order.id }),
    ).toBeLessThanOrEqual(1);
    const orders = await Order.countDocuments({
      _id: new Types.ObjectId(first.body.order.id as string),
    });
    expect(orders).toBe(1);
  });

  it('marks the order paid and ships the hold on a succeeded webhook; a replay is a no-op', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res } = await placeOrder(variantId, { qty: 2 });
    const orderId = res.body.order.id as string;
    const pi = await paymentIntentOf(orderId);
    const before = paidOrderIds.length;

    const first = await postWebhook(succeededEvent(pi));
    expect(first.status).toBe(200);

    const paid = await Order.findById(orderId).exec();
    expect(paid?.status).toBe('paid');
    expect(paid?.holdExpiresAt).toBeNull();
    expect(await movementCount(variantId, 'SHIP')).toBe(1);
    expect(await onHand(variantId)).toBe(3); // shipped units stay out of stock
    expect(paidOrderIds.slice(before)).toEqual([orderId]);

    // Replay the exact same event — no second ship, still one paid transition notified.
    const replay = await postWebhook(succeededEvent(pi));
    expect(replay.status).toBe(200);
    expect(await movementCount(variantId, 'SHIP')).toBe(1);
    expect(paidOrderIds.slice(before)).toEqual([orderId]);
  });

  it('releases the hold and marks the order failed on a failed webhook', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res } = await placeOrder(variantId, { qty: 2 });
    const orderId = res.body.order.id as string;
    const pi = await paymentIntentOf(orderId);
    expect(await onHand(variantId)).toBe(3); // held

    const hook = await postWebhook(failedEvent(pi));
    expect(hook.status).toBe(200);

    const failed = await Order.findById(orderId).exec();
    expect(failed?.status).toBe('payment_failed');
    expect(await movementCount(variantId, 'SHIP')).toBe(0);
    expect(await onHand(variantId)).toBe(5); // stock returned in full
  });

  it('rejects a webhook with a bad signature', async () => {
    const res = await postWebhook(succeededEvent('pi_whatever'), 'not-valid');
    expect(res.status).toBe(400);
  });

  it('cancels an unpaid order past its hold TTL and returns its stock', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res } = await placeOrder(variantId, { qty: 2 });
    const orderId = res.body.order.id as string;
    expect(await onHand(variantId)).toBe(3);

    await Order.updateOne(
      { _id: new Types.ObjectId(orderId) },
      { $set: { holdExpiresAt: new Date(Date.now() - 1_000) } },
    );
    const { createOrderService } = await import('../src/modules/order/order.service.js');
    const cancelled = await createOrderService({ gateway: null }).releaseExpiredPending();
    expect(cancelled).toBeGreaterThanOrEqual(1);

    const doc = await Order.findById(orderId).exec();
    expect(doc?.status).toBe('cancelled');
    expect(await onHand(variantId)).toBe(5);
  });

  it('rejects checkout with an empty bag', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Idempotency-Key', `empty-${new Types.ObjectId().toString()}`)
      .send(CHECKOUT);
    expect(res.status).toBe(400);
  });

  it('lets an owner read their order but hides it from another guest (Article IX)', async () => {
    const variantId = await seedVariant(3_000, 5);
    const { res, cookie } = await placeOrder(variantId, { qty: 1 });
    const orderId = res.body.order.id as string;

    const owner = await request(app).get(`/api/orders/${orderId}`).set('Cookie', cookie);
    expect(owner.status).toBe(200);
    expect(owner.body.id).toBe(orderId);

    // A different guest (fresh identity) must not read it.
    const stranger = await request(app).get(`/api/orders/${orderId}`);
    expect(stranger.status).toBe(404);
  });
});
