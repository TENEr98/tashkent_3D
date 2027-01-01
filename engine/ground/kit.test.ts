import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finish, waysAround } from './kit.ts';
import type { Cell, Road } from '../types.ts';

test('the roads and pavements of the squares around are given in the measure of the middle one, its own are left out', () => {
  const road = (x: number): Road => ({ p: [x, 0, x, 50], w: 40, c: 0 });
  const cells: Record<string, Partial<Cell>> = { '-1_2': { roads: [road(1)], pavements: [] }, '0_1': { roads: [road(9990)], pavements: [[5, 5, 5, 95]] }, '4_4': { roads: [road(7)], pavements: [] } };
  const ways = waysAround('-1_2', new Map([['-1_2', [road(2)]], ['-2_3', [road(3)]]]), key => cells[key] as Cell | undefined);
  assert.deepEqual(ways.map(w => [w.p, w.c]), [[[-9997, 10000, -9997, 10050], 0], [[2, 0, 2, 50], 0], [[19990, -10000, 19990, -9950], 0], [[10005, -9995, 10005, -9905], 3]]);
});

test('a job by steps gives the same when run at once', () => {
  assert.equal(finish((function* () { yield; yield; return 7; })()), 7);
});
