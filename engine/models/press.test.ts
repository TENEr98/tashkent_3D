import assert from 'node:assert/strict';
import test from 'node:test';
import { fingerprint } from './assets.ts';
import { layout, tighten } from './press.ts';

test('smaller copies of a picture lie one under the other, in whole blocks', () => {
  const { list, rows } = layout(64, 20, true);
  assert.deepEqual(list.map(l => [l.width, l.height, l.across, l.down, l.row]), [[64, 20, 16, 5, 0], [32, 10, 8, 3, 5], [16, 5, 4, 2, 8], [8, 2, 2, 1, 10], [4, 1, 1, 1, 11], [2, 1, 1, 1, 12], [1, 1, 1, 1, 13]]);
  assert.equal(rows, 14);
  assert.equal(layout(64, 20, false).rows, 5);
});

test('rows of narrow copies are moved together and nothing is lost', () => {
  const { list, rows } = layout(32, 32, true), wide = list[0].across, bytes = new Uint8Array(wide * rows * 16);
  // Every block is filled with its own number; what the drawing leaves empty is 255.
  bytes.fill(255);
  let number = 0;
  for (const l of list) for (let y = 0; y < l.down; y++) for (let x = 0; x < l.across; x++) bytes.fill(number++, ((l.row + y) * wide + x) * 16, ((l.row + y) * wide + x + 1) * 16);
  const copies = tighten(bytes, list);
  assert.deepEqual(copies.map(c => c.width), [32, 16, 8, 4, 2, 1]);
  assert.deepEqual(copies.flatMap(c => [...c.data]), Array.from({ length: number * 16 }, (_, i) => i >> 4));
});

test('the same picture is known by its bytes, another one is not', () => {
  const picture = Uint8Array.from({ length: 5000 }, (_, i) => i * 7), other = picture.slice();
  other[4999] ^= 1;
  assert.equal(fingerprint(picture), fingerprint(picture.slice()));
  assert.notEqual(fingerprint(picture), fingerprint(other));
});
