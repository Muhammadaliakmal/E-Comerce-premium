import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Resolve the internal workspace packages to their TypeScript source, so the app build never
// depends on their `dist/` having been built first (the `exports.import` entry points at
// `dist/`, which is only produced by `pnpm -r build`). TypeScript's `types` already resolves
// to the same source, so the compiler and the bundler agree. The backend still consumes the
// compiled `dist/` at runtime — this alias only affects Vite/Rollup.
const contractsSrc = fileURLToPath(new URL('../packages/contracts/src/index.ts', import.meta.url));
const configSrc = fileURLToPath(new URL('../packages/config/src/index.ts', import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  // The React Router plugin replaces @vitejs/plugin-react — it owns the React transform,
  // SSR entries, and route-level code splitting. Tailwind must run before it.
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    alias: {
      '@cartflow/contracts': contractsSrc,
      '@cartflow/config': configSrc,
    },
  },
  build: {
    // terser over the default esbuild minifier: it compresses the large three/R3F 3D chunk
    // meaningfully tighter, which is what keeps the lazy turntable bundle inside the
    // Article IV ≤165 KB gzip cap. The extra build time is paid once, in CI.
    minify: 'terser',
  },
  server: {
    port: 3000,
    // Allow importing the `_ds` token source, which lives at the repo root (one level
    // above this app). Without this, Vite's dev server blocks the out-of-root @import.
    fs: { allow: ['..'] },
    // Same-origin API in dev: the client calls a relative `/api/*` (see lib/api.ts) and the
    // dev server proxies it to the API on :4000, mirroring the production Vercel rewrite so the
    // cart/auth cookies are first-party locally too.
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
