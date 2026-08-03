import { describe, it, expect } from 'vitest';
import {
  errorResponseSchema,
  healthResponseSchema,
  cursorPaginationQuerySchema,
  paginatedSchema,
} from './index.js';
import { z } from 'zod';

describe('contracts', () => {
  it('accepts a well-formed error envelope', () => {
    const parsed = errorResponseSchema.parse({
      error: { code: 'VALIDATION_FAILED', message: 'Bad input', requestId: 'req_1' },
    });
    expect(parsed.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects an error envelope missing requestId', () => {
    const result = errorResponseSchema.safeParse({
      error: { code: 'X', message: 'y' },
    });
    expect(result.success).toBe(false);
  });

  it('validates the health response', () => {
    const parsed = healthResponseSchema.parse({
      status: 'ok',
      uptime: 1.23,
      timestamp: new Date().toISOString(),
    });
    expect(parsed.status).toBe('ok');
  });

  it('coerces and defaults pagination limit', () => {
    expect(cursorPaginationQuerySchema.parse({}).limit).toBe(24);
    expect(cursorPaginationQuerySchema.parse({ limit: '30' }).limit).toBe(30);
  });

  it('rejects a pagination limit over the max', () => {
    expect(cursorPaginationQuerySchema.safeParse({ limit: 999 }).success).toBe(false);
  });

  it('builds a paginated envelope schema', () => {
    const schema = paginatedSchema(z.object({ id: z.string() }));
    const parsed = schema.parse({ items: [{ id: 'a' }], nextCursor: null });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.nextCursor).toBeNull();
  });
});
