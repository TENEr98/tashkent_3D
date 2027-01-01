import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOf } from '../people/errands.ts';
import { childWay, pairsOf } from './school.ts';
import { Streets } from './streets.ts';
import { Walkways } from './route.ts';
import { WALK, type WalkEdge } from '../types.ts';
import { read, seeded, streetsOf, walkEdges } from '../../tools/checks/city-files.ts';

// A small grid: home (0,0), school (0,200). The footpath crosses an avenue along z = 100, from x = -300 to 300 metres.
// The quiet street round it goes west to x = -150, and that street crosses the avenue too.
const walk: WalkEdge[] = [
  { p: [0, 0, 0, 2000], f: 0 },
  { p: [0, 0, -1500, 0], f: WALK.road },
  { p: [-1500, 0, -1500, 2000], f: WALK.road },
  { p: [-1500, 2000, 0, 2000], f: WALK.road },
];
const home = { x: 0, z: 0 }, school = { x: 0, z: 200 };
const streetsWith = (lights: number[]) => {
  const s = new Streets();
  s.add([{ p: [-3000, 1000, 3000, 1000], c: 1 }], 0, 0);
  s.signals(lights);
  return s;
};

test('without a light at any crossing there is no safe way, and the way says how many crossings have none', () => {
  const way = childWay(new Walkways(walk), walk, streetsWith([]), home, school);
  assert.ok(way);
  assert.ok(way.unlit >= 1, `${way.unlit}`);
});

test('with a light at the straight crossing it is taken, and its one crossing has the light', () => {
  const way = childWay(new Walkways(walk), walk, streetsWith([0, 100, 0, 0, 1]), home, school);
  assert.ok(way);
  assert.equal(way.crossings.length, 1);
  assert.equal(way.crossings[0].light, true);
  assert.equal(way.unlit, 0);
  assert.ok(Math.abs(way.route.length - 200) < 5, `${way.route.length}`);
});

test('with a light only where the quiet street crosses, that street is taken instead', () => {
  const way = childWay(new Walkways(walk), walk, streetsWith([-150, 100, 0, 0, 1]), home, school);
  assert.ok(way);
  assert.equal(way.unlit, 0);
  assert.equal(way.crossings.length, 1);
  assert.equal(way.crossings[0].light, true);
  assert.ok(Math.abs(way.route.length - 500) < 5, `${way.route.length}`);
});

// The crossings counted by plain geometry, the same rule as the coordinator's check: the way moved a little, crossings of the
// avenue's line less than 40 metres apart along the way are one, and a light is within 40 metres of one of its points.
function counted(points: [number, number][], avenues: number[][], lights: [number, number][]) {
  const P = points.map(([x, z]) => [x + 0.31, z + 0.17]);
  const hits: [number, number, number][] = [];
  let run = 0;
  for (let i = 1; i < P.length; i++) {
    const [[ax, az], [bx, bz]] = [P[i - 1], P[i]];
    const len = Math.hypot(bx - ax, bz - az);
    for (const v of avenues) for (let k = 2; k < v.length; k += 2) {
      const [cx, cz, dx, dz] = [v[k - 2], v[k - 1], v[k], v[k + 1]];
      const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
      if (Math.abs(d) < 1e-9) continue;
      const s = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
      if (s >= 0 && s < 1 && u >= 0 && u < 1) hits.push([run + s * len, ax + (bx - ax) * s, az + (bz - az) * s]);
    }
    run += len;
  }
  hits.sort((p, q) => p[0] - q[0]);
  const groups: [number, number, number][][] = [];
  for (const h of hits) {
    const g = groups.at(-1);
    if (g && h[0] - g.at(-1)![0] < 40) g.push(h);
    else groups.push([h]);
  }
  const unlit = groups.filter(g => !g.some(([, x, z]) => lights.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 40))).length;
  return { crossed: groups.length, unlit };
}

test('on the real streets, forty ways to school agree with the plain count, and most of them cross no avenue without a light', () => {
  const walk = walkEdges();
  const ways = new Walkways(walk);
  const names = read('search') as [string, number, number][];
  const schools = names.filter(([name]) => placeOf(name) === 'school').map(([, x, z]) => ({ x, z }));
  const next = seeded(12345);
  const signals = read('transport').signals as number[];
  const lights: [number, number][] = Array.from({ length: signals.length / 5 }, (_, i) => [signals[i * 5], signals[i * 5 + 1]]);
  let [trips, unlit0] = [0, 0];
  for (let t = 0; t < 40; t++) {
    const s = schools[Math.floor(next() * schools.length)];
    const a = next() * 6.283, far = 400 + next() * 900;
    const from = { x: s.x + Math.cos(a) * far, z: s.z + Math.sin(a) * far };
    const box = [Math.min(from.x, s.x) - 400, Math.max(from.x, s.x) + 400, Math.min(from.z, s.z) - 400, Math.max(from.z, s.z) + 400] as const;
    const { streets, roads } = streetsOf(...box);
    const way = childWay(ways, walk, streets, from, s);
    if (!way) continue;
    trips++;
    const avenues = roads.filter(r => r.c === 1 && !r.y).map(r => r.p);
    const ref = counted(pairsOf(way.route), avenues, lights);
    assert.equal(way.crossings.length, ref.crossed, `crossings of trip ${t}`);
    assert.equal(way.unlit, ref.unlit, `unlit of trip ${t}`);
    if (way.unlit === 0) unlit0++;
  }
  assert.ok(trips >= 30, `${trips} ways`);
  assert.ok(unlit0 >= 0.7 * trips, `${unlit0} of ${trips} without an unlit crossing`);
});
