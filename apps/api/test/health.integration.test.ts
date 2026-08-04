/**
 * Health and readiness probes (Stage 6 deliverable), driven through the real app.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Redis } from 'ioredis';
import { buildApp } from '../src/app.js';
import { createTestContext, type TestContext } from './helpers/harness.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

describe('GET /health', () => {
  it('is a 200 liveness signal that never touches dependencies', async () => {
    const res = await request(ctx.app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptime).toBe('number');
  });

  it('echoes an inbound correlation id', async () => {
    const res = await request(ctx.app).get('/health').set('X-Request-Id', 'trace-123');
    expect(res.headers['x-request-id']).toBe('trace-123');
  });
});

describe('GET /ready', () => {
  it('reports 200 ready when Mongo and Redis are both reachable', async () => {
    const res = await request(ctx.app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toEqual({ mongo: true, redis: true });
  });

  it('reports 503 degraded when a dependency is unreachable', async () => {
    const failingRedis = {
      ping: async () => {
        throw new Error('down');
      },
      quit: async () => 'OK',
      call: async () => null,
    } as unknown as Redis;
    const degradedApp = buildApp({ redis: failingRedis });

    const res = await request(degradedApp).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks.redis).toBe(false);
  });
});
