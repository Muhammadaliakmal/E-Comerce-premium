import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Web unit/component tests run in jsdom so DOM APIs (localStorage, matchMedia,
// document) are available. Config lives separately from vite.config.ts so the Tailwind
// plugin's full CSS pipeline is not pulled into the test run.
export default defineConfig({
  // Resolve the workspace packages to source (see vite.config.ts) so tests never depend on a
  // built `dist/` — `pnpm verify` runs the test step before the build step.
  resolve: {
    alias: {
      '@cartflow/contracts': fileURLToPath(
        new URL('../packages/contracts/src/index.ts', import.meta.url),
      ),
      '@cartflow/config': fileURLToPath(
        new URL('../packages/config/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    // A concrete origin so jsdom's localStorage is a working Storage, not an opaque stub.
    environmentOptions: { jsdom: { url: 'http://localhost:3000' } },
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    globals: false,
  },
});
