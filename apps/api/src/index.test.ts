import { describe, it, expect } from 'vitest';
import { buildHealth } from './index.js';

describe('api skeleton', () => {
  it('builds a contract-valid health payload', () => {
    const health = buildHealth();
    expect(health.status).toBe('ok');
    expect(typeof health.uptime).toBe('number');
    expect(() => new Date(health.timestamp).toISOString()).not.toThrow();
  });
});
