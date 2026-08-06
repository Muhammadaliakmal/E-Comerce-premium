import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // terser over the default esbuild minifier: it compresses the large three/R3F 3D chunk
    // meaningfully tighter, which is what keeps the lazy turntable bundle inside the
    // Article IV ≤150 KB gzip cap. The extra build time is paid once, in CI.
    minify: 'terser',
  },
  server: {
    port: 3000,
    // Allow importing the `_ds` token source, which lives at the repo root (one level
    // above this app). Without this, Vite's dev server blocks the out-of-root @import.
    fs: { allow: ['..'] },
  },
});
