/**
 * Order service — money moves here, correctly, exactly once (Stage 10).
 *
 * Order creation is a single Mongo transaction (Article VII): it recomputes every total from the
 * server's own product records (a client-supplied price is never read), snapshots each line so a
 * later product edit can't rewrite history (Article VIII.3), re-keys the cart's stock hold to the
 * order, creates a Stripe PaymentIntent for the server total, records the order as
 * `pending_payment`, and clears the cart — all or nothing.
 *
 * The payment webhook (signature-verified in the gateway) reconciles the order exactly once,
 * idempotent by Stripe `event.id` (Article IX): success converts the hold to SHIP and marks the
 * order paid; failure releases the hold and marks it failed. A pending order that is never paid
 * has its hold released by an expiry sweep (Article VIII.4).
 *
 * Authorisation is enforced here, per resource (Article IX): a caller may read only their own
 * order — a foreign order is reported as not found, never disclosed.
 */
import mongoose, { Types, type ClientSession } from 'mongoose';
import { DELIVERY_OPTIONS, PENDING_ORDER_TTL_SECONDS } from '@cartflow/config';
import {
  orderSchema,
  type CheckoutInput,
  type CreateOrderResponse,
  type DeliveryOption,
  type Order,
  type OrderLine,
} from '@cartflow/contracts';
import { AppError } from '../../lib/app-error.js';
import { logger } from '../../lib/logger.js';
import { summarize, deliveryOptionById } from '../../lib/pricing.js';
import * as cartRepo from '../cart/cart.repository.js';
import type { MovementInput } from '../cart/cart.repository.js';
import type { StockMovementType } from '../cart/stock.model.js';
import * as repo from './order.repository.js';
import type { OrderDocument } from './order.repository.js';
import type { OrderDoc, OrderLineSub } from './order.model.js';
import type { PaymentGateway } from './payment.gateway.js';

export type OrderService = ReturnType<typeof createOrderService>;

/** Who is placing or reading an order: a signed-in user or a guest, and their cart-hold key. */
export interface OrderIdentity {
  userId: string | null;
  guestKey: string | null;
  /** The cart-hold owner key (user id or guest id) whose reservation becomes the order. */
  cartKey: string;
  /** Ledger actor recorded on each stock movement. */
  actor: string;
}

export interface OrderServiceDeps {
  /** The payment gateway, or null when Stripe is not configured (checkout then 503s). */
  gateway: PaymentGateway | null;
  /**
   * Notified after an order transitions to `paid`, once the transaction has committed. Wired to
   * enqueue the confirmation email on BullMQ; best-effort, so a mail-queue hiccup never fails the
   * webhook (Stripe must still get its 200). Omitted in tests.
   */
  onOrderPaid?: (orderId: string) => Promise<void>;
}

const PAYMENT_INTENT_SUCCEEDED = 'payment_intent.succeeded';
const PAYMENT_INTENT_FAILED = 'payment_intent.payment_failed';

function orderNumber(): string {
  const time = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `CF-${time}${rand}`;
}

function toDeliveryContract(option: DeliveryOption): DeliveryOption {
  return {
    id: option.id,
    label: option.label,
    estimate: option.estimate,
    priceMinor: option.priceMinor,
  };
}

