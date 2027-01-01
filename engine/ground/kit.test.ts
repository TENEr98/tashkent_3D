import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finish, waysAround } from './kit.ts';
import type { Cell, Road } from '../types.ts';

test('the roads and pavements that come near from the squares around are given in the measure of the middle one, its own are left out', () => {
  const road = (x: number): Road => ({ p: [x, 0, x, 50], w: 40, c: 0 });
  const cells: Record<string, Partial<Cell>> = { '-1_2': { roads: [road(1)], pavements: [] }, '0_1': { roads: [road(20), road(5000)], pavements: [[5, 9905, 5, 9995]] }, '4_4': { roads: [road(7)], pavements: [] } };
  const ways = finish(waysAround('-1_2', new Map([['-1_2', [road(2)]], ['-2_2', [road(9990), road(3)]]]), key => cells[key] as Cell | undefined));
  assert.deepEqual(ways.map(w => [w.p, w.c]), [[[-10, 0, -10, 50], 0], [[2, 0, 2, 50], 0], [[10005, -95, 10005, -5], 3]]);
});

test('a job by steps gives the same when run at once', () => {
  assert.equal(finish((function* () { yield; yield; return 7; })()), 7);
});
