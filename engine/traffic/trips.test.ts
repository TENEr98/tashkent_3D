import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePath, Network } from './net.ts';
import { type Agent, Crowd } from './traffic.ts';
import { type Place, Places, placesOf } from './trips.ts';
import type { Building, Cell } from '../types.ts';

const seeded = () => {
  let n = 7;
  return () => ((n = (n * 48271) % 2147483647) / 2147483647);
};
const road = (p: number[], oneway = false, width = 7) => makePath(p.map(v => v * 10), [0, 0], width, oneway);

test('what a building is for is told by its name, then by its kind', () => {
  const house = (b: Partial<Building>) => ({ p: [0, 0, 100, 0, 100, 100, 0, 100], h: 64, k: 0, ...b }) as Building;
  const cell = { buildings: [house({}), house({ k: 2 }), house({ k: 2, n: 'Чиланзарский базар' }), house({ n: 'Школа №110' }), house({ k: 2, u: 1 })] } as Cell;
  const places = placesOf(cell, [1000, 2000]);
  assert.deepEqual(places.map(p => p.kind), ['home', 'work', 'market', 'school', 'school']);
  assert.deepEqual([places[0].x, places[0].z, places[0].size], [1005, 2005, 200]);
});

/** Offices in the middle of a city, homes around it. */
function town() {
  const list: Place[] = [];
  for (let i = 0; i < 200; i++) {
    const a = i * 2.4;
    list.push({ x: Math.cos(a) * (3000 + i * 20), z: Math.sin(a) * (3000 + i * 20), kind: 'home', size: 100 });
    if (i % 4 === 0) list.push({ x: Math.cos(a) * i * 5, z: Math.sin(a) * i * 5, kind: 'work', size: 100 });
  }
  const places = new Places();
  places.set('town', list);
  return places;
}

test('in the morning the traffic flows to the middle, in the evening back', () => {
  const inward = (hour: number) => {
    const [places, random] = [town(), seeded()];
    let count = 0;
    for (let i = 0; i < 300; i++) {
      const at = { x: Math.cos(i) * 2500, z: Math.sin(i) * 2500 };
      const trip = places.trip(at, hour, random)!;
      if (Math.hypot(trip.x, trip.z) < 2500) count++;
    }
    return count / 300;
  };
  assert.ok(inward(8) > 0.65, `${inward(8)} at 8:00`);
  assert.ok(inward(18.5) < 0.35, `${inward(18.5)} at 18:30`);
});

test('a route is the shortest one, avoids what it is told to and ends at the place', () => {
  const net = new Network();
  net.add(road([0, 0, 100, 0, 200, 0]));
  net.add(road([100, 0, 100, 50, 200, 50, 200, 0]));
  net.add(road([200, 0, 400, 0]));
  net.add(road([400, 0, 400, 300, 0, 300, 0, 0]));
  net.survey(0, 0, 2000);
  const [first, second, last] = net.paths;
  const goal = { x: 300, z: 0, path: last, s: 100, dir: 1 as const };
  const found = net.route(first, 1, 1, goal)!;
  assert.equal(found.length, 200);
  assert.deepEqual(found.ways.map(w => w.path), [first, last]);
  const round = net.route(first, 1, 1, goal, undefined, id => id === net.id(found.ways[0]))!;
  assert.deepEqual(round.ways.map(w => w.path), [second, last]);
});

test('a car goes where it is sent, parks clear of the road and sets off again', () => {
  const net = new Network();
  net.add(road([0, 0, 300, 0, 300, 300, 0, 300, 0, 0]));
  net.add(road([300, 150, 0, 150], false, 3.6));
  const cars = new Crowd(net, 'car', 1, seeded());
  const [home, work] = [{ x: 150, z: 160 }, { x: 150, z: 10 }];
  let next = home;
  cars.aim = (_, __, starts) => ({ ...(next = starts && next === home ? work : home), why: 'домой' });
  const stops: Agent[] = [];
  let before = 0;
  for (let t = 0; t < 400; t += 1 / 30) {
    cars.update(1 / 30, 150, 150, 500);
    const [a] = cars.agents;
    if (a.parked > 0 && before <= 0) stops.push({ ...a });
    before = a.parked;
  }
  assert.ok(stops.length > 1, `${stops.length} stops`);
  // The street is 3.6 m wide: a car that passes keeps within 2.5 m of its middle.
  assert.ok(Math.abs(stops[0].x - 150) < 30 && Math.abs(stops[0].z - 150) > 3.3, `${stops[0].x}, ${stops[0].z}`);
  assert.ok(stops[1].z < 20, `${stops[1].z}`);
});
