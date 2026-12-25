import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

// Demo sayt. Kutubxonani manba koddan oladi, shuning uchun o'zgarish darhol ko'rinadi.
export default defineConfig({
  root: at('./src/app'),
  base: './',
  resolve: { alias: { 'three-buta': at('./src/lib/index.js') } },
  build: { outDir: at('./dist'), emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
