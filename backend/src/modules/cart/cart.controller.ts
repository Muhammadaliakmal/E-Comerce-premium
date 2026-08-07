/**
 * Cart HTTP adapters. The cart is keyed by the authenticated user id or, for guests, the signed
 * guest id (Article VII). Controllers own no business logic and never touch Mongoose.
 */
import type { Request, RequestHandler } from 'express';
import type { AddToCart, CartLineIdParam, UpdateCartLine } from '@cartflow/contracts';
import { AppError } from '../../lib/app-error.js';
import type { CartService } from './cart.service.js';

/** The cart owner: user id when signed in, guest id otherwise. */
function cartKey(req: Request): string {
  const key = req.user?.id ?? req.guestId;
  if (!key) throw AppError.unauthorized('No cart identity on this request.');
  return key;
}

/** Ledger actor — records who caused each stock movement. */
function actor(req: Request): string {
  return req.user ? `user:${req.user.id}` : `guest:${req.guestId ?? 'unknown'}`;
}

export interface CartController {
  get: RequestHandler;
  add: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
}

export function createCartController(service: CartService): CartController {
  const get: RequestHandler = async (req, res) => {
    res.status(200).json(await service.getCart(cartKey(req)));
  };

  const add: RequestHandler = async (req, res) => {
    const body = req.validated?.body as AddToCart;
    res.status(200).json(await service.addItem(cartKey(req), actor(req), body));
  };

  const update: RequestHandler = async (req, res) => {
    const { lineId } = req.validated?.params as CartLineIdParam;
    const { quantity } = req.validated?.body as UpdateCartLine;
    res.status(200).json(await service.setLineQty(cartKey(req), actor(req), lineId, quantity));
  };

  const remove: RequestHandler = async (req, res) => {
    const { lineId } = req.validated?.params as CartLineIdParam;
    res.status(200).json(await service.setLineQty(cartKey(req), actor(req), lineId, 0));
  };

  return { get, add, update, remove };
}
