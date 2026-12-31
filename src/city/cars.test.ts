import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { CARS, carOf, colourOf } from './cars.ts';

test('a number always means the same car, and all models are met as often as they should be', () => {
  assert.equal(carOf(41), carOf(41));
  const total = CARS.reduce((sum, c) => sum + c.often, 0);
  const met = new Map<string, number>();
  for (let i = 0; i < total; i++) met.set(carOf(i).model, (met.get(carOf(i).model) ?? 0) + 1);
  for (const c of CARS) assert.equal(met.get(c.model), c.often, c.model);
  assert.ok(carOf(-12.5));
  assert.ok(new Set(Array.from({ length: 500 }, (_, i) => carOf(i, true))).size <= 10);
});

test('every car has its file', () => {
  for (const c of CARS) assert.ok(existsSync(`public/models/${c.model}.glb`), c.model);
});

test('the Cobalt is the commonest, mostly white, and comes in all its colours', () => {
  const met = new Map<string, number>();
  let cobalts = 0;
  for (let i = 0; i < 20_000; i++) {
    const car = carOf(i);
    if (car.model !== 'cobalt' && car.model !== 'cobalt-ltz') continue;
    cobalts++;
    met.set(colourOf(car, i), (met.get(colourOf(car, i)) ?? 0) + 1);
  }
  assert.ok(cobalts / 20_000 > 0.15);
  assert.equal(met.size, 6);
  assert.ok(met.get('#f4f4f2')! / cobalts > 0.5);
});
