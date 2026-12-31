import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // three.js alone is about 700 kB before gzip.
  build: { chunkSizeWarningLimit: 1000 },
});
