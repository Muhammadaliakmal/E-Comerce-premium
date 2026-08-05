/**
 * Mongoose connection lifecycle.
 *
 * Stage 6 deliverable: "Mongoose connection with retry, graceful shutdown". The
 * connection is opened at boot and closed on shutdown. Callers await
 * `connectMongo()` before `listen()` so the server never accepts traffic without a
 * database.
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/** Global Mongoose settings applied once, before any model compiles. */
mongoose.set('strictQuery', true);

/**
 * Connect to MongoDB, retrying with linear backoff. Mongoose buffers commands until
 * connected, but we still wait for a live connection so a misconfigured URI fails
 * fast and loudly rather than hanging requests later.
 */
export async function connectMongo(uri: string = env.MONGO_URI, maxAttempts = 5): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5_000,
        // Transactions require a replica set; fail rather than silently degrade.
        retryWrites: true,
      });
      logger.info('mongo connected');
      return;
    } catch (err) {
      const last = attempt === maxAttempts;
      logger.warn({ err, attempt, maxAttempts }, 'mongo connection failed');
      if (last) throw err;
      await delay(Math.min(attempt * 500, 3_000));
    }
  }
}

/** Close the connection cleanly during graceful shutdown. */
export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
  logger.info('mongo disconnected');
}

/**
 * Whether the connection is currently usable (readyState 1 === connected). Used by
 * the readiness probe.
 */
export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/** Ping the admin database with a deadline; a stronger readiness signal than state. */
export async function pingMongo(timeoutMs = 1_000): Promise<boolean> {
  const db = mongoose.connection.db;
  if (!db) return false;
  try {
    await Promise.race([
      db.admin().ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('mongo ping timeout')), timeoutMs),
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
