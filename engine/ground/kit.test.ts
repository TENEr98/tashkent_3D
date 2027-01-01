import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finish, whole } from './kit.ts';
import { BARE, type Cell, Kind, type Road } from '../types.ts';

test('a square is made whole: what is big from the outline, what comes near from the squares around', () => {
  const road = (x: number): Road => ({ p: [x, 0, x, 50], w: 40, c: 0 });
  const square = (more: Partial<Cell>): Cell => ({ ...BARE, ...more });
  const house = { p: [9990, 0, 9999, 0, 9999, 9], h: 90, k: Kind.block };
  const outline = new Map([['-1_2', square({ roads: [road(2)], waterways: [{ p: [0, 0, 9, 9], w: 20 }] })], ['-2_2', square({ roads: [road(9990), road(3)], buildings: [house] })]]);
  const details: Record<string, Cell> = { '0_1': square({ roads: [road(20), road(5000)], pavements: [[5, 9905, 5, 9995]] }), '4_4': square({ roads: [road(7)] }) };
  const all = finish(whole('-1_2', square({ roads: [road(1)], pavements: [[1, 1, 2, 2]] }), outline, key => details[key]));
  // Of the neighbours only what comes near: not a road a kilometre away.
  assert.deepEqual(all.roads.map(r => [r.p[0], r.c]), [[1, 0], [-10, 0], [2, 0], [10005, 3]]);
  assert.deepEqual([all.buildings[0].p[0], all.buildings[0].l, all.waterways.length, all.pavements.length], [-10, 1, 1, 1]);
});

test('a job by steps gives the same when run at once', () => {
  assert.equal(finish((function* () { yield; yield; return 7; })()), 7);
});
