import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ride, type Spot, Surface } from './ride.ts';

const flat = new Surface(), hole: Spot = { x: 30, z: 0.74, reach: 0.32, deep: 0.07, loose: false };
/** Drives east along z = 0 and writes down how the body moves. */
function drive(surface: Surface, speed: number, rough = 0, dt = 1 / 60, metres = 60) {
  const ride = new Ride(), hits: Spot[] = [], path: { x: number; up: number; nod: number; roll: number }[] = [];
  for (let x = 0; x < metres; x += speed * dt) {
    const hit = ride.step(dt, surface, x, 0, 0, speed, rough);
    if (hit) hits.push(hit);
    path.push({ x, up: ride.up, nod: ride.nod, roll: ride.roll });
  }
  const most = (k: 'up' | 'nod' | 'roll') => Math.max(...path.map(p => Math.abs(p[k])));
  return { hits, path, most };
}

test('a wheel that drops into a hole rocks the car to that side, and it comes to rest soon', () => {
  const road = new Surface();
  road.set('a', [hole]);
  const { hits, path, most } = drive(road, 12);
  assert.equal(hits.length, 2, 'the front wheel and the back one');
  const leans = path.find(p => Math.abs(p.roll) > 0.004)!;
  assert.ok(leans.x > 28 && leans.roll > 0, 'to the right, where the hole is');
  assert.ok(most('roll') > 0.01 && most('roll') < 0.05 && most('up') < 0.03, `${most('roll')} rad, ${most('up')} m`);
  assert.ok(Math.abs(path.at(-1)!.roll) < 0.001);
  road.set('a');
  assert.equal(drive(road, 12).hits.length, 0, 'the square is left behind');
});

test('slowly through it is soft, and one who keeps it between the wheels does not feel it', () => {
  const road = new Surface();
  road.set('a', [hole]);
  assert.ok(drive(road, 1.5).most('roll') < drive(road, 12).most('roll') / 3);
  road.set('a', [{ ...hole, z: 0 }]);
  assert.equal(drive(road, 12).hits.length, 0);
});

test('waves rock it gently on an avenue and more on a worn street, as much with few frames as with many', () => {
  const [good, worn] = [1, 3].map(rough => drive(flat, 13, rough, 1 / 60, 400));
  assert.ok(good.most('up') > 0.003 && good.most('up') < 0.03, `${good.most('up')} m`);
  assert.ok(worn.most('nod') > good.most('nod') * 2 && worn.most('nod') < 0.05 && worn.most('up') < 0.08, `${worn.most('nod')} rad, ${worn.most('up')} m`);
  const few = drive(flat, 13, 3, 1 / 12, 400);
  assert.ok(few.most('up') < worn.most('up') * 1.6, `${few.most('up')} against ${worn.most('up')}`);
});
