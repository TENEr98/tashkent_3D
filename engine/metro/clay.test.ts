import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Clay, curve } from './clay.ts';

test('a soft line goes through its places, a closed one comes back to the first', () => {
  const p: [number, number][] = [[0, 0], [1, 0.5], [2, -0.5], [3, 0]], open = curve(p, false, 4), round = curve(p, true, 4);
  assert.equal(open.length, 13);
  assert.equal(round.length, 16);
  p.forEach((q, i) => { assert.deepEqual(open[i * 4].map(v => +v.toFixed(9)), q); assert.deepEqual(round[i * 4].map(v => +v.toFixed(9)), q); });
});
test('cloth is highest in its middle and leaves alone what lies outside of its line', () => {
  const size = 64, clay = new Clay(size).swell([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.1, 0.2, { edge: 0.4 }), at = (x: number, y: number) => clay.h[Math.round(((1 - y) / 2) * size) * size + Math.round(((x + 1) / 2) * size)];
  assert.ok(Math.abs(at(0, 0) - 0.3) < 0.002, String(at(0, 0)));
  // Between its corners a soft line swings out a little.
  assert.ok(at(0.6, 0) > 0.1 && at(0.6, 0) < at(0.45, 0) && at(0.45, 0) < at(0, 0));
  assert.equal(at(0.9, 0), -1);
});
