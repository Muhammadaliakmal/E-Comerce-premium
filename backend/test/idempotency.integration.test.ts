/**
 * Idempotency replay (Stage 6 exit: "Replaying a request with the same
 * Idempotency-Key returns the stored response without re-executing").
 */
import { describe, it, expect, beforeEach } from 'vitest';
import express, { type Express } from 'express';
import request from 'supertest';
import type { Redis } from 'ioredis';
import { idempotency } from '../src/middleware/idempotency.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { createRedisDouble } from './helpers/harness.js';

let redis: Redis;
let handlerCalls: number;

function makeApp(): Express {
  const app = express();
  app.use(express.json());
  app.post('/pay', idempotency(redis), (_req, res) => {
    handlerCalls += 1;
    res.status(201).json({ orderId: 'order-1', calls: handlerCalls });
  });
  app.post('/refund', idempotency(redis), (_req, res) => {
    res.status(201).json({ refundId: 'refund-1' });
  });
  app.use(errorHandler);
  return app;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  redis = createRedisDouble();
  handlerCalls = 0;
});

describe('idempotency middleware', () => {
  it('runs the handler once and replays the stored response on repeat', async () => {
    const app = makeApp();

    const first = await request(app).post('/pay').set('Idempotency-Key', 'key-1').send({});
    expect(first.status).toBe(201);
    expect(first.body).toEqual({ orderId: 'order-1', calls: 1 });

    await wait(25); // let the finish-hook persist the record

    const second = await request(app).post('/pay').set('Idempotency-Key', 'key-1').send({});
    expect(second.status).toBe(201);
    expect(second.body).toEqual({ orderId: 'order-1', calls: 1 }); // replayed, not re-run
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(handlerCalls).toBe(1);
  });

  it('requires an Idempotency-Key header', async () => {
    const res = await request(makeApp()).post('/pay').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects reuse of a key across a different endpoint', async () => {
    const app = makeApp();
    await request(app).post('/pay').set('Idempotency-Key', 'shared').send({});
    await wait(25);
    const res = await request(app).post('/refund').set('Idempotency-Key', 'shared').send({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });
});
