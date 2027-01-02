import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

const files = globSync('engine/**/*.ts').filter(f => !f.endsWith('.test.ts'));

test('the engine takes nothing from the city or from the site', () => {
  assert.ok(files.length > 50);
  for (const file of files) for (const [, from] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    if (from.startsWith('.')) assert.ok(normalize(join(dirname(file), from)).startsWith('engine/'), `${file}: ${from}`);
    else assert.match(from, /^three(\/|$)/, `${file}: ${from}`);
  }
});

test('the engine does not know which city it shows', () => {
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.doesNotMatch(code, /tashkent|toshkent|ташкент/i, `${file}: this belongs to frontend/tashkent/, the engine is told of it through City`);
  }
});
