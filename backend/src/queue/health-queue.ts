/**
 * BullMQ wiring with a single health-check worker.
 *
 * Stage 6 deliverable: "BullMQ setup with one health-check worker." This proves the
 * queue infrastructure end to end — a job enqueued here is picked up and completed by
 * the worker — without introducing any domain work. Real jobs (email, image
 * derivatives, reservation expiry) are added in their stages.
 */
import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { logger } from '../lib/logger.js';

export const HEALTH_QUEUE_NAME = 'health';

export interface HealthJobResult {
  pongAt: string;
}

/** The queue producers enqueue onto. */
export function createHealthQueue(connection: ConnectionOptions): Queue {
  return new Queue(HEALTH_QUEUE_NAME, { connection });
}

/** The worker that drains it. Trivial by design — it only confirms the loop works. */
export function createHealthWorker(connection: ConnectionOptions): Worker {
  const processor: Processor<unknown, HealthJobResult> = async () => ({
    pongAt: new Date().toISOString(),
  });

  const worker = new Worker(HEALTH_QUEUE_NAME, processor, { connection });
  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'health job failed'));
  return worker;
}
