import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Resolve workspace packages to their TypeScript source during tests, so the
// suite does not require a prior build step. Runtime (build/start) still uses
// the compiled dist output via each package's "exports".
export default defineConfig({
  resolve: {
    alias: {
      '@cartflow/config': fileURLToPath(
        new URL('../../packages/config/src/index.ts', import.meta.url),
      ),
      '@cartflow/contracts': fileURLToPath(
        new URL('../../packages/contracts/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'node',
    // Set a valid environment before any module that parses it at import time.
    setupFiles: ['./test/setup.ts'],
    // The in-memory Mongo replica set needs headroom to spin up on a cold cache.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
