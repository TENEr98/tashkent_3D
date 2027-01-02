import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, cellOrigin } from '../types.ts';
import { CellWindow } from './cellWindow.ts';

test('streaming keeps the same request order and readiness across cell edges and changes of reach', () => {
  const cells = ['0_0', '-1_0', '0_-1', '-1_-1', '3_0', '-3_-1', '4_0', '7_8', '1_1'];
  const window = new CellWindow(cells);
  assert.equal(window.distance('9_9', { x: 9500, z: 9500 }), 0);
  assert.ok(!window.around({ x: 9500, z: 9500 }, 3200).includes('9_9'));
  const loaded = new Map([['-1_0', true], ['0_0', null]]);
  for (const [x, z, radius] of [[0, 0, 3200], [999, 10, 3200], [999, 10, 4800], [-1, -1, 800], [-1000, -400, 1600], [7200, 8200, 3200]]) {
    const distance = (key: string) => {
      const [a, b] = cellOrigin(key);
      return Math.hypot(a + CELL / 2 - x, b + CELL / 2 - z);
    };
    const near = window.around({ x, z }, Math.max(radius, 1100));
    for (const key of cells) assert.ok(Math.abs(window.distance(key, { x, z }) - distance(key)) < 1e-9);
    const requests = (keys: string[]) => keys.filter(k => !loaded.has(k) && distance(k) < radius).sort((a, b) => distance(a) - distance(b));
    const waiting = (keys: string[]) => keys.filter(k => !loaded.get(k) && distance(k) < 1100);
    assert.deepEqual(requests(near), requests(cells));
    assert.deepEqual(waiting(near), waiting(cells));
  }
});
