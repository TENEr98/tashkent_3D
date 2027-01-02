import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CYCLE, lightAt } from '../../engine/traffic/lights.ts';
import { crossingsOf, greens, type Leg } from './lights.ts';
import type { Pt } from './geo.ts';

/** Four roads that meet at x, z, turned by `turn` degrees; the first two are the main road. */
const cross = (x: number, z: number, turn = 0, h = 0): Leg[] => [0, 180, 90, 270].map((a, i) => {
  const [dx, dz] = [Math.cos(((a + turn) * Math.PI) / 180), Math.sin(((a + turn) * Math.PI) / 180)];
  return { p: [x - dx * 12, z - dz * 12] as Pt, dx, dz, middle: [x + i, z] as Pt, h, rank: i < 2 ? 5 : 4, half: 7, oneway: false };
});

test('a crossing where the map knows one light has one on every road to it, and never green for two that cross', () => {
  for (const turn of [0, 20, 44, 70]) {
    const legs = [...cross(500, 300, turn), ...cross(800, 300, turn)], all = crossingsOf(legs);
    assert.deepEqual(all.map(c => c.length), [4, 4]);
    const { green, used } = greens(all, [[507, 311]]);
    assert.equal(used.size, 1);
    assert.deepEqual(legs.map(l => green.has(l)), [true, true, true, true, false, false, false, false]);
    const [a, b, c, d] = legs.map(l => green.get(l)!);
    assert.ok(a === b && c === d);
    for (let t = 0; t < CYCLE; t += 0.25) assert.ok(lightAt(t, a).shows === 0 || lightAt(t, c).shows === 0, `turned by ${turn}: both may drive at ${t} s`);
  }
});

test('two crossings close to each other switch together', () => {
  const [near, far] = [cross(40, 20, 15), cross(140, 0)], legs = [...cross(0, 0), ...near, ...far], { green } = greens(crossingsOf(legs), [[5, 5], [45, 25], [145, 5]]);
  assert.equal(new Set([...legs.slice(0, 2), ...near.slice(0, 2)].map(l => green.get(l))).size, 1);
  assert.equal(new Set([...legs.slice(2, 4), ...near.slice(2, 4)].map(l => green.get(l))).size, 1);
  assert.notEqual(green.get(far[0]), green.get(legs[0]), 'the next one has its own moment');
});

test('a slip road that begins right before the crossing has no light beside that of its road', () => {
  const legs = cross(0, 0), turn = (35 * Math.PI) / 180, slip: Leg = { ...legs[0], p: [-9, 6], dx: Math.cos(turn), dz: Math.sin(turn), half: 3.5, rank: 4.5 };
  const { green } = greens(crossingsOf([...legs, slip]), [[5, 5]]);
  assert.ok(green.size === 4 && !green.has(slip));
});

test('a road on a bridge has nothing to do with the crossing below it', () => {
  const all = crossingsOf([...cross(0, 0), ...cross(3, 3, 0, 6)]);
  assert.equal(all.length, 2);
});

test('who drives fifty along the main road finds light after light green', () => {
  const places = Array.from({ length: 12 }, (_, i) => 100 + i * 340), legs = places.map(x => cross(x, 0)), { green } = greens(crossingsOf(legs.flat()), places.map(x => [x, 5]));
  const start = green.get(legs[0][0])! + 8;
  places.forEach((x, i) => assert.equal(lightAt(start + (x - places[0]) / (50 / 3.6), green.get(legs[i][0])!).shows, 2, `red at ${x} m`));
});
