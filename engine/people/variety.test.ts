import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OWN_NAMES, ownBrakes, ownLamps } from '../models/models.ts';
import { marks } from './variety.ts';

test('a car keeps its marks, and each of them is met evenly and on its own', () => {
  assert.equal(marks(1234), marks(1234));
  const many = Array.from({ length: 16_000 }, (_, i) => marks(i));
  // A float in a shader counts exactly only up to here.
  assert.ok(many.every(m => m >= 0 && m < 2 ** 24 && Number.isInteger(m)));
  const digit = (m: number, place: number) => Math.floor(m / 16 ** place) % 16;
  for (let place = 0; place < 6; place++) for (let value = 0; value < 16; value++) {
    const share = many.filter(m => digit(m, place) === value).length / many.length;
    assert.ok(Math.abs(share - 1 / 16) < 0.015, `digit ${place} is ${value}: ${share}`);
  }
  const both = many.filter(m => digit(m, 3) < 4 && digit(m, 4) < 4).length / many.length;
  assert.ok(Math.abs(both - 1 / 16) < 0.02, `rack and shades together: ${both}`);
});

test('the lamps of our own cars look outwards and stay on the car', () => {
  for (const name of OWN_NAMES) for (const g of [ownLamps(name), ownBrakes(name)]) {
    const [at, normal] = [g.getAttribute('position'), g.getAttribute('normal')];
    for (let i = 0; i < at.count; i++) {
      const [p, n] = [new THREE.Vector3().fromBufferAttribute(at, i), new THREE.Vector3().fromBufferAttribute(normal, i)];
      assert.ok(Math.abs(p.x) < 2.6 && Math.abs(p.z) < 1.1 && p.y > 0.3 && p.y < 1.8, `${name}: a lamp at ${p.toArray()}`);
      // The third brake light is a box and has a back.
      if (Math.abs(p.z) > 0.3) assert.ok(n.dot(p.setY(0)) > 0, `${name}: a lamp looks into the car`);
    }
  }
});
