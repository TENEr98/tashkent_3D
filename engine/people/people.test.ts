import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { BUILDERS, dressed, pace, TOWNSFOLK, waiting } from './people.ts';

test('steps follow the ground covered, and whoever stands stops stepping', () => {
  const gait = { x: 0, z: 0, metres: 0, moving: 0 };
  for (let i = 1; i <= 50; i++) pace(gait, i * 0.07, 0, 0.05);
  assert.ok(Math.abs(gait.metres - 3.5) < 1e-9 && gait.moving > 0.99);
  for (let i = 0; i < 50; i++) pace(gait, 3.5, 0, 0.05);
  assert.ok(Math.abs(gait.metres - 3.5) < 1e-9 && gait.moving < 0.01);
  pace(gait, 200, 0, 0.05); // taken to another street
  assert.ok(Math.abs(gait.metres - 3.5) < 1e-9);
});

test('there is somebody to meet in every month, and nobody in a T-shirt in January', () => {
  assert.equal(dressed(7).length, TOWNSFOLK.length);
  assert.ok(new Set(dressed(1)).size > 10 && !dressed(1).includes('f01'));
});

test('every person has a model, and those at a stop do not stand inside one another', () => {
  for (const name of [...TOWNSFOLK, ...BUILDERS]) assert.ok(existsSync(`frontend/public/models/people/${name}.glb`), name);
  for (let stop = 0; stop < 200; stop++) {
    const people = waiting(stop);
    people.forEach((a, i) => people.slice(i + 1).forEach(b => assert.ok(Math.abs(a.aside - b.aside) >= 0.45)));
  }
});
