/**
 * Server lifecycle.
 *
 * Owns everything `buildApp` deliberately does not: connecting Mongo, running
 * migrations, opening Redis and the BullMQ worker, binding the port, and shutting all
 * of it down cleanly on a signal. `index.ts` calls `startServer`; tests never do —
 * they use `buildApp` with in-memory doubles.
 */
import { createServer, type Server } from 'node:http';
import mongoose from 'mongoose';
import type { Queue, Worker } from 'bullmq';
import { env, mailConfig, s3Config } from './config/env.js';
import { logger } from './lib/logger.js';
import { createRedis, createBullConnection } from './lib/redis.js';
import { connectMongo, disconnectMongo } from './lib/mongoose.js';
import { createS3ObjectStore } from './lib/object-store.js';
import { buildApp } from './app.js';
import { createResendGateway, noopMailGateway } from './modules/mail/mail.gateway.js';
import { createHealthQueue, createHealthWorker } from './queue/health-queue.js';
import { createImageQueue, createImageWorker } from './queue/image-queue.js';
import { createMailQueue, createMailWorker, enqueueOrderConfirmation } from './queue/mail-queue.js';
import {
  createReservationQueue,
  createReservationWorker,
  scheduleReservationSweep,
} from './queue/reservation-queue.js';
import { runMigrations } from '../migrations/runner.js';
import { migrations } from '../migrations/index.js';

export interface RunningServer {
  server: Server;
  stop: () => Promise<void>;
}

export async function startServer(): Promise<RunningServer> {
  // 1. Database, then migrations — the app must not serve on an unmigrated schema.
  await connectMongo();
  const db = mongoose.connection.db;
  if (db) {
    const ran = await runMigrations(db, migrations, logger);
    logger.info({ applied: ran.length }, 'migrations checked');
  }

  // 2. Redis (app + BullMQ connections are separate; workers need a blocking one).
  const redis = createRedis();
  await redis.connect();
  const queueConnection = createBullConnection();
  const workerConnection = createBullConnection();
  const healthQueue: Queue = createHealthQueue(queueConnection);
  const healthWorker: Worker = createHealthWorker(workerConnection);

  // Reservation-expiry sweep — releases holds for carts past their TTL and cancels unpaid orders
  // past their hold TTL (Article VIII.4).
  const reservationQueue: Queue = createReservationQueue(queueConnection);
  const reservationWorker: Worker = createReservationWorker(workerConnection);
  await scheduleReservationSweep(reservationQueue);
  logger.info('reservation-expiry worker started');

  // Transactional mail — the order webhook enqueues confirmations here. Without a Resend config
  // the worker still drains the queue but sends nothing (no-op gateway), so nothing is logged.
  const mail = mailConfig();
  const mailGateway = mail ? createResendGateway(mail) : noopMailGateway;
  const mailQueue = createMailQueue(queueConnection);
  const mailWorker = createMailWorker(workerConnection, { gateway: mailGateway });
  logger.info({ configured: Boolean(mail) }, 'mail worker started');

  // Image derivative worker — only when media storage is configured. Without it the
  // API still serves the catalogue (media keep their JPEG baseline).
  const storage = s3Config();
  let imageQueue: Queue | undefined;
  let imageWorker: Worker | undefined;
  if (storage) {
    const store = createS3ObjectStore(storage);
    imageQueue = createImageQueue(queueConnection);
    imageWorker = createImageWorker(workerConnection, { store });
    logger.info({ bucket: storage.bucket }, 'image derivative worker started');
  } else {
    logger.warn('S3 not configured; image derivative worker is disabled');
  }

  // 3. HTTP. The order webhook enqueues the confirmation email after a payment is reconciled.
  const app = buildApp({
    redis,
    onOrderPaid: (orderId) => enqueueOrderConfirmation(mailQueue, orderId),
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(env.API_PORT, resolve));
  logger.info({ port: env.API_PORT, env: env.NODE_ENV }, 'api listening');

  let stopping = false;
  const stop = async (): Promise<void> => {
    if (stopping) return;
    stopping = true;
    logger.info('shutting down');
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    await healthWorker.close();
    await healthQueue.close();
    await reservationWorker.close();
    await reservationQueue.close();
    await mailWorker.close();
    await mailQueue.close();
    if (imageWorker) await imageWorker.close();
    if (imageQueue) await imageQueue.close();
    await Promise.all([redis.quit(), queueConnection.quit(), workerConnection.quit()]);
    await disconnectMongo();
    logger.info('shutdown complete');
  };

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      stop()
        .then(() => process.exit(0))
        .catch((err) => {
          logger.error({ err }, 'error during shutdown');
          process.exit(1);
        });
    });
  }

  return { server, stop };
}
