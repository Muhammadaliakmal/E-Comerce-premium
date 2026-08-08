/**
 * Order & webhook-event data access. Order-writing functions take the Mongo `session` so the
 * order service runs snapshot → re-key hold → create order → clear cart as one transaction
 * (Article VII). The service never touches Mongoose directly; it goes through here.
 */
import { Types, type ClientSession, type HydratedDocument } from 'mongoose';
import { Order, WebhookEvent, type OrderDoc } from './order.model.js';

export type OrderDocument = HydratedDocument<OrderDoc>;

/** Everything needed to build a new order document, minus the base-schema fields. */
export type NewOrder = Omit<
  OrderDoc,
  '_id' | 'createdAt' | 'updatedAt' | 'schemaVersion' | 'deletedAt'
> & { _id: Types.ObjectId };

export async function createOrder(input: NewOrder, session: ClientSession): Promise<OrderDocument> {
  const [order] = await Order.create([input], { session });
  return order as OrderDocument;
}

export function findOrderById(id: string, session?: ClientSession): Promise<OrderDocument | null> {
  if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
  const query = Order.findById(id);
  if (session) query.session(session);
  return query.exec();
}

export function findOrderByPaymentIntentId(
  paymentIntentId: string,
  session: ClientSession,
): Promise<OrderDocument | null> {
  return Order.findOne({ paymentIntentId }).session(session).exec();
}

export async function saveOrder(order: OrderDocument, session: ClientSession): Promise<void> {
  await order.save({ session });
}

/**
 * Record that a Stripe event id is being reconciled, inside the reconciliation transaction. The
 * unique index means a concurrent duplicate throws E11000 on commit, aborting that transaction —
 * so the side effects run exactly once (Article IX). The caller treats a duplicate as a no-op.
 */
export async function insertWebhookEvent(
  eventId: string,
  type: string,
  session: ClientSession,
): Promise<void> {
  await WebhookEvent.create([{ eventId, type }], { session });
}

/** True for a MongoDB duplicate-key (E11000) error — a concurrent insert lost the race. */
export function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11_000;
}

/** Whether a Stripe event id has already been reconciled — the fast-path replay check. */
export async function webhookEventExists(eventId: string): Promise<boolean> {
  return (await WebhookEvent.exists({ eventId })) !== null;
}

/** Pending orders whose hold has lapsed — the expiry sweep's work list. */
export function findExpiredPendingOrders(now: Date, limit: number): Promise<OrderDocument[]> {
  return Order.find({ status: 'pending_payment', holdExpiresAt: { $lt: now } })
    .limit(limit)
    .exec();
}
