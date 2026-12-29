import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

// The npm package. three is not bundled: the user's project provides it.
export default defineConfig({
  build: {
    outDir: at('./build'),
    emptyOutDir: true,
    sourcemap: true,
    lib: { entry: at('./src/lib/index.js'), formats: ['es'], fileName: () => 'three-buta.js' },
    rollupOptions: { external: ['three'] },
  },
  plugins: [{
    name: 'copy-types',
    closeBundle: () => copyFileSync(at('./src/lib/index.d.ts'), at('./build/three-buta.d.ts')),
  }],
});
