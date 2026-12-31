import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { pages, sitemap } from './scripts/pages.ts';

const landmarkPages: Plugin = {
  name: 'landmark-pages',
  apply: 'build',
  generateBundle() {
    const all = pages();
    for (const { path, html } of all) this.emitFile({ type: 'asset', fileName: `${path.slice(1)}index.html`, source: html });
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(['/', ...all.map(p => p.path)]) });
  },
};

export default defineConfig({
  plugins: [react(), landmarkPages],
  // three.js alone is about 700 kB before gzip.
  build: { chunkSizeWarningLimit: 1000 },
});
