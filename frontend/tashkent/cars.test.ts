import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { open } from '../../engine/city.ts';
import { OWN } from '../../engine/models/models.ts';
import { triangles } from '../../tools/checks/triangles.ts';
import { carOf, colourOf, driveIn } from '../../engine/traffic/cars.ts';
import { lampsOf, SHINE } from '../../engine/traffic/lamps.ts';
import { CARS } from './cars.ts';
import { tashkent } from './index.ts';

open(tashkent);

test('a number always means the same car, and all models are met as often as they should be', () => {
  assert.equal(carOf(41), carOf(41));
  const total = CARS.reduce((sum, c) => sum + c.often, 0);
  const met = new Map<string, number>();
  for (let i = 0; i < total; i++) met.set(carOf(i).model, (met.get(carOf(i).model) ?? 0) + 1);
  for (const c of CARS) assert.equal(met.get(c.model) ?? 0, c.often, c.model);
  assert.ok(carOf(-12.5));
  assert.ok(new Set(Array.from({ length: 500 }, (_, i) => carOf(i, true))).size <= 10);
});

test('every car has its file, but for the bus, which is made of numbers', () => {
  for (const c of CARS) if (c.model !== 'bus') assert.ok(existsSync(`frontend/public/models/cars/${c.model}.glb`), c.model);
});

test('every car has lamps, and they lie on its body', () => {
  const [a, b, c, p, near] = Array.from({ length: 5 }, () => new THREE.Vector3()), face = new THREE.Triangle();
  for (const { model, size: [length, height, width], own, lamps } of CARS) {
    assert.ok(own || lamps, `${model} has no lamps`);
    const body = new Float32Array(triangles(model, length));
    const shape = lampsOf([{ geometry: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(body, 3)) }], own ? OWN[own] : { front: lamps![0], tail: lamps![1], blink: lamps![2] });
    const [at, shine] = [shape.getAttribute('position'), shape.getAttribute('shine')];
    const sides = new Set<string>();
    for (let i = 0; i < at.count; i += 3) {
      p.fromBufferAttribute(at, i);
      const what = shine.getX(i);
      assert.ok(Math.abs(p.x) > length * 0.2 && Math.abs(p.x) < length / 2 + 0.05 && Math.abs(p.z) < width / 2 + 0.05 && p.y > 0.25 && p.y < height + 0.05, `${model}: lamp ${what} at ${p.toArray()}`);
      if (what === SHINE.lit || what === SHINE.left || what === SHINE.right) sides.add(`${what} ${Math.sign(p.x)} ${Math.sign(p.z)}`);
      let least = Infinity;
      for (let k = 0; k < body.length && least > 0.05; k += 9) {
        // Most of the body is nowhere near: one look at the three corners tells.
        if (Math.min(body[k + 1], body[k + 4], body[k + 7]) > p.y + 0.06 || Math.max(body[k + 1], body[k + 4], body[k + 7]) < p.y - 0.06) continue;
        if (Math.min(body[k], body[k + 3], body[k + 6]) > p.x + 0.06 || Math.max(body[k], body[k + 3], body[k + 6]) < p.x - 0.06) continue;
        face.set(a.fromArray(body, k), b.fromArray(body, k + 3), c.fromArray(body, k + 6)).closestPointToPoint(p, near);
        least = Math.min(least, near.distanceTo(p));
      }
      assert.ok(least <= 0.05, `${model}: lamp ${what} hangs in the air at ${p.toArray().map(v => v.toFixed(2))}`);
    }
    // Lit on both sides of both ends; each indicator on its own side only.
    assert.deepEqual([...sides].sort(), ['1 -1 -1', '1 -1 1', '1 1 -1', '1 1 1', '4 -1 -1', '4 1 -1', '8 -1 1', '8 1 1'], model);
  }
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
