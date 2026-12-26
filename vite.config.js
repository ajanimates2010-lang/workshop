import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the production build portable (any static host or subfolder).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 600 },
});
