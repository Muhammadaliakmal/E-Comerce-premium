/**
 * Boot-time config parsing (Article IX / Stage 6 exit: "Deleting a required env var
 * prevents boot with a readable message").
 */
import { describe, it, expect } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const base = {
  MONGO_URI: 'mongodb://localhost:27017/cartflow',
  REDIS_URL: 'redis://localhost:6379',
  CORS_ORIGINS: 'http://localhost:3000,http://localhost:5173',
  JWT_ACCESS_SECRET: 'a_sufficiently_long_access_secret',
  JWT_REFRESH_SECRET: 'a_sufficiently_long_refresh_secret',
};

describe('parseEnv', () => {
  it('accepts a valid environment and applies defaults', () => {
    const env = parseEnv(base);
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(4000);
    expect(env.BODY_LIMIT).toBe('100kb');
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000', 'http://localhost:5173']);
  });

  it('refuses to start when a required variable is missing, naming it', () => {
    const { MONGO_URI: _omit, ...withoutMongo } = base;
    expect(() => parseEnv(withoutMongo)).toThrow(/MONGO_URI/);
    expect(() => parseEnv(withoutMongo)).toThrow(/cannot start/i);
  });

  it('rejects a malformed origin allowlist', () => {
    expect(() => parseEnv({ ...base, CORS_ORIGINS: 'not-a-url' })).toThrow(/CORS_ORIGINS/);
  });

  it('coerces and bounds the port', () => {
    expect(parseEnv({ ...base, API_PORT: '8080' }).API_PORT).toBe(8080);
    expect(() => parseEnv({ ...base, API_PORT: '70000' })).toThrow(/API_PORT/);
  });
});
