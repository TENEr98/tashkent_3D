import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { SCOOTER } from '../people/motions.ts';
import { isCourier, isLorry, sizeFor } from '../traffic/cars.ts';
import { hubsOf, wheeled } from '../traffic/wheels.ts';
import { AXLES } from './axles.ts';
import { ASTRIDE, makeScooter } from './scooter.ts';

test('a scooter is as large as one, stands on two wheels that turn, and has its grips where the hands are', () => {
  const parts = makeScooter(), box = new THREE.Box3();
  for (const { geometry } of parts) { geometry.computeBoundingBox(); box.union(geometry.boundingBox!); }
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.x > 1.7 && size.x < 2.1 && size.z > 0.6 && size.z < 0.9 && size.y > 1.2 && size.y < 1.4 && Math.abs(box.min.y) < 0.01, `${size.toArray()}`);
  const trim = parts.find(p => p.material.name === 'Trim')!.geometry, p = trim.getAttribute('position');
  let near = 0;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - ASTRIDE[0] - SCOOTER.grip[0], p.getY(i) - ASTRIDE[1] - SCOOTER.grip[1], Math.abs(p.getZ(i)) - SCOOTER.grip[2]) < 0.09) near++;
  assert.ok(near > 20, 'the grips');
  assert.ok(wheeled([trim], AXLES.scooter!) > 200);
  const wheel = trim.getAttribute('wheel'), found = new Set(Array.from({ length: p.count }, (_, i) => wheel.getX(i)));
  assert.ok(found.has(1) && found.has(3), `wheels ${[...found]} of ${hubsOf(AXLES.scooter!).length}`);
});

test('there are some couriers in every crowd of cars, and they take little room', () => {
  const some = Array.from({ length: 340 }, (_, i) => i).filter(isCourier);
  assert.ok(some.length > 12 && some.length < 20 && some.every(i => !isLorry(i)));
  for (const i of some) assert.ok(2.3 + sizeFor(i, false).long < 1.1 && sizeFor(i, false).wide < 0.5);
});
