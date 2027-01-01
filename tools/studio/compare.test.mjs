import assert from 'node:assert/strict';
import test from 'node:test';
import { changes } from './page/compare.ts';

test('the map shows what has moved and not the noise', () => {
  const [width, height] = [36, 20];
  const was = new Uint8ClampedArray(width * height * 4).fill(100);
  const now = was.slice();
  // Everything is a little off, one point is far off, and something of three by three points is new.
  for (let i = 0; i < now.length; i += 4) now[i] += (i / 4) % 5;
  now[(2 * width + 3) * 4] = 255;
  for (const y of [9, 10, 11]) for (const x of [33, 34, 35]) now[(y * width + x) * 4 + 1] = 200;
  assert.equal(changes(was, was, width).length, 5 * 3, 'also the squares that are cut by the edge');
  assert.deepEqual([...changes(was, now, width)].flatMap((is, i) => (is ? [i] : [])), [1 * 5 + 4]);
});
