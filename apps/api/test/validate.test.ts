/**
 * Edge validation middleware (Article VII). Parsed input lands on `req.validated`;
 * failures produce a field-level VALIDATION_FAILED envelope.
 */
import { describe, it, expect } from 'vitest';
import express, { type Express } from 'express';
import request from 'supertest';
import { z } from 'zod';
import { validate } from '../src/middleware/validate.js';
import { errorHandler } from '../src/middleware/error-handler.js';

function makeApp(): Express {
  const app = express();
  app.get(
    '/items/:id',
    validate({
      params: z.object({ id: z.coerce.number().int().positive() }),
      query: z.object({ q: z.string().min(1) }),
    }),
    (req, res) => {
      res.json(req.validated);
    },
  );
  app.use(errorHandler);
  return app;
}

describe('validate', () => {
  it('parses and coerces valid input onto req.validated', async () => {
    const res = await request(makeApp()).get('/items/42?q=chair');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ params: { id: 42 }, query: { q: 'chair' } });
  });

  it('reports every offending field with a dotted path', async () => {
    const res = await request(makeApp()).get('/items/-1');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    const paths = (res.body.error.details as Array<{ path: string }>).map((d) => d.path);
    expect(paths).toContain('params.id');
    expect(paths).toContain('query.q');
  });
});
