import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  // The React Router plugin replaces @vitejs/plugin-react — it owns the React transform,
  // SSR entries, and route-level code splitting. Tailwind must run before it.
  plugins: [tailwindcss(), reactRouter()],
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
  },
});
