import assert from 'node:assert/strict';
import { test } from 'node:test';
import { childWay } from './school.ts';
import { Streets } from './streets.ts';
import { Walkways } from './route.ts';
import { WALK, type WalkEdge } from '../types.ts';

// Home at (0,0) and school at (0,200). The straight footpath crosses an avenue along z = 100; a detour of streets goes round it.
const walk: WalkEdge[] = [
  { p: [0, 0, 0, 2000], f: 0 },
  { p: [0, 0, -1500, 0], f: WALK.road },
  { p: [-1500, 0, -1500, 2000], f: WALK.road },
  { p: [-1500, 2000, 0, 2000], f: WALK.road },
];
const home = { x: 0, z: 0 }, school = { x: 0, z: 200 };
const avenue = [{ p: [-3000, 1000, 3000, 1000], c: 1 }];
const streetsWith = (lights: number[]) => {
  const s = new Streets();
  s.add(avenue, 0, 0);
  s.signals(lights);
  return s;
};

test('a child crosses an avenue only at a light, and otherwise goes round by the quiet streets', () => {
  const ways = new Walkways(walk);
  const detour = childWay(ways, walk, streetsWith([]), home, school);
  assert.ok(detour);
  assert.deepEqual(detour.crossings, []);
  assert.ok(Math.abs(detour.route.length - 500) < 5, `${detour.route.length}`);
});

test('with a light at the crossing the straight way is taken, with one crossing that has the light', () => {
  const ways = new Walkways(walk);
  const lit = childWay(ways, walk, streetsWith([0, 100, 0, 0, 1]), home, school);
  assert.ok(lit);
  assert.equal(lit.crossings.length, 1);
  assert.equal(lit.crossings[0].light, true);
  // 200 metres plus the 60 that a crossing costs: it beats the 500 metres of the detour.
  assert.ok(Math.abs(lit.route.length - 200) < 5, `${lit.route.length}`);
});

// The real streets of the city: the cells around a trip, the walk network and the lights, read from the files of the city.
import { existsSync, readFileSync } from 'node:fs';
import { placesOf } from '../../app/ui/places.ts';
import { CELL, cellKey } from '../types.ts';
import type { CellRoad } from './streets.ts';

const file = (name: string) => new URL(`../../public/city/${name}.json`, import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'));

/** The streets of every cell that a trip between two places may use, with a margin of a few hundred metres. */
function streetsAround(points: { x: number; z: number }[]) {
  const xs = points.map(p => p.x), zs = points.map(p => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs) - 400, Math.max(...xs) + 400, Math.min(...zs) - 400, Math.max(...zs) + 400];
  const streets = new Streets();
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
    const name = cellKey(cx * CELL, cz * CELL);
    if (existsSync(file(name))) streets.add((read(name).roads as CellRoad[]), cx * CELL, cz * CELL);
  }
  streets.signals(read('transport').signals);
  return streets;
}

test('on the real streets of three districts no child is sent across an avenue without a light', () => {
  const walk: WalkEdge[] = read('walk');
  const ways = new Walkways(walk);
  const schools = placesOf(read('search'), read('parks'), read('transport')).filter(p => p.kind === 'school');
  const stations = placesOf(read('search'), read('parks'), read('transport')).filter(p => p.kind === 'metro');
  let routes = 0;
  // Three schools spread over the city, each sent to the station nearest to it.
  for (const i of [10, Math.floor(schools.length / 2), schools.length - 10]) {
    const home = schools[i];
    const to = stations.reduce((a, b) => (Math.hypot(b.x - home.x, b.z - home.z) < Math.hypot(a.x - home.x, a.z - home.z) ? b : a));
    const streets = streetsAround([home, to]);
    const way = childWay(ways, walk, streets, home, to);
    if (!way) continue;
    routes++;
    assert.ok(way.crossings.every(c => c.light), `${home.name}: an unlit crossing`);
  }
  assert.ok(routes >= 1);
});
