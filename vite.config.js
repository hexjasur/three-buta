import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

// The demo site. It takes the library from source, so changes show at once.
export default defineConfig({
  root: at('./src/app'),
  base: './',
  resolve: { alias: { 'three-buta': at('./src/lib/index.js') } },
  build: { outDir: at('./dist'), emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
