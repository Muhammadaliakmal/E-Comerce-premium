import { defineConfig } from 'vitest/config';

// Web unit/component tests run in jsdom so DOM APIs (localStorage, matchMedia,
// document) are available. Config lives separately from vite.config.ts so the Tailwind
// plugin's full CSS pipeline is not pulled into the test run.
export default defineConfig({
  test: {
    environment: 'jsdom',
    // A concrete origin so jsdom's localStorage is a working Storage, not an opaque stub.
    environmentOptions: { jsdom: { url: 'http://localhost:3000' } },
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    globals: false,
  },
});
