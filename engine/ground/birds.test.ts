import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Birds, type Threat } from './birds.ts';

const seeded = () => { let n = 11; return () => ((n = (n * 48271) % 2147483647) / 2147483647); };
const STEP = 1 / 30;
/** A road that runs east; they may sit beside it, and a step inside its edge. */
const beside = (_x: number, z: number) => Math.abs(z) > 6;

test('they sit where they may, peck and walk, and stay on the ground while nobody comes', () => {
  const birds = new Birds(7, seeded());
  const before = new Map<object, number>();
  let walked = 0;
  for (let t = 0; t < 30; t += STEP) {
    assert.equal(birds.update(STEP, { x: 0, z: 0 }, beside, []), 0);
    for (const b of birds.all) {
      assert.ok(Math.abs(b.z) > 3 && b.y === 0 && !b.flies && Math.hypot(b.x, b.z) > 20 && Math.hypot(b.x, b.z) < 70, `at ${b.x}, ${b.z}`);
      const was = before.get(b) ?? b.x;
      assert.ok(Math.abs(b.x - was) < 0.03, 'a leap');
      walked += Math.abs(b.x - was);
      before.set(b, b.x);
    }
  }
  assert.ok(walked > 20, `${walked} m`);
});

test('before a car they take wing in time, and come down somewhere else', () => {
  const birds = new Birds(7, seeded()), car: Threat = { x: -120, z: 7, heading: 0, speed: 14, car: true };
  // Right at the first flock.
  birds.update(STEP, { x: 0, z: 0 }, beside, []);
  car.z = birds.all[0].z;
  let [rose, under, high] = [0, 0, 0];
  for (let t = 0; t < 60; t += STEP) {
    car.x = -120 + t * car.speed;
    rose += birds.update(STEP, { x: 0, z: 0 }, beside, [car]);
    for (const b of birds.all) {
      if (Math.abs(b.x - car.x) < 2.2 && Math.abs(b.z - car.z) < 0.85 && b.y < 1.2) under++;
      high = Math.max(high, b.y);
      assert.ok(b.y >= 0 && b.y < 12);
    }
  }
  assert.ok(rose >= 5, `${rose} took wing`);
  assert.equal(under, 0, 'run over');
  assert.ok(high > 3, `${high} m`);
  assert.ok(birds.all.every(b => !b.flies && b.y === 0 && Math.abs(b.z) > 3), 'down again beside the road');
});

test('one who drives on finds others ahead, and a few steps of somebody on foot do not frighten them', () => {
  const birds = new Birds(7, seeded());
  for (let x = 0; x < 1500; x += 14 * STEP) birds.update(STEP, { x, z: 0, vx: 14, vz: 0 }, beside, []);
  assert.ok(birds.all.filter(b => b.x > 1500 - 20).length > birds.all.length * 0.4);
  const [b] = birds.all, near = (far: number, speed: number) => birds.update(STEP, { x: 1500, z: 0 }, beside, [{ x: b.x + far, z: b.z, heading: 0, speed, car: false }]);
  assert.equal(near(3, 1.3), 0);
  near(1, 1.3);
  let rose = 0;
  for (let t = 0; t < 1; t += STEP) rose += birds.update(STEP, { x: 1500, z: 0 }, beside, []);
  assert.ok(rose > 0);
});
