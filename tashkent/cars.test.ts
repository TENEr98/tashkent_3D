import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { open } from '../engine/city.ts';
import { carOf, colourOf, driveIn } from '../engine/traffic/cars.ts';
import { CARS } from './cars.ts';
import { tashkent } from './index.ts';

open(tashkent);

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

test('in a past year nobody drives what was not made yet, and today comes back', () => {
  const now = carOf(41);
  for (const [year, common] of [[1985, 'v2107'], [1998, 'nexia'], [2008, 'matiz']] as const) {
    driveIn(year);
    const met = new Map<string, number>();
    for (let i = 0; i < 9000; i++) {
      const car = carOf(i);
      assert.ok((car.since ?? 0) <= year, `${car.model} in ${year}`);
      met.set(car.model, (met.get(car.model) ?? 0) + 1);
    }
    assert.ok(met.get(common)! / 9000 > 0.12, `${common} in ${year}`);
    assert.ok(new Set(Array.from({ length: 500 }, (_, i) => carOf(i, true))).size <= 10);
  }
  driveIn(2016); // the last step of the slider is today
  assert.equal(carOf(41), now);
  driveIn(null);
  assert.equal(carOf(41), now);
});
