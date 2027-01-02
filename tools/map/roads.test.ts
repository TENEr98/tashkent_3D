import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARROW } from '../../engine/traffic/lanes.ts';
import { approaches, type Carriageway, clip, laneArrows, narrowed, Roads } from './roads.ts';
import type { Pt } from './geo.ts';

const road = (line: Pt[], more: Partial<Carriageway> = {}): Carriageway => ({ line, y: line.map(() => 0), half: 7, oneway: false, rank: 5, main: true, ...more });

test('lines stop at a crossing of main roads, but not at a side street', () => {
  const main = road([[-100, 0], [100, 0]]);
  const open = (other: Carriageway) => clip(main, new Roads([main, other]));
  const crossed = open(road([[0, -100], [0, 100]]));
  assert.equal(crossed.crossings.length, 1);
  assert.ok(crossed.cut.some(([line, from, to]) => line === 2 && from > 88 && from < 94 && to > 106 && to < 112));
  const side = open(road([[0, 0], [0, 100]], { main: false, rank: 1, half: 3 }));
  assert.equal(side.crossings.length, 0);
  assert.ok(side.cut.length && side.cut.every(([line]) => line === 1), 'only the edge line on its side opens');
});

test('where a slip road parts there is a gore, and its edge line begins outside the road', () => {
  const main = road([[0, 0], [300, 0]], { oneway: true });
  const slip = road([[0, 0], [60, 4], [300, 60]], { oneway: true, half: 3.5, rank: 4.5 });
  const { gores, cut } = clip(slip, new Roads([main, slip]));
  assert.equal(gores.length, 1);
  assert.ok(gores[0].width <= 3.2 && gores[0].p.every(([, z]) => z > 6 && z < 15));
  assert.ok(cut.some(([line, from]) => line === 0 && from === 0));
});

test('arrows follow the map, or else where the crossing leads', () => {
  const main = road([[-100, 0], [100, 0]], { oneway: true, half: 5.1, name: 'A' });
  const roads = new Roads([main, road([[0, 0], [0, 100]], { name: 'B' })]);
  const [a] = approaches(main, roads, clip(main, roads));
  assert.deepEqual([a.left, a.ahead, a.right, a.names.right], [false, true, true, 'B']);
  assert.deepEqual(laneArrows(main, a), [ARROW.ahead, ARROW.ahead, ARROW.aheadRight]);
  assert.deepEqual(laneArrows(main, a, 'left|through|through;right'), [ARROW.left, ARROW.ahead, ARROW.aheadRight]);
});

test('two directions that would overlap are made to fit side by side', () => {
  const [east, west] = [road([[0, 5], [300, 5]], { oneway: true }), road([[300, -5], [0, -5]], { oneway: true })];
  const widths = narrowed([east, west]);
  assert.ok(Math.abs(widths.get(east)! - 10) < 0.01 && Math.abs(widths.get(west)! - 10) < 0.01);
  assert.equal(narrowed([east, road([[300, -30], [0, -30]], { oneway: true })]).size, 0);
});
