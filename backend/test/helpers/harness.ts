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
import { buildApp } from '../../src/app.js';
import type { AuthMailer } from '../../src/modules/auth/mailer.js';

export interface TestContext {
  app: Express;
  redis: Redis;
  mongo: MongoMemoryReplSet;
  teardown: () => Promise<void>;
}

export interface TestContextOptions {
  mailer?: AuthMailer;
}

/** Start Mongo + Redis doubles and build the app against them. */
export async function createTestContext(options: TestContextOptions = {}): Promise<TestContext> {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri(), { dbName: 'cartflow-test' });

  const redis = new RedisMock() as unknown as Redis;
  const app = buildApp(options.mailer ? { redis, mailer: options.mailer } : { redis });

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
