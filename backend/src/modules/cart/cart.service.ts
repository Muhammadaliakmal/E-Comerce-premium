/**
 * Cart service — server-authoritative cart with oversell-proof reservations (Article VII/VIII).
 *
 * Every mutation runs in a transaction: it bumps the per-variant lock (serialising concurrent
 * reservations of the same variant), checks derived on-hand from the ledger, appends the
 * RESERVE/RELEASE movement, and writes the cart — atomically. Overselling is therefore
 * impossible: the loser of a race retries, re-reads the ledger, and sees the stock is gone.
 *
 * Totals are always recomputed here from the current variant prices; a client-supplied price is
 * never read (Article VII). Money stays integer minor units end to end (Article VIII.1).
 */
import mongoose, { type ClientSession, type Types } from 'mongoose';
import {
  CURRENCY,
  FREE_SHIPPING_THRESHOLD_MINOR,
  RESERVATION_TTL_SECONDS,
  STANDARD_SHIPPING_MINOR,
  TAX_RATE_BPS,
} from '@cartflow/config';
import {
  cartSchema,
  type AddToCart,
  type Cart,
  type CartLine,
  type CartSummary,
  type Media as MediaContract,
} from '@cartflow/contracts';
import { AppError } from '../../lib/app-error.js';
import type { MediaDoc } from '../catalog/catalog.model.js';
import type { CartLineSub } from './cart.model.js';
import * as repo from './cart.repository.js';
import type { CartDocument } from './cart.repository.js';

export type CartService = ReturnType<typeof createCartService>;

const MAX_LINE_QTY = 99;

function reservationHorizon(): Date {
  return new Date(Date.now() + RESERVATION_TTL_SECONDS * 1_000);
}

function toMedia(media: MediaDoc): MediaContract {
  return {
    id: media._id.toString(),
    alt: media.alt,
    width: media.width,
    height: media.height,
    sources: media.sources,
  };
}

function summarize(subtotalMinor: number): CartSummary {
  const shippingMinor =
    subtotalMinor === 0 || subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR
      ? 0
      : STANDARD_SHIPPING_MINOR;
  const taxMinor = Math.round((subtotalMinor * TAX_RATE_BPS) / 10_000);
  return {
    currency: CURRENCY,
    subtotalMinor,
    shippingMinor,
    taxMinor,
    totalMinor: subtotalMinor + shippingMinor + taxMinor,
    freeShippingThresholdMinor: FREE_SHIPPING_THRESHOLD_MINOR,
  };
}

const EMPTY_CART: Cart = cartSchema.parse({ lines: [], summary: summarize(0), count: 0 });

