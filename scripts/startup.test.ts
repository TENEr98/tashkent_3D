import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

/** What has to come before the city can be seen, kilobytes on the wire: measured on 31 December 2026 plus a tenth. */
const LIMIT = 2850;

test('the first view does not grow heavier unnoticed', () => {
  const root = new URL('../public/', import.meta.url);
  const packed = ['index', 'overview'].map(f => gzipSync(readFileSync(new URL(`city/${f}.json`, root))).length);
  const pictures = readdirSync(new URL('textures/', root)).map(f => readFileSync(new URL(`textures/${f}`, root)).length);
  const total = Math.round([...packed, ...pictures].reduce((a, b) => a + b, 0) / 1024);
  assert.ok(total < LIMIT, `${total} KB, the limit is ${LIMIT}`);
});
