/**
 * The single error envelope (Article VII): every error is
 * `{ error: { code, message, details?, requestId } }`.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestContext, type TestContext } from './helpers/harness.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

describe('error envelope', () => {
  it('returns a NOT_FOUND envelope for an unknown route', async () => {
    const res = await request(ctx.app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
    expect(typeof res.body.error.requestId).toBe('string');
  });

  it('maps malformed JSON to a 400 VALIDATION_FAILED envelope', async () => {
    const res = await request(ctx.app)
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send('{ "broken": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('binds the envelope requestId to the inbound correlation id', async () => {
    const res = await request(ctx.app).get('/api/nope').set('X-Request-Id', 'trace-err');
    expect(res.body.error.requestId).toBe('trace-err');
    expect(res.headers['x-request-id']).toBe('trace-err');
  });
});
