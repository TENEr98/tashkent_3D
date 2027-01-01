import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Walkways } from './route.ts';
import { WALK } from '../types.ts';

// Steps go straight from (0,0) to (100,0); a longer way round has none.
const city = new Walkways([
  { p: [0, 0, 1000, 0], f: WALK.steps },
  { p: [0, 0, 0, 500], f: WALK.known },
  { p: [0, 500, 1000, 500], f: 0 },
  { p: [1000, 500, 1000, 0], f: 0 },
  { p: [1000, 0, 1500, 0], f: WALK.rough },
  { p: [9000, 9000, 9100, 9000], f: 0 }, // cut off from the rest
]);
const [a, b] = [{ x: 0, z: 0 }, { x: 100, z: 0 }];

test('on foot the steps are taken, on wheels the way round', () => {
  assert.deepEqual([city.find(a, b, 'feet')!.length, city.find(a, b, 'feet')!.steps], [100, 1]);
  const wheels = city.find(a, b, 'wheels')!;
  assert.deepEqual([wheels.length, wheels.steps], [200, 0]);
  assert.equal(wheels.known, 0.25);
  assert.deepEqual(wheels.points.slice(0, 2), [0, 0]);
  assert.deepEqual(wheels.points.slice(-2), [100, 0]);
});

test('steps with a ramp can be passed', () => {
  assert.equal(new Walkways([{ p: [0, 0, 1000, 0], f: WALK.steps | WALK.ramp }]).find(a, b, 'wheels')!.ramps, 1);
});

test('a point near a cut-off path is led to the network that goes somewhere', () => {
  assert.ok(city.find({ x: 905, z: 900 }, a, 'feet')!.length > 0);
});
