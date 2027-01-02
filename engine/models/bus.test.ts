import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { COACH, doorFor, DOORS, DOORWAY, opened, SEATS, WHEEL } from '../traffic/coach.ts';
import { hubsOf, wheeled } from '../traffic/wheels.ts';
import { AXLES } from './axles.ts';
import { makeBus, PLAIN } from './bus.ts';

const parts = makeBus(PLAIN), named = (name: string) => parts.find(p => p.material.name === name)!.geometry;

test('the bus is as large as the real one and stands on four wheels that turn', () => {
  const box = new THREE.Box3();
  for (const name of ['Body', 'Gloss']) { named(name).computeBoundingBox(); box.union(named(name).boundingBox!); }
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.x > COACH.long && size.x < COACH.long + 0.6, `${size.x} m with its mirrors`);
  assert.ok(Math.abs(size.y + box.min.y - 3.3) < 0.1 && box.min.y > 0.15, `${box.max.y} m high, ${box.min.y} above the road`);
  const geometry = named('Trim').clone(), axles = AXLES.bus!;
  assert.ok(wheeled([geometry], axles) > 600);
  const wheel = geometry.getAttribute('wheel'), p = geometry.getAttribute('position');
  hubsOf(axles).forEach((hub, k) => {
    let [low, count] = [Infinity, 0];
    for (let i = 0; i < p.count; i++) if (wheel.getX(i) === k + 1) { low = Math.min(low, p.getY(i)); count++; }
    assert.ok(Math.abs(low) < 0.01 && count > 400, `wheel ${k}: ${count / 3} triangles, lowest at ${low}`);
    assert.ok(Math.abs(hub.x - [COACH.front, COACH.rear][k >> 1]) < 1e-9);
  });
});

test('three doors of two leaves each swing in, and none of them touches what is outside', () => {
  const leaves = new Map<string, number>();
  for (const name of ['Gloss', 'Glass', 'Saloon']) {
    const g = named(name), [p, leaf] = [g.getAttribute('position'), g.getAttribute('leaf')];
    for (let i = 0; i < p.count; i++) if (leaf.getY(i)) {
      const a = 1.5 * leaf.getY(i), hinge = COACH.wide / 2 - 0.03, [x, z] = [p.getX(i) - leaf.getX(i), p.getZ(i) - hinge], open = Math.sin(a) * x + Math.cos(a) * z + hinge;
      const key = `${leaf.getX(i).toFixed(2)}`;
      leaves.set(key, Math.min(leaves.get(key) ?? 9, open));
      assert.ok(open < COACH.wide / 2 + 0.03, `a leaf comes out to ${open}`);
    }
  }
  assert.equal(leaves.size, 6);
  for (const [key, deep] of leaves) assert.ok(deep < COACH.wide / 2 - 0.5, `${key} opens as far as ${deep}`);
  assert.deepEqual([opened(0, 18), opened(9, 9), opened(18, 0)], [0, 1, 0]);
  assert.deepEqual([7, 0.4, -6].map(doorFor), [...DOORS]);
});

test('whoever rides in it has room: under the ceiling, between the walls, and not in a doorway', () => {
  for (const [x, y, z] of [...SEATS, [WHEEL[0] - 0.34, WHEEL[1] - 0.41, -WHEEL[2]] as const]) {
    assert.ok(Math.abs(x) < COACH.long / 2 - 0.5 && Math.abs(z) < COACH.wide / 2 - 0.25 && y > COACH.floor + 0.4 && y + 0.95 < 2.74, `a seat at ${x}, ${y}, ${z}`);
    assert.ok(z < 0.3 || DOORS.every(d => Math.abs(x - d) > DOORWAY / 2 - 0.05), `in the doorway at ${x}`);
  }
  for (const [i, a] of SEATS.entries()) for (const b of SEATS.slice(i + 1)) assert.ok(Math.abs(a[0] - b[0]) > 0.6 || Math.abs(a[2] - b[2]) > 0.4, `two seats in one place at ${a}`);
  assert.ok(SEATS.length >= 28 && SEATS.length <= 32);
});
