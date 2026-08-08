/**
 * Integration test harness.
 *
 * Boots an in-memory Mongo replica set (transactions need a replica set), connects
 * Mongoose to it, and provides an ioredis double. Returns a built app plus a teardown
 * that tears all of it down. Article XI: integration tests run "through the real
 * validation and auth middleware" — nothing here mocks the app itself.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import RedisMock from 'ioredis-mock';
import type { Redis } from 'ioredis';
import type { Express } from 'express';
import { buildApp, type AppDeps } from '../../src/app.js';
import type { AuthMailer } from '../../src/modules/auth/mailer.js';
import type { PaymentGateway } from '../../src/modules/order/payment.gateway.js';

export interface TestContext {
  app: Express;
  redis: Redis;
  mongo: MongoMemoryReplSet;
  teardown: () => Promise<void>;
}

export interface TestContextOptions {
  mailer?: AuthMailer;
  /** Inject a fake payment gateway; pass `null` to force the unconfigured (503) path. */
  paymentGateway?: PaymentGateway | null;
  onOrderPaid?: (orderId: string) => Promise<void>;
}

/** Start Mongo + Redis doubles and build the app against them. */
export async function createTestContext(options: TestContextOptions = {}): Promise<TestContext> {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri(), { dbName: 'cartflow-test' });

  const redis = new RedisMock() as unknown as Redis;
  const deps: AppDeps = { redis };
  if (options.mailer) deps.mailer = options.mailer;
  if (options.paymentGateway !== undefined) deps.paymentGateway = options.paymentGateway;
  if (options.onOrderPaid) deps.onOrderPaid = options.onOrderPaid;
  const app = buildApp(deps);

  const teardown = async (): Promise<void> => {
    await mongoose.disconnect();
    await mongo.stop();
    await redis.quit();
  };

  return { app, redis, mongo, teardown };
}

/** A fresh ioredis double, for unit-style middleware tests that need no Mongo. */
export function createRedisDouble(): Redis {
  return new RedisMock() as unknown as Redis;
}
