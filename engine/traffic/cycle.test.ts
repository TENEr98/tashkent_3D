import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bikeWay, BIKE_KMH } from './cycle.ts';
import { Walkways } from './route.ts';
import { avenueShare } from './cycle.ts';
import { Streets } from './streets.ts';
import { WALK, type WalkEdge } from '../types.ts';

// A one-way street from A (0,0) to B (100,0), and a loop back through C (50,50). Coming back to A on the one-way is not allowed.
const walk: WalkEdge[] = [
  { p: [0, 0, 1000, 0], f: WALK.road },
  { p: [1000, 0, 500, 500], f: WALK.road },
  { p: [500, 500, 0, 0], f: WALK.road },
];

test('a bicycle does not ride a one-way street the wrong way, and goes round by the loop', () => {
  const streets = new Streets();
  streets.add([{ p: [0, 0, 1000, 0], c: 0, o: 1 }], 0, 0);
  streets.signals([]);
  const bike = bikeWay(new Walkways(walk), walk, streets, { x: 100, z: 0 }, { x: 0, z: 0 });
  assert.ok(bike);
  assert.ok(!bike.route.edges.includes(0));
  assert.ok(Math.abs(bike.route.length - 141.4) < 2, `${bike.route.length}`);
  assert.equal(BIKE_KMH, 15);
  assert.ok(bike.minutes > 0);
});

test('with the wrong way forbidden and nothing else, the way along the street is taken and has no avenue', () => {
  const streets = new Streets();
  streets.signals([]);
  const bike = bikeWay(new Walkways(walk), walk, streets, { x: 0, z: 0 }, { x: 100, z: 0 });
  assert.ok(bike);
  assert.ok(bike.route.edges.includes(0));
  assert.equal(avenueShare(bike.route, walk, streets), 0);
});

test('a real trip of five kilometres is counted in well under two seconds, and keeps the avenues to no more than the shortest way', () => {
  const file = (name: string) => new URL(`../../public/city/${name}.json`, import.meta.url);
  const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'));
  const walk: WalkEdge[] = read('walk');
  const ways = new Walkways(walk);
  const streets = new Streets();
  // The cells of the city's middle, where the five-kilometre trip lies.
  for (let cx = -6; cx <= 1; cx++) for (let cz = -2; cz <= 6; cz++) {
    const key = `${cx}_${cz}`;
    if (existsSync(file(key))) streets.add(read(key).roads, cx * 1000, cz * 1000);
  }
  streets.signals(read('transport').signals);
  const from = { x: -4300, z: 2100 }, to = { x: 400, z: 2600 };
  const started = performance.now();
  const bike = bikeWay(ways, walk, streets, from, to);
  const took = performance.now() - started;
  assert.ok(bike, 'a way exists');
  assert.ok(took < 2000, `${Math.round(took)} ms`);
  assert.ok(bike.route.length > 3000, `${bike.route.length} m`);
  const shortest = ways.find(from, to, 'feet');
  assert.ok(shortest);
  assert.ok(bike.avenue <= avenueShare(shortest, walk, streets) + 1e-9);
});
