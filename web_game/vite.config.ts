import { defineConfig } from 'vite';

// Relative base './' guarantees assets & data JSONs load cleanly from any GitHub Pages
// repository subpath (e.g., https://<user>.github.io/<repo>/) as well as root localhost.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
