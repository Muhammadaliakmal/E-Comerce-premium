import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    // Allow importing the `_ds` token source, which lives at the repo root (one level
    // above this app). Without this, Vite's dev server blocks the out-of-root @import.
    fs: { allow: ['../..'] },
  },
});
