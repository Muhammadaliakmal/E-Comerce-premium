/**
 * Reservation-expiry queue (Article VIII.4: "Reservations expire … a BullMQ job releases expired
 * reservations"). A repeatable sweep runs on an interval; the worker releases holds for any cart
 * whose reservation horizon has passed AND cancels any placed-but-unpaid order past its hold TTL,
 * returning the units to available stock via the ledger. The release logic lives in the cart and
 * order services and is covered by the integration tests.
 */
import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { logger } from '../lib/logger.js';
import { createCartService } from '../modules/cart/cart.service.js';
import { createOrderService } from '../modules/order/order.service.js';

export const RESERVATION_QUEUE_NAME = 'reservation-expiry';

export function createReservationQueue(connection: ConnectionOptions): Queue {
  return new Queue(RESERVATION_QUEUE_NAME, { connection });
}

/** Schedule the recurring sweep. Idempotent by a fixed scheduler id so restarts don't duplicate it. */
export async function scheduleReservationSweep(queue: Queue, everyMs = 60_000): Promise<void> {
  await queue.upsertJobScheduler(
    'reservation-sweep',
    { every: everyMs },
    { name: 'sweep', opts: { removeOnComplete: true, removeOnFail: 100 } },
  );
}

/** The worker that drains the sweep, releasing expired reservations and cancelling unpaid orders. */
export function createReservationWorker(
  connection: ConnectionOptions,
): Worker<unknown, { releasedCarts: number; cancelledOrders: number }> {
  const cartService = createCartService();
  // The sweep never charges, so the order service needs no payment gateway here.
  const orderService = createOrderService({ gateway: null });
  const processor: Processor<
    unknown,
    { releasedCarts: number; cancelledOrders: number }
  > = async () => ({
    releasedCarts: await cartService.releaseExpired(),
    cancelledOrders: await orderService.releaseExpiredPending(),
  });

  const worker = new Worker(RESERVATION_QUEUE_NAME, processor, { connection });
  worker.on('failed', (job, err) =>
    logger.error({ jobId: job?.id, err }, 'reservation-expiry sweep failed'),
  );
  return worker;
}