export function createOrderService(deps: OrderServiceDeps) {
  const { gateway } = deps;

  async function withTransaction(fn: (session: ClientSession) => Promise<void>): Promise<void> {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(fn);
    } finally {
      await session.endSession();
    }
  }

  /** Append one stock movement, bumping the per-variant lock so concurrent writes serialise. */
  async function move(input: MovementInput, session: ClientSession): Promise<void> {
    await cartRepo.bumpStockLock(input.variantId, session);
    await cartRepo.insertMovement(input, session);
  }

  function ledger(
    type: StockMovementType,
    variantId: Types.ObjectId,
    quantity: number,
    reason: string,
    actor: string,
    cartKey: string,
  ): MovementInput {
    return { variantId, type, quantity, reason, actor, cartKey, expiresAt: null };
  }

  /**
   * Build the snapshot lines and subtotal from the cart, reading prices under the transaction. An
   * item whose product or variant has since vanished fails the whole checkout with a clear cause.
   */
  async function snapshotLines(
    cart: cartRepo.CartDocument,
    session: ClientSession,
  ): Promise<{ lines: OrderLineSub[]; subtotalMinor: number }> {
    const views = await cartRepo.loadLineViews(
      cart.lines.map((line) => line.variantId),
      session,
    );
    const lines: OrderLineSub[] = [];
    let subtotalMinor = 0;
    for (const line of cart.lines) {
      const view = views.get(line.variantId.toString());
      if (!view) {
        throw AppError.conflict(
          'An item in your bag is no longer available. Remove it to continue.',
        );
      }
      const unitPriceMinor = view.variant.priceMinor;
      const lineTotalMinor = unitPriceMinor * line.quantity;
      subtotalMinor += lineTotalMinor;
      lines.push({
        _id: new Types.ObjectId(),
        productId: view.product._id,
        variantId: view.variant._id,
        slug: view.product.slug,
        name: view.product.name,
        finish: view.variant.finish,
        size: view.variant.size,
        sku: view.variant.sku,
        image: view.media
          ? {
              alt: view.media.alt,
              width: view.media.width,
              height: view.media.height,
              sources: view.media.sources,
            }
          : null,
        unitPriceMinor,
        quantity: line.quantity,
        lineTotalMinor,
      });
    }
    return { lines, subtotalMinor };
  }

  async function createOrder(
    identity: OrderIdentity,
    input: CheckoutInput,
  ): Promise<CreateOrderResponse> {
    if (!gateway) {
      throw AppError.serviceUnavailable('Checkout is temporarily unavailable. Try again shortly.');
    }
    const option = deliveryOptionById(input.deliveryOptionId);
    if (!option) throw AppError.validation('That delivery method is not available.');

    let response: CreateOrderResponse | null = null;

    await withTransaction(async (session) => {
      const cart = await cartRepo.findCartByKey(identity.cartKey, session);
      if (!cart || cart.lines.length === 0) {
        throw AppError.validation('Your bag is empty.');
      }

      const { lines, subtotalMinor } = await snapshotLines(cart, session);
      const summary = summarize(subtotalMinor, option);

      const orderId = new Types.ObjectId();
      const orderKey = `order:${orderId.toHexString()}`;
      const number = orderNumber();

      // Create the PaymentIntent for the server-computed total before committing the order, so a
      // gateway failure aborts the transaction and leaves the cart's hold untouched.
      const intent = await gateway.createIntent({
        amountMinor: summary.totalMinor,
        currency: summary.currency,
        orderId: orderId.toHexString(),
        email: input.email,
      });

      // Re-key each line's hold from the cart to the order: release on the cart key, reserve on
      // the order key. Net available stock is unchanged; the hold now belongs to the order.
      for (const line of lines) {
        await move(
          ledger(
            'RELEASE',
            line.variantId,
            line.quantity,
            `reservation moved to order ${number}`,
            identity.actor,
            identity.cartKey,
          ),
          session,
        );
        await move(
          ledger(
            'RESERVE',
            line.variantId,
            line.quantity,
            `order ${number} pending payment`,
            `order:${orderId.toHexString()}`,
            orderKey,
          ),
          session,
        );
      }

      const order = await repo.createOrder(
        {
          _id: orderId,
          number,
          userId: identity.userId ? new Types.ObjectId(identity.userId) : null,
          guestKey: identity.userId ? null : identity.guestKey,
          email: input.email,
          status: 'pending_payment',
          lines,
          currency: summary.currency,
          subtotalMinor: summary.subtotalMinor,
          shippingMinor: summary.shippingMinor,
          taxMinor: summary.taxMinor,
          totalMinor: summary.totalMinor,
          freeShippingThresholdMinor: summary.freeShippingThresholdMinor,
          shippingAddress: {
            name: input.shippingAddress.name,
            line1: input.shippingAddress.line1,
            line2: input.shippingAddress.line2 ?? '',
            city: input.shippingAddress.city,
            region: input.shippingAddress.region,
            postalCode: input.shippingAddress.postalCode,
            country: input.shippingAddress.country,
          },
          delivery: toDeliveryContract(option),
          paymentIntentId: intent.id,
          holdExpiresAt: new Date(Date.now() + PENDING_ORDER_TTL_SECONDS * 1_000),
        },
        session,
      );

      cart.lines.splice(0, cart.lines.length);
      await cartRepo.saveCart(cart, session);

      response = { order: toOrderContract(order), clientSecret: intent.clientSecret };
    });

    if (!response) throw AppError.serviceUnavailable('Could not place the order. Try again.');
    return response;
  }

  /**
   * Reconcile a verified webhook event exactly once. The fast path returns for a replay already
   * recorded; otherwise the event id and the order update commit together, so a duplicate that
   * races through loses on the unique index and is a no-op.
   */
  async function reconcileWebhook(rawBody: Buffer, signature: string): Promise<void> {
    if (!gateway) throw AppError.serviceUnavailable('Payments are not configured.');
    let event;
    try {
      event = gateway.parseWebhook(rawBody, signature);
    } catch (err) {
      throw new AppError('VALIDATION_FAILED', 'Webhook signature verification failed.', {
        cause: err,
      });
    }

    const succeeded = event.type === PAYMENT_INTENT_SUCCEEDED;
    const failed = event.type === PAYMENT_INTENT_FAILED;
    if ((!succeeded && !failed) || !event.paymentIntentId) return; // nothing to reconcile

    if (await repo.webhookEventExists(event.id)) return; // already handled — replay no-op

    let paidOrderId: string | null = null;
    try {
      await withTransaction(async (session) => {
        await repo.insertWebhookEvent(event.id, event.type, session);
        const order = await repo.findOrderByPaymentIntentId(
          event.paymentIntentId as string,
          session,
        );
        if (!order || order.status !== 'pending_payment') return; // unknown or already resolved

        const orderKey = `order:${order._id.toHexString()}`;
        const actor = 'system:stripe-webhook';
        for (const line of order.lines) {
          if (succeeded) {
            await move(
              ledger(
                'RELEASE',
                line.variantId,
                line.quantity,
                `order ${order.number} paid`,
                actor,
                orderKey,
              ),
              session,
            );
            await move(
              ledger(
                'SHIP',
                line.variantId,
                line.quantity,
                `order ${order.number} paid`,
                actor,
                orderKey,
              ),
              session,
            );
          } else {
            await move(
              ledger(
                'RELEASE',
                line.variantId,
                line.quantity,
                `order ${order.number} payment failed`,
                actor,
                orderKey,
              ),
              session,
            );
          }
        }
        order.status = succeeded ? 'paid' : 'payment_failed';
        order.holdExpiresAt = null;
        await repo.saveOrder(order, session);
        if (succeeded) paidOrderId = order._id.toHexString();
      });
    } catch (err) {
      if (repo.isDuplicateKeyError(err)) return; // concurrent duplicate — handled by the winner
      throw err;
    }

    // Best-effort, post-commit: enqueue the confirmation email. A failure here must not fail the
    // webhook — the payment is already reconciled — so it is logged and swallowed, not thrown.
    if (paidOrderId && deps.onOrderPaid) {
      try {
        await deps.onOrderPaid(paidOrderId);
      } catch (err) {
        logger.error({ err, orderId: paidOrderId }, 'failed to enqueue order confirmation');
      }
    }
  }

  /** Read one order, enforcing per-resource ownership (Article IX). Foreign orders read as 404. */
  async function getOrder(id: string, identity: OrderIdentity): Promise<Order> {
    const order = await repo.findOrderById(id);
    if (!order || !owns(order, identity)) throw AppError.notFound('Order not found.');
    return toOrderContract(order);
  }

  function owns(order: OrderDoc, identity: OrderIdentity): boolean {
    if (order.userId) return identity.userId === order.userId.toString();
    return Boolean(order.guestKey) && identity.cartKey === order.guestKey;
  }

  /** The delivery methods offered at checkout. */
  function deliveryOptions(): DeliveryOption[] {
    return DELIVERY_OPTIONS.map(toDeliveryContract);
  }

  /** Release holds for pending orders past their TTL and cancel them (Article VIII.4). */
  async function releaseExpiredPending(limit = 100): Promise<number> {
    const now = new Date();
    const stale = await repo.findExpiredPendingOrders(now, limit);
    let cancelled = 0;
    for (const candidate of stale) {
      await withTransaction(async (session) => {
        const order = await repo.findOrderById(candidate._id.toHexString(), session);
        if (!order || order.status !== 'pending_payment') return;
        if (!order.holdExpiresAt || order.holdExpiresAt >= new Date()) return;
        const orderKey = `order:${order._id.toHexString()}`;
        for (const line of order.lines) {
          await move(
            ledger(
              'RELEASE',
              line.variantId,
              line.quantity,
              `order ${order.number} expired unpaid`,
              'system:order-expiry',
              orderKey,
            ),
            session,
          );
        }
        order.status = 'cancelled';
        order.holdExpiresAt = null;
        await repo.saveOrder(order, session);
        cancelled += 1;
      });
    }
    return cancelled;
  }

  return { createOrder, reconcileWebhook, getOrder, deliveryOptions, releaseExpiredPending };
}

/** Map a persisted order to the client contract, parsing so the wire shape is guaranteed. */
export function toOrderContract(order: OrderDocument): Order {
  const lines: OrderLine[] = order.lines.map((line) => ({
    productId: line.productId.toString(),
    variantId: line.variantId.toString(),
    slug: line.slug,
    name: line.name,
    finish: line.finish,
    size: line.size,
    sku: line.sku,
    image: line.image
      ? {
          alt: line.image.alt,
          width: line.image.width,
          height: line.image.height,
          sources: line.image.sources,
        }
      : null,
    unitPriceMinor: line.unitPriceMinor,
    quantity: line.quantity,
    lineTotalMinor: line.lineTotalMinor,
  }));

  return orderSchema.parse({
    id: order._id.toString(),
    number: order.number,
    status: order.status,
    email: order.email,
    lines,
    summary: {
      currency: order.currency,
      subtotalMinor: order.subtotalMinor,
      shippingMinor: order.shippingMinor,
      taxMinor: order.taxMinor,
      totalMinor: order.totalMinor,
      freeShippingThresholdMinor: order.freeShippingThresholdMinor,
    },
    shippingAddress: order.shippingAddress,
    delivery: order.delivery,
    createdAt: order.createdAt.toISOString(),
  });
}