export function createCartService() {
  async function withCartTransaction(fn: (session: ClientSession) => Promise<void>): Promise<void> {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(fn);
    } finally {
      await session.endSession();
    }
  }

  /** Hold `qty` units of a variant. Throws CONFLICT when on-hand is insufficient. */
  async function reserve(
    variantId: Types.ObjectId,
    qty: number,
    cartKey: string,
    actor: string,
    session: ClientSession,
  ): Promise<void> {
    if (qty <= 0) return;
    await repo.bumpStockLock(variantId, session);
    const available = await repo.computeAvailable(variantId, session);
    if (available < qty) {
      throw AppError.conflict('That is more than we have in stock right now.', {
        details: { available },
      });
    }
    await repo.insertMovement(
      {
        variantId,
        type: 'RESERVE',
        quantity: qty,
        reason: 'cart reservation',
        actor,
        cartKey,
        expiresAt: reservationHorizon(),
      },
      session,
    );
  }

  /** Return `qty` held units of a variant to available stock. */
  async function release(
    variantId: Types.ObjectId,
    qty: number,
    cartKey: string,
    actor: string,
    session: ClientSession,
  ): Promise<void> {
    if (qty <= 0) return;
    await repo.bumpStockLock(variantId, session);
    await repo.insertMovement(
      { variantId, type: 'RELEASE', quantity: qty, reason: 'cart release', actor, cartKey },
      session,
    );
  }

  async function buildCart(cart: CartDocument): Promise<Cart> {
    if (cart.lines.length === 0) return EMPTY_CART;
    const views = await repo.loadLineViews(cart.lines.map((line) => line.variantId));

    const lines: CartLine[] = [];
    let subtotalMinor = 0;
    let count = 0;
    for (const line of cart.lines) {
      const view = views.get(line.variantId.toString());
      if (!view) continue; // the variant/product was removed — drop it from the view
      const unitPriceMinor = view.variant.priceMinor;
      const lineTotalMinor = unitPriceMinor * line.quantity;
      subtotalMinor += lineTotalMinor;
      count += line.quantity;
      lines.push({
        id: line._id.toString(),
        productId: view.product._id.toString(),
        variantId: view.variant._id.toString(),
        slug: view.product.slug,
        name: view.product.name,
        finish: view.variant.finish,
        size: view.variant.size,
        image: view.media ? toMedia(view.media) : null,
        unitPriceMinor,
        quantity: line.quantity,
        lineTotalMinor,
        available: view.variant.available,
      });
    }

    return cartSchema.parse({ lines, summary: summarize(subtotalMinor), count });
  }

  async function getCart(key: string): Promise<Cart> {
    const cart = await repo.findCartByKey(key);
    return cart ? buildCart(cart) : EMPTY_CART;
  }

  async function addItem(key: string, actor: string, input: AddToCart): Promise<Cart> {
    await withCartTransaction(async (session) => {
      const variant = input.variantId
        ? await repo.findVariant(input.variantId, session)
        : await repo.findDefaultVariant(input.productId as string, session);
      if (!variant || !variant.available) {
        throw AppError.notFound('That item is no longer available.');
      }
      const cart =
        (await repo.findCartByKey(key, session)) ??
        (await repo.createCart(key, reservationHorizon(), session));

      const existing = cart.lines.find((line) => line.variantId.equals(variant._id));
      const currentQty = existing?.quantity ?? 0;
      const targetQty = Math.min(MAX_LINE_QTY, currentQty + input.quantity);
      const delta = targetQty - currentQty;

      await reserve(variant._id, delta, key, actor, session);

      if (existing) existing.quantity = targetQty;
      else
        cart.lines.push({
          variantId: variant._id,
          productId: variant.productId,
          quantity: targetQty,
        } as CartLineSub);
      cart.expiresAt = reservationHorizon();
      await repo.saveCart(cart, session);
    });
    return getCart(key);
  }

  async function setLineQty(
    key: string,
    actor: string,
    lineId: string,
    quantity: number,
  ): Promise<Cart> {
    await withCartTransaction(async (session) => {
      const cart = await repo.findCartByKey(key, session);
      if (!cart) throw AppError.notFound('Your bag is empty.');
      const line = cart.lines.find((entry) => entry._id.toString() === lineId);
      if (!line) throw AppError.notFound('That item is not in your bag.');

      const targetQty = Math.min(MAX_LINE_QTY, quantity);
      const delta = targetQty - line.quantity;
      if (delta > 0) await reserve(line.variantId, delta, key, actor, session);
      else if (delta < 0) await release(line.variantId, -delta, key, actor, session);

      if (targetQty === 0) (cart.lines as Types.DocumentArray<CartLineSub>).pull(line._id);
      else line.quantity = targetQty;
      cart.expiresAt = reservationHorizon();
      await repo.saveCart(cart, session);
    });
    return getCart(key);
  }

  /**
   * Fold a guest's cart into the user's on login/register (Stage 7 exit: the guest cart survives
   * login as a merge, not a replacement). The held units are already reserved in the ledger under
   * the guest key; release is cart-line-driven, not RESERVE-owner-driven, so moving the lines to
   * the user cart is enough to keep every hold accounted for — no ledger document is mutated. Only
   * quantity that would exceed the per-line cap is returned to stock, via an appended RELEASE.
   */
  async function mergeCarts(guestKey: string, userKey: string): Promise<Cart> {
    if (guestKey === userKey) return getCart(userKey);
    await withCartTransaction(async (session) => {
      const guest = await repo.findCartByKey(guestKey, session);
      if (!guest || guest.lines.length === 0) return;
      const user =
        (await repo.findCartByKey(userKey, session)) ??
        (await repo.createCart(userKey, reservationHorizon(), session));

      const actor = `user:${userKey}`;
      for (const guestLine of guest.lines) {
        const existing = user.lines.find((line) => line.variantId.equals(guestLine.variantId));
        const currentQty = existing?.quantity ?? 0;
        const targetQty = Math.min(MAX_LINE_QTY, currentQty + guestLine.quantity);
        const overflow = currentQty + guestLine.quantity - targetQty;
        if (overflow > 0) await release(guestLine.variantId, overflow, userKey, actor, session);

        if (existing) existing.quantity = targetQty;
        else
          user.lines.push({
            variantId: guestLine.variantId,
            productId: guestLine.productId,
            quantity: targetQty,
          } as CartLineSub);
      }

      guest.lines.splice(0, guest.lines.length);
      user.expiresAt = reservationHorizon();
      await repo.saveCart(guest, session);
      await repo.saveCart(user, session);
    });
    return getCart(userKey);
  }

  /** Release holds for carts whose reservation horizon has passed (the BullMQ expiry job). */
  async function releaseExpired(limit = 100): Promise<number> {
    const carts = await repo.findExpiredCarts(new Date(), limit);
    let released = 0;
    for (const expired of carts) {
      await withCartTransaction(async (session) => {
        const cart = await repo.findCartByKey(expired.key, session);
        if (!cart || cart.lines.length === 0 || cart.expiresAt >= new Date()) return;
        for (const line of cart.lines) {
          await release(
            line.variantId,
            line.quantity,
            cart.key,
            'system:reservation-expiry',
            session,
          );
        }
        cart.lines.splice(0, cart.lines.length);
        await repo.saveCart(cart, session);
        released += 1;
      });
    }
    return released;
  }

  return { getCart, addItem, setLineQty, mergeCarts, releaseExpired };
}
