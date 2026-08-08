/**
 * Transactional-mail queue (Article VII: "Background work goes to BullMQ — email …"). A request
 * never blocks on delivery: the order webhook enqueues a job with the order id, and the worker
 * loads the order, renders the React Email template, and sends it via the injected mail gateway.
 * Retried with backoff so a transient mail-provider error recovers without dropping the message.
 */
import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { logger } from '../lib/logger.js';
import { renderOrderConfirmation } from '../modules/mail/order-confirmation.js';
import type { MailGateway } from '../modules/mail/mail.gateway.js';
import { findOrderById } from '../modules/order/order.repository.js';
import { toOrderContract } from '../modules/order/order.service.js';

export const MAIL_QUEUE_NAME = 'mail';

export type MailJobData = { type: 'order-confirmation'; orderId: string };

export function createMailQueue(connection: ConnectionOptions): Queue<MailJobData> {
  return new Queue<MailJobData>(MAIL_QUEUE_NAME, { connection });
}

/** Enqueue the confirmation email for a paid order. Called by the order webhook after commit. */
export async function enqueueOrderConfirmation(
  queue: Queue<MailJobData>,
  orderId: string,
): Promise<void> {
  await queue.add(
    'order-confirmation',
    { type: 'order-confirmation', orderId },
    {
      attempts: 5,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: true,
      removeOnFail: 100,
    },
  );
}

/** The worker that renders and sends queued mail through the injected gateway. */
export function createMailWorker(
  connection: ConnectionOptions,
  deps: { gateway: MailGateway },
): Worker<MailJobData, void> {
  const processor: Processor<MailJobData, void> = async (job) => {
    const order = await findOrderById(job.data.orderId);
    if (!order) {
      logger.warn({ orderId: job.data.orderId }, 'mail job skipped: order not found');
      return;
    }
    const contract = toOrderContract(order);
    const { subject, html } = await renderOrderConfirmation(contract);
    await deps.gateway.send({ to: contract.email, subject, html });
  };

  const worker = new Worker<MailJobData, void>(MAIL_QUEUE_NAME, processor, { connection });
  worker.on('failed', (job, err) =>
    logger.error({ jobId: job?.id, orderId: job?.data.orderId, err }, 'mail delivery failed'),
  );
  return worker;
}
