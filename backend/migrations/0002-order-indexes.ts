/**
 * 0002 — order & webhook-event indexes.
 *
 * The order schema declares these for local dev (Mongoose `autoIndex`); production runs with
 * `autoIndex` off, so they must exist as a versioned migration (Article VIII.6). `createIndex` is
 * idempotent for an identical key + name, so this is safe to run after autoIndex has built them.
 *
 * Each index is annotated with the query it serves: order lookup, a customer's history
 * (Stage 11), the pending-order expiry sweep, and the webhook idempotency guard (Article IX).
 */
import type { Db, Migration } from './types.js';

const migration: Migration = {
  version: '0002-order-indexes',
  async up(db: Db): Promise<void> {
    const orders = db.collection('orders');
    await Promise.all([
      // A webhook finds the one order an event concerns; also enforces one order per intent.
      orders.createIndex({ paymentIntentId: 1 }, { unique: true }),
      // Human reference lookups; unique so two orders never share a number.
      orders.createIndex({ number: 1 }, { unique: true }),
      // Account order history: a customer's orders, newest first, with _id as the cursor tiebreak.
      orders.createIndex({ userId: 1, createdAt: -1, _id: -1 }),
      // The pending-order expiry sweep's work list.
      orders.createIndex({ status: 1, holdExpiresAt: 1 }),
      // Soft-delete filtering.
      orders.createIndex({ deletedAt: 1 }),
    ]);

    const webhookEvents = db.collection('webhookevents');
    // Idempotency by Stripe event.id — a replayed event loses on this unique index.
    await webhookEvents.createIndex({ eventId: 1 }, { unique: true });
  },

  async down(db: Db): Promise<void> {
    await Promise.all([
      db.collection('orders').dropIndexes(),
      db.collection('webhookevents').dropIndexes(),
    ]);
  },
};

export default migration;
