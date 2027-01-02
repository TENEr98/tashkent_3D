import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { CARS } from '../../frontend/tashkent/cars.ts';
import { fileOf, standing } from '../../tools/checks/wheels.ts';
import { AXLES } from '../models/axles.ts';
import { hubsOf, wheeled } from './wheels.ts';

const shapeOf = (name: string) => {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(standing(name), 3));
  g.computeVertexNormals();
  return g;
};

test('every car of the city has wheels that stand on the ground and are wheels from edge to edge', () => {
  const names = new Set([...CARS.flatMap(c => [c.model, c.far ?? c.model]), 'isuzu', 'kamaz', 'tipper', 'tanker', 'zil', 'police', 'ambulance', 'engine']);
  names.delete('bus'); // made of numbers, see bus.test.ts
  for (const name of names) {
    const axles = AXLES[name];
    assert.ok(axles && axles.length >= 2 && existsSync(fileOf(name)), name);
    const g = shapeOf(name), all = g.getAttribute('position').count / 3, found = wheeled([g], axles);
    assert.ok(found > 40 && found < all * 0.85, `${name}: ${found} triangles of ${all}`);
    const [p, wheel] = [g.getAttribute('position'), g.getAttribute('wheel')], hubs = hubsOf(axles);
    for (const [k, hub] of hubs.entries()) {
      const radius: number = axles[k >> 1][2];
      assert.ok(Math.abs(hub.y - radius) < 0.055, `${name}: stands on the ground`);
      // Round: its rim is found all around; on two or three old models a piece of the tyre is grown together with the car.
      const reach = Array<number>(8).fill(0);
      for (let i = 0; i < p.count; i++) if (wheel.getX(i) === k + 1) {
        const [dx, dy] = [p.getX(i) - hub.x, p.getY(i) - hub.y], at = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 7.99);
        reach[at] = Math.max(reach[at], Math.hypot(dx, dy));
      }
      assert.ok(reach.filter(r => r > radius * 0.91).length >= 7 && Math.max(...reach) < radius * 1.041, `${name}, wheel ${k}: ${reach.map(r => r.toFixed(2))} of ${radius}`);
    }
  }
});

test('a wheel that stands turned in the file is straightened', () => {
  const g = shapeOf('tesla3'), axles = AXLES.tesla3!;
  assert.ok(Math.abs(axles[0][5]!) > 10);
  wheeled([g], axles);
  const [p, wheel, hub] = [g.getAttribute('position'), g.getAttribute('wheel'), hubsOf(axles)[0]];
  let thick = 0;
  for (let i = 0; i < p.count; i++) if (wheel.getX(i) === 1) thick = Math.max(thick, Math.abs(p.getZ(i) - hub.z));
  assert.ok(thick < 0.16, `${thick}`);
});
