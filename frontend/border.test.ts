import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

// The site is laid out in layers, see README.md. Each may use only those below it, and parts of one layer do not know each other: then any of them
// can be changed, moved or thrown away without reading the rest. What does not fit goes one layer down, or is put together one layer up.

/** From the top down: `app` starts the page. */
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)import\s*['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]|new URL\(\s*['"](\.[^'"]+)['"]/g;
const SRC = 'frontend/src/';

const files = globSync('frontend/{*,{src,tashkent,vite}/**/*}.{ts,tsx}').filter(file => !/\.test\.ts$/.test(file));
const placeOf = (file: string) => {
  const [layer, slice] = file.slice(SRC.length).split('/');
  return { layer, slice: layer === 'app' || layer === 'shared' ? '' : slice };
};
const all = files.flatMap(file => [...readFileSync(file, 'utf8').matchAll(IMPORT)].map(([, a, b, lazy, address]) => ({ file, to: normalize(join(dirname(file), a ?? b ?? lazy ?? address)), lazy: !!(lazy ?? address) })));
const links = all.filter(({ file, to }) => file.startsWith(SRC) && to.startsWith(SRC));

test('the site takes only from itself and from the engine: it can be built without the tools and without the server', () => {
  for (const { file, to } of all) assert.match(to, /^(frontend|engine)\//, `${file} must not use ${to}`);
});
test('the city does not know the site around it', () => {
  const city = all.filter(({ file }) => file.startsWith('frontend/tashkent/'));
  assert.ok(city.length > 100, `${city.length} links`);
  for (const { file, to } of city) assert.match(to, /^(frontend\/tashkent|engine)\//, `${file} must not use ${to}`);
});
test('every file of the site has its layer', () => {
  const own = files.filter(file => file.startsWith(SRC));
  assert.ok(own.length > 80 && links.length > 120, `${own.length} files, ${links.length} links`);
  for (const file of own) assert.ok(LAYERS.includes(placeOf(file).layer), `${file}: which layer is it?`);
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
    if (lazy || b.layer === 'shared' || (a.layer === b.layer && a.slice === b.slice)) continue;
    assert.equal(to, `${SRC}${b.layer}/${b.slice}/index.ts`, `${file} goes past the door of ${b.layer}/${b.slice}`);
  }
});
