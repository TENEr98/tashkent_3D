import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decorated, elka, FENCE, NewYear, saluting, SPARKS, strings } from './newyear.ts';
import { type Cell, cellOrigin } from '../types.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../tashkent/index.ts';

open(tashkent);

test('decorations from 20 December to 14 January, fireworks in the first quarter of an hour of the year', () => {
  for (const d of ['2026-12-20', '2026-12-31', '2027-01-01', '2027-01-14']) assert.ok(decorated(d), d);
  for (const d of ['2026-12-19', '2027-01-15', '2027-03-21', '2027-09-01']) assert.ok(!decorated(d), d);
  assert.ok(saluting('2027-01-01', 0) && saluting('2027-01-01', 0.24));
  assert.ok(!saluting('2027-01-01', 0.25) && !saluting('2026-12-31', 0.05) && !saluting('2027-01-01', 23.99));
});

test('an ordinary day has nothing in the scene', () => {
  const n = new NewYear();
  n.setMoment('2027-06-01', 12, 0);
  assert.equal(n.group.children.length, 0);
  assert.ok(!n.group.visible);
});

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../public/city/${name}.json`, import.meta.url), 'utf8'));
const cell = (key: string): Cell => read(key);
// The big buildings and the main streets are only in the overview.
const overview: Record<string, Cell> = read('overview');

/** Metres from a point to a line, both in the decimetres of a cell. */
function off(x: number, z: number, p: number[]) {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) {
    const [dx, dz] = [p[i] - p[i - 2], p[i + 1] - p[i - 1]];
    const t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - p[i - 2] - dx * t, z - p[i - 1] - dz * t));
  }
  return best / 10;
}

test('the tree stands clear of roads, paths, buildings and trees of the map', () => {
  const { tree } = tashkent.newYear!;
  for (const key of ['-1_-1', '-1_0']) {
    const [ox, oz] = cellOrigin(key);
    const [x, z] = [(tree.x - ox) * 10, (tree.z - oz) * 10];
    const { trees } = cell(key);
    const roads = [...cell(key).roads, ...overview[key].roads];
    const buildings = [...cell(key).buildings, ...overview[key].buildings];
    // Footpaths cross the square itself; only the trunk must not stand on one.
    for (const r of roads) assert.ok(off(x, z, r.p) - r.w / 20 > (r.c === 3 ? 0 : FENCE), `road in ${key}`);
    // No wall within the fence; the tree is far too small to be inside a building without its walls coming that close.
    for (const b of buildings) assert.ok(off(x, z, [...b.p, b.p[0], b.p[1]]) > FENCE + 5, b.n);
    for (let i = 0; i < trees.length; i += 2) assert.ok(Math.hypot(trees[i] - x, trees[i + 1] - z) / 10 > FENCE);
  }
});

test('the tree is 25 to 32 metres and the fireworks stay within their point budget', () => {
  const { star } = elka();
  star.computeBoundingBox();
  assert.ok(star.boundingBox!.max.y > 25 && star.boundingBox!.max.y < 32);
  assert.ok(SPARKS <= 25_000);
});

test('strings hang along the avenues around the square', () => {
  const at = strings(['-1_-1', '-1_0', '0_-1', '0_0'].map(k => [k, cell(k)]), overview);
  assert.ok(at.length / 3 > 1000 && at.length / 3 < 30_000, `${at.length / 3}`);
  for (let i = 0; i < at.length; i += 3) assert.ok(Math.hypot(at[i], at[i + 2]) < 850 && at[i + 1] > 5);
});
