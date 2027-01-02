import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ROOT } from '../studio.mjs';

test('visitors do not download the studio: neither the site nor the city asks for it', () => {
  const files = globSync(['frontend/src/**/*.{ts,tsx}', 'frontend/tashkent/**/*.ts'], { cwd: ROOT }).filter(file => !/\.test\./.test(file));
  assert.ok(files.length > 40, `${files.length}`);
  for (const file of files) assert.doesNotMatch(readFileSync(join(ROOT, file), 'utf8'), /['"][^'"\n]*(studio\/|\/stage\.ts)/, file);
});
