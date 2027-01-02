import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tashkent } from '../../frontend/tashkent/index.ts';
import { open } from '../city.ts';
import { airborne, drifts, falling, leafAt, piles, type Tree } from './leaves.ts';
import { fallen } from './treeLooks.ts';
import { KINDS } from './planting.ts';

open(tashkent);
const plane: Tree = { x: 0, z: 0, kind: KINDS.indexOf('plane'), radius: 5, height: 14 };
const still = { x: 0, y: 0 }, east = { x: 0.06, y: 0 };

test('in autumn leaves fly under the trees and not away from them, unless they are wet, and the wind takes them', () => {
  assert.ok(falling('2026-11-05')[plane.kind] > 0.5 && falling('2026-07-05')[plane.kind] === 0);
  const leaves = airborne([plane], '2026-11-05', 0, 0, 0);
  assert.ok(leaves.length > 5);
  assert.ok(leaves.every(l => { const [x, y, z] = leafAt(l, 3, still); return Math.hypot(x, z) < plane.radius + 1 && y >= 0 && y < plane.height; }));
  assert.deepEqual([airborne([], '2026-11-05', 0, 0, 0), airborne([plane], '2026-11-05', 0.8, 0, 0), airborne([plane], '2026-07-05', 0, 0, 0)], [[], [], []]);
  const mean = (breeze: typeof still) => leaves.reduce((sum, l) => sum + leafAt(l, 3, breeze)[0], 0) / leaves.length;
  assert.ok(mean(east) > mean(still) + 3);
});

test('drifts lie along a kerb by the trees, in its lee', () => {
  // A kerb that runs north and south past the tree, and one far from any.
  const lines = [[30, -100, 30, 100], [2000, -100, 2000, 100]];
  const found = drifts(lines, 0, 0, [plane], '2026-11-05', east);
  assert.ok(found.length && found.every(d => Math.abs(d.x - 3.45) < 0.01), 'east of the kerb when the wind blows east');
  assert.ok(drifts(lines, 0, 0, [plane], '2026-11-05', { x: -0.06, y: 0 }).every(d => Math.abs(d.x - 2.55) < 0.01), 'west of it when it blows west');
});

test('by the twentieth of December less than a quarter is left, and what is raked stands in a heap or two', () => {
  const lying = (date: string) => fallen(date).reduce((a, b) => a + b, 0);
  assert.ok(lying('2026-12-20') < lying('2026-11-05') / 4, `${lying('2026-12-20')} of ${lying('2026-11-05')}`);
  const lines = [[0, -1000, 0, 1000]];
  const trees = Array.from({ length: 20 }, (_, i) => ({ ...plane, z: -100 + i * 10 }));
  assert.equal(piles(lines, 0, 0, trees, '2026-10-01').length, 0);
  const heaps = piles(lines, 0, 0, trees, '2026-12-05');
  assert.ok(heaps.length >= 1 && heaps.length <= 4, `${heaps.length}`);
});
