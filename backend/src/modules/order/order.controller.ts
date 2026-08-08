/**
 * Order HTTP adapters. Checkout is open to guests and signed-in customers alike: the owner key is
 * the user id when signed in, else the signed guest id (Article VII). Controllers own no business
 * logic and never touch Mongoose. Async errors propagate to the terminal handler (Express 5).
 */
import type { Request, RequestHandler } from 'express';
import type { CheckoutInput, OrderIdParam } from '@cartflow/contracts';
import { AppError } from '../../lib/app-error.js';
import type { OrderIdentity, OrderService } from './order.service.js';

/** Resolve who is acting: a signed-in user or a guest, plus the cart-hold key and ledger actor. */
function identity(req: Request): OrderIdentity {
  const userId = req.user?.id ?? null;
  const cartKey = userId ?? req.guestId;
  if (!cartKey) throw AppError.unauthorized('No cart identity on this request.');
  return {
    userId,
    guestKey: userId ? null : (req.guestId ?? null),
    cartKey,
    actor: userId ? `user:${userId}` : `guest:${req.guestId ?? 'unknown'}`,
  };
}

export interface OrderController {
  create: RequestHandler;
  get: RequestHandler;
  deliveryOptions: RequestHandler;
}

export function createOrderController(service: OrderService): OrderController {
  const create: RequestHandler = async (req, res) => {
    const body = req.validated?.body as CheckoutInput;
    res.status(201).json(await service.createOrder(identity(req), body));
  };

  const get: RequestHandler = async (req, res) => {
    const { id } = req.validated?.params as OrderIdParam;
    res.status(200).json(await service.getOrder(id, identity(req)));
  };

  const deliveryOptions: RequestHandler = (_req, res) => {
    res.status(200).json({ options: service.deliveryOptions() });
  };

  return { create, get, deliveryOptions };
}

/**
 * The Stripe webhook handler. Mounted with a raw-body parser before the JSON parser so the
 * signature can be verified against the exact bytes (Article IX). It carries no idempotency
 * middleware — reconciliation is idempotent by `event.id` inside the service.
 */
export function orderWebhookHandler(service: OrderService): RequestHandler {
  return async (req, res) => {
    const signature = req.header('stripe-signature');
    if (!signature) throw AppError.validation('Missing Stripe signature.');
    await service.reconcileWebhook(req.body as Buffer, signature);
    res.status(200).json({ received: true });
  };
}
