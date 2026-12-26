import { defineConfig } from 'vite';

// Builds src/engine into ONE classic script (IIFE) so exported games run by double-clicking index.html.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'src/export/generated',
    emptyOutDir: true,
    minify: true,
    lib: { entry: 'src/engine/standalone.js', name: 'WorkshopEngine', formats: ['iife'], fileName: () => 'engine.iife.js' },
  },
});
