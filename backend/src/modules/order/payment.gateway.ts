/**
 * Payment gateway — a port, not an implementation (Article VII: layers depend inward). The order
 * service talks to this interface only, so integration tests inject a fake and never touch the
 * network, while production wires the real Stripe implementation from the parsed config.
 *
 * The amount is always passed in by the service, recomputed from product records — the gateway
 * never sees a client-supplied price (Article VII). Webhook parsing verifies the Stripe signature
 * (Article IX); an invalid signature throws and the controller answers 400.
 */
import Stripe from 'stripe';
import type { StripeConfig } from '../../config/env.js';

export interface CreateIntentInput {
  amountMinor: number;
  currency: string;
  orderId: string;
  email: string;
}

export interface CreatedIntent {
  id: string;
  clientSecret: string;
}

export interface PaymentWebhookEvent {
  /** Stripe `event.id` — the idempotency key for reconciliation. */
  id: string;
  type: string;
  /** The PaymentIntent the event concerns, when it is a `payment_intent.*` event. */
  paymentIntentId: string | null;
}

export interface PaymentGateway {
  /** Create a PaymentIntent for the server-computed amount and return its client secret. */
  createIntent(input: CreateIntentInput): Promise<CreatedIntent>;
  /** Verify the signature and parse a webhook payload; throws when the signature is invalid. */
  parseWebhook(rawBody: Buffer, signature: string): PaymentWebhookEvent;
}

/** The real gateway, backed by the Stripe SDK. */
export function createStripeGateway(config: StripeConfig): PaymentGateway {
  const stripe = new Stripe(config.secretKey);

  return {
    async createIntent({ amountMinor, currency, orderId, email }): Promise<CreatedIntent> {
      const intent = await stripe.paymentIntents.create(
        {
          amount: amountMinor,
          currency: currency.toLowerCase(),
          receipt_email: email,
          metadata: { orderId },
          automatic_payment_methods: { enabled: true },
        },
        // A Stripe-level idempotency key so a retried order creation reuses one intent.
        { idempotencyKey: `order:${orderId}` },
      );
      if (!intent.client_secret) {
        throw new Error('Stripe did not return a PaymentIntent client secret.');
      }
      return { id: intent.id, clientSecret: intent.client_secret };
    },

    parseWebhook(rawBody, signature): PaymentWebhookEvent {
      const event = stripe.webhooks.constructEvent(rawBody, signature, config.webhookSecret);
      const object = event.data.object as { id?: string };
      const paymentIntentId = event.type.startsWith('payment_intent.') ? (object.id ?? null) : null;
      return { id: event.id, type: event.type, paymentIntentId };
    },
  };
}
