import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

// The site is laid out in layers, see README.md. Each may use only those below it, and parts of one layer do not know each other: then any of them
// can be changed, moved or thrown away without reading the rest. What does not fit goes one layer down, or is put together one layer up.

/** From the top down. The files that lie in `app` itself are the top: they start the page. */
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)import\s*['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]|new URL\(\s*['"](\.[^'"]+)['"]/g;

const files = readdirSync('app', { recursive: true, encoding: 'utf8' }).map(file => `app/${file}`).filter(file => /\.tsx?$/.test(file) && !/\.test\.ts$/.test(file));
const placeOf = (file: string) => {
  const [, layer, slice] = file.split('/');
  return LAYERS.includes(layer) ? { layer, slice: layer === 'shared' ? '' : slice } : { layer: 'app', slice: '' };
};
const links = files.flatMap(file => [...readFileSync(file, 'utf8').matchAll(IMPORT)].map(([, a, b, lazy, address]) => ({ file, to: normalize(join(dirname(file), a ?? b ?? lazy ?? address)), lazy: !!(lazy ?? address) }))).filter(({ to }) => to.startsWith('app/'));

test('every file of the site has its layer', () => {
  assert.ok(files.length > 80 && links.length > 120, `${files.length} files, ${links.length} links`);
  for (const file of files) if (file.split('/').length > 2) assert.ok(LAYERS.slice(1).includes(file.split('/')[1]), `${file}: which layer is it?`);
});
test('a layer uses only what is below it, and parts of one layer do not know each other', () => {
  for (const { file, to } of links) {
    const [a, b] = [placeOf(file), placeOf(to)], down = LAYERS.indexOf(b.layer) - LAYERS.indexOf(a.layer);
    assert.ok(down > 0 || (down === 0 && a.slice === b.slice), `${file} must not use ${to}`);
  }
});
test('one enters a part by its door, index.ts', () => {
  for (const { file, to, lazy } of links) {
    const [a, b] = [placeOf(file), placeOf(to)];
    // What comes later, by import(), is asked for by itself: through the door the whole part would come at once.
    if (lazy || b.layer === 'shared' || b.layer === 'app' || (a.layer === b.layer && a.slice === b.slice)) continue;
    assert.equal(to, `app/${b.layer}/${b.slice}/index.ts`, `${file} goes past the door of ${b.layer}/${b.slice}`);
  }
});
