/**
 * Vercel serverless entry for the CartFlow API.
 *
 * Vercel does not run the long-lived `server.ts` (`app.listen()` + BullMQ workers); it invokes
 * this function per request. So we export the same Express app `buildApp` produces, but:
 *
 *  - Mongo and Redis are connected once per warm container and cached across invocations (a fresh
 *    connection per request would exhaust the database's connection limit).
 *  - There is no background worker to drain the mail queue, so the confirmation email is sent
 *    INLINE from the payment webhook here (`onOrderPaid`), rendered with the same React Email
 *    template. It is best-effort: a mail failure never fails the webhook.
 *
 * NOT covered on serverless: the reservation-/order-expiry sweep (a BullMQ repeatable job). Holds
 * for abandoned carts/payments are released by the failed-payment webhook immediately; a fully
 * abandoned payment leaks its hold until swept. Add a scheduled sweep (Vercel Cron) to close that.
 *
 * This file imports the COMPILED output in `../dist`, which the `buildCommand` in `vercel.json`
 * produces (it also builds the workspace packages). It is not part of `tsconfig`'s `include`, so
 * it is bundled by Vercel's Node runtime rather than the project's `tsc`.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../dist/src/app.js';
import { connectMongo } from '../dist/src/lib/mongoose.js';
import { createRedis } from '../dist/src/lib/redis.js';
import { mailConfig } from '../dist/src/config/env.js';
import { createResendGateway, noopMailGateway } from '../dist/src/modules/mail/mail.gateway.js';
import { renderOrderConfirmation } from '../dist/src/modules/mail/order-confirmation.js';
import { findOrderById } from '../dist/src/modules/order/order.repository.js';
import { toOrderContract } from '../dist/src/modules/order/order.service.js';

type NodeHandler = (req: IncomingMessage, res: ServerResponse) => void;

let appPromise: Promise<NodeHandler> | null = null;

async function getApp(): Promise<NodeHandler> {
  if (!appPromise) {
    appPromise = (async (): Promise<NodeHandler> => {
      await connectMongo();
      const redis = createRedis();
      await redis.connect();

      const config = mailConfig();
      const mailGateway = config ? createResendGateway(config) : noopMailGateway;

      const app = buildApp({
        redis,
        // No queue worker on serverless — send the confirmation email inline, best-effort.
        onOrderPaid: async (orderId: string) => {
          const order = await findOrderById(orderId);
          if (!order) return;
          const contract = toOrderContract(order);
          const { subject, html } = await renderOrderConfirmation(contract);
          await mailGateway.send({ to: contract.email, subject, html });
        },
      });
      return app as unknown as NodeHandler;
    })();
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  app(req, res);
}
