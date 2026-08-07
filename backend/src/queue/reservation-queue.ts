/**
 * Reservation-expiry queue (Article VIII.4: "Reservations expire … a BullMQ job releases expired
 * reservations"). A repeatable sweep runs on an interval; the worker releases holds for any cart
 * whose reservation horizon has passed, returning the units to available stock via the ledger.
 * The release logic itself lives in the cart service and is covered by the integration tests.
 */
import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { logger } from '../lib/logger.js';
import { createCartService } from '../modules/cart/cart.service.js';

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

/** The worker that drains the sweep, releasing expired reservations. */
export function createReservationWorker(
  connection: ConnectionOptions,
): Worker<unknown, { released: number }> {
  const service = createCartService();
  const processor: Processor<unknown, { released: number }> = async () => ({
    released: await service.releaseExpired(),
  });

  const worker = new Worker(RESERVATION_QUEUE_NAME, processor, { connection });
  worker.on('failed', (job, err) =>
    logger.error({ jobId: job?.id, err }, 'reservation-expiry sweep failed'),
  );
  return worker;
}
