import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, transformWithOxc } from 'vite';
import { early } from './vite/early.ts';
import { feeds } from './vite/feeds.ts';
import { pages, sitemap } from './vite/pages.ts';
import { plain } from './vite/plain.ts';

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

/** What the city needs first is asked for by the page itself, before any script has come. */
const headStart: Plugin = {
  name: 'head-start',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const chunks = Object.values(bundle ?? {}).filter(c => c.type === 'chunk'), files = new Set<string>();
      const take = (name?: string) => { const chunk = chunks.find(c => c.fileName === name); if (!chunk || files.has(chunk.fileName)) return; files.add(chunk.fileName); chunk.imports.forEach(take); };
      take(chunks.find(c => c.facadeModuleId?.endsWith('/app/city.tsx'))?.fileName);
      const { regions = [] } = JSON.parse(readFileSync(new URL('./public/city/index.json', import.meta.url), 'utf8')) as { regions?: string[] };
      return html.replace('</title>', `</title>\n    <script>${early('/', [...files].filter(file => !html.includes(file)), regions)}</script>`);
    },
  },
};

/** sw.js: the rules and the worker as one plain script, with the files of this build in front. The development server has none. */
const offline: Plugin = {
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  async generateBundle(_, bundle) {
    const core = ['', 'icon.svg', 'manifest.webmanifest', ...Object.keys(bundle).filter(file => file.startsWith('assets/')).sort()];
    const source = ['sw-rules', 'sw'].map(name => readFileSync(new URL(`./src/app/${name}.ts`, import.meta.url), 'utf8')).join('\n').replace(/^(import .*|export (?=(function|const|interface|type) ))/gm, '');
    const { code } = await transformWithOxc(source, 'sw.ts');
    const version = createHash('sha256').update(core.join() + code).digest('hex').slice(0, 12);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const VERSION = '${version}';\nconst CORE = ${JSON.stringify(core)};\n${code}` });
  },
};

/** Lists that live for one line are taken out of our own code. */
const thrifty: Plugin = {
  name: 'thrifty',
  apply: 'build',
  enforce: 'post',
  transform: (code, id) => (/\/(engine|frontend)\/[^?]*\.tsx?(\?|$)/.test(id) && !id.includes('/node_modules/') ? { code: plain(code), map: null } : null),
};

export default defineConfig({
  // Whole paths: the town in engine/example is served with the same settings.
  root: import.meta.dirname,
  publicDir: join(import.meta.dirname, 'public'),
  plugins: [react(), landmarkPages, siteFeeds, headStart, offline, thrifty],
  worker: { plugins: () => [thrifty] },
  // The engine lies beside this folder. Trial builds and the copies agents work in lie in the project too: without this every one of them would reload the open page.
  server: { fs: { allow: [join(import.meta.dirname, '..')] }, watch: { ignored: ['**/.studio/**', '**/.claude/**', '**/data-cache/**'] } },
  // three.js alone is about 700 kB before gzip.
  build: { outDir: join(import.meta.dirname, 'dist'), emptyOutDir: true, chunkSizeWarningLimit: 1000 },
});
