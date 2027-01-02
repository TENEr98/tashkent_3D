import { join, resolve } from 'node:path';

// The folder of the whole project is the root, or the places of frontend/tashkent/community/ would not be found. The heavy files of frontend/public/ are not copied: they are served from where they lie.
const root = resolve(import.meta.dirname, '../../..');
export default { root, base: '/', publicDir: false as const, logLevel: 'warn' as const, build: { emptyOutDir: true, minify: false, target: 'esnext', chunkSizeWarningLimit: 4000, rollupOptions: { input: join(root, 'tools/studio/page/index.html') } } };
