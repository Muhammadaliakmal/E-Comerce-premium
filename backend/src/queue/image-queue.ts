/**
 * Image derivative queue (Article VII: "Background work goes to BullMQ … image
 * derivatives"). Producers enqueue a media id; the worker derives and stores the
 * AVIF/WebP/JPEG sources. Retried with backoff so a transient storage error recovers
 * without dropping the job.
 */
import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { logger } from '../lib/logger.js';
import type { ObjectStore } from '../lib/object-store.js';
import { deriveMediaDerivatives, type DerivedSources } from '../modules/catalog/image.service.js';

export const IMAGE_QUEUE_NAME = 'image-derivatives';

export interface ImageJobData {
  mediaId: string;
}

/** The queue producers (seed, admin upload) enqueue onto. */
export function createImageQueue(connection: ConnectionOptions): Queue<ImageJobData> {
  return new Queue<ImageJobData>(IMAGE_QUEUE_NAME, { connection });
}

/** Enqueue a derivation with sensible retry/backoff and cleanup on success. */
export async function enqueueImageDerivatives(
  queue: Queue<ImageJobData>,
  mediaId: string,
): Promise<void> {
  await queue.add(
    'derive',
    { mediaId },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: true,
      removeOnFail: 100,
    },
  );
}

/** The worker that drains the queue, deriving derivatives into the injected store. */
export function createImageWorker(
  connection: ConnectionOptions,
  deps: { store: ObjectStore },
): Worker<ImageJobData, DerivedSources> {
  const processor: Processor<ImageJobData, DerivedSources> = (job) =>
    deriveMediaDerivatives(job.data.mediaId, deps);

  const worker = new Worker<ImageJobData, DerivedSources>(IMAGE_QUEUE_NAME, processor, {
    connection,
  });
  worker.on('failed', (job, err) =>
    logger.error({ jobId: job?.id, mediaId: job?.data.mediaId, err }, 'image derivation failed'),
  );
  return worker;
}
