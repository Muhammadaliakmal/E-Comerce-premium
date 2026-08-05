/**
 * Vitest global setup.
 *
 * Runs before any test module is imported, so the environment is valid by the time
 * `config/env.ts` parses it. Tests that exercise real Mongo/Redis inject their own
 * connections (an in-memory replica set and an ioredis double); these values only
 * need to be present and well-formed for the boot-time parse to pass.
 */
process.env.NODE_ENV = 'test';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/cartflow-test?replicaSet=rs0';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.CORS_ORIGINS ??= 'http://localhost:3000';
process.env.LOG_LEVEL ??= 'silent';
process.env.JWT_ACCESS_SECRET ??= 'test_access_secret_at_least_16_chars';
process.env.JWT_REFRESH_SECRET ??= 'test_refresh_secret_at_least_16_chars';
process.env.COOKIE_DOMAIN ??= 'localhost';
