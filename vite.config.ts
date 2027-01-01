import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { feeds } from './scripts/feeds.ts';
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

const siteFeeds: Plugin = {
  name: 'site-feeds',
  apply: 'build',
  generateBundle() {
    const read = (file: string) => JSON.parse(readFileSync(new URL(`./public/city/${file}.json`, import.meta.url), 'utf8'));
    for (const { path, xml } of feeds(read('sites'), read('sites-meta').checked)) this.emitFile({ type: 'asset', fileName: path, source: xml });
  },
};

export default defineConfig({
  plugins: [react(), landmarkPages, siteFeeds],
  // Trial builds and the copies agents work in lie inside this folder: without this every one of them would reload the open page.
  server: { watch: { ignored: ['**/.studio/**', '**/.claude/**', '**/data-cache/**'] } },
  // three.js alone is about 700 kB before gzip.
  build: { chunkSizeWarningLimit: 1000 },
});
