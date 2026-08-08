/**
 * A fake payment gateway for integration tests — no network, deterministic ids. `createIntent`
 * records what it was asked to charge (so a test can assert the amount was server-computed), and
 * `parseWebhook` treats the signature `valid` as verified and reads a JSON event from the raw
 * body. A test crafts webhook payloads with `succeededEvent` / `failedEvent`.
 */
import { Types } from 'mongoose';
import type {
  CreateIntentInput,
  CreatedIntent,
  PaymentGateway,
  PaymentWebhookEvent,
} from '../../src/modules/order/payment.gateway.js';

export interface FakeGateway extends PaymentGateway {
  intents: Array<CreateIntentInput & { id: string }>;
}

export const VALID_SIGNATURE = 'valid';

export function createFakeGateway(): FakeGateway {
  const intents: FakeGateway['intents'] = [];
  return {
    intents,
    async createIntent(input: CreateIntentInput): Promise<CreatedIntent> {
      const id = `pi_${new Types.ObjectId().toHexString()}`;
      intents.push({ ...input, id });
      return { id, clientSecret: `${id}_secret_test` };
    },
    parseWebhook(rawBody: Buffer, signature: string): PaymentWebhookEvent {
      if (signature !== VALID_SIGNATURE) throw new Error('Invalid signature.');
      return JSON.parse(rawBody.toString('utf8')) as PaymentWebhookEvent;
    },
  };
}

/** A JSON webhook body for a succeeded payment on `paymentIntentId`. */
export function succeededEvent(
  paymentIntentId: string,
  eventId = `evt_${paymentIntentId}`,
): string {
  return JSON.stringify({ id: eventId, type: 'payment_intent.succeeded', paymentIntentId });
}

/** A JSON webhook body for a failed payment on `paymentIntentId`. */
export function failedEvent(paymentIntentId: string, eventId = `evt_${paymentIntentId}_f`): string {
  return JSON.stringify({ id: eventId, type: 'payment_intent.payment_failed', paymentIntentId });
}
