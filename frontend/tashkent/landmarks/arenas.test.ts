import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { arch, facing, Model, walls, type XZ } from './kit.ts';
import { card, clearThings, measured, plain } from '../../../engine/ground/landmark.ts';
import { LANDMARKS } from './index.ts';
import { chimes, spans } from './soviet.ts';
import type { Cell, Transport } from '../../../engine/types.ts';
import { open } from '../../../engine/city.ts';
import { tashkent } from '../index.ts';

open(tashkent);

// Textures are painted on a canvas, which node does not have.
const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });

test('every landmark stands on the ground, at its place and within a budget', () => {
  let total = 0;
  for (const landmark of LANDMARKS) {
    const group = landmark.build();
    let triangles = 0;
    const meshes: THREE.Mesh<THREE.BufferGeometry>[] = [];
    group.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
    for (const { geometry } of meshes) {
      const { array, count } = geometry.getAttribute('position');
      assert.ok(array.every(Number.isFinite), `${landmark.name}: broken geometry`);
      triangles += geometry.index ? geometry.index.count / 3 : count / 3;
    }
    const { min, max } = new THREE.Box3().setFromObject(group);
    // The terrace of Sette lies on the seventh floor of the Hyatt.
    const floor = landmark.name === 'Ресторан Sette' ? 26.9 : 0;
    assert.ok(min.y > floor - 0.6 && min.y < floor + 0.5, `${landmark.name}: bottom at ${min.y}`);
    assert.ok(Math.abs((landmark.high ?? 0) - max.y) < 1 || (!landmark.high && max.y < 41), `${landmark.name}: high: ${Math.round(max.y)}, or it is built too late`);
    const [x, z, radius] = landmark.clear[0];
    assert.ok(x > min.x - radius && x < max.x + radius && z > min.z - radius && z < max.z + radius, `${landmark.name}: stands elsewhere`);
    assert.ok(group.children.length <= (landmark.name === 'Humo Arena' ? 70 : 20), `${landmark.name}: ${group.children.length} draw calls`);
    assert.ok(triangles < 110_000, `${landmark.name}: ${triangles} triangles`);
    assert.ok(card(landmark, group).about);
    // Along its own front a place is never longer than from corner to corner along the map.
    const { at, size, heading } = measured(landmark, group);
    assert.ok(Math.hypot(size.x, size.z) < Math.hypot(max.x - min.x, max.z - min.z) * 1.42 && size.y === max.y, `${landmark.name}: ${size.x} by ${size.z}`);
    assert.ok(at.x > min.x && at.x < max.x && at.z > min.z && at.z < max.z && Math.abs(Math.cos(heading) * landmark.face[1] - Math.sin(heading) * landmark.face[0]) < 1e-9, `${landmark.name}: ${at.x}, ${at.z}`);
    total += triangles;
  }
  console.log(`${LANDMARKS.length} landmarks, ${Math.round(total / 1000)} thousand triangles`);
});

test('walls look outwards whichever way the outline runs', () => {
  const ring: XZ[] = [[0, 0], [10, 0], [10, 6], [0, 6]];
  for (const way of [ring, [...ring].reverse()]) {
    const m = new Model(0, 0);
    walls(m, way, () => m.box('white', 1, 1, 0.1, 0, 0, 2));
    const { min, max } = new THREE.Box3().setFromObject(m.build());
    assert.deepEqual([min.x, min.z, max.x, max.z].map(v => Math.round(v)), [-2, -2, 12, 8]);
  }
});

test('the front turns to where it is told', () => {
  const m = new Model(100, 50, facing(1, 0));
  m.box('white', 1, 1, 1, 0, 0, 10);
  const c = new THREE.Box3().setFromObject(m.build()).getCenter(new THREE.Vector3());
  assert.deepEqual([Math.round(c.x), Math.round(c.z)], [110, 50]);
  assert.deepEqual(m.local([110, 50]).map(Math.round), [0, 10]);
});

test('an arch starts at the ground and ends in its tip', () => {
  const p = arch(4, 6);
  assert.deepEqual(p[0], [2, 0]);
  assert.equal(Math.max(...p.map(q => q[1])), 6);
});

test('plain buildings and monuments give way to landmarks', () => {
  const [x, z] = LANDMARKS[0].clear[0];
  const key = `${Math.floor(x / 1000)}_${Math.floor(z / 1000)}`;
  const local = [(x - Math.floor(x / 1000) * 1000) * 10, (z - Math.floor(z / 1000) * 1000) * 10];
  const house = (dx: number) => ({ p: [local[0] + dx, local[1], local[0] + dx + 50, local[1], local[0] + dx, local[1] + 50], h: 50, k: 0 });
  assert.equal(plain(key, { buildings: [house(0), house(2000)] } as unknown as Cell).length, 1);
  const transport = { things: { statue: [x, z, 0, 10, 5000, 5000, 0, 10], bench: [x, z, 0, 10] } } as unknown as Transport;
  clearThings(transport);
  assert.deepEqual(transport.things, { statue: [5000, 5000, 0, 10], bench: [x, z, 0, 10] });
});

test('a line is cut by an outline into the parts inside it', () => {
  const horseshoe: XZ[] = [[0, 0], [10, 0], [10, 10], [7, 10], [7, 4], [3, 4], [3, 10], [0, 10]];
  assert.deepEqual(spans(horseshoe, 2), [[0, 10]]);
  assert.deepEqual(spans(horseshoe, 6), [[0, 3], [7, 10]]);
  assert.deepEqual(spans(horseshoe, 20), []);
});

test('the chimes have a pair of hands on each of four dials, upright at twelve, in front of the dial', () => {
  const tower = chimes(), hands: THREE.Object3D[] = [];
  tower.traverse(o => { if (o.name === 'hand') hands.push(o); });
  assert.equal(hands.length, 8);
  assert.deepEqual(hands.map(h => h.userData.hours).sort((a, b) => a - b), [1, 1, 1, 1, 12, 12, 12, 12]);
  tower.updateMatrixWorld(true);
  for (const hand of hands) {
    const [pivot, tip] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0)].map(v => v.applyMatrix4(hand.matrixWorld));
    assert.ok(tip.y - pivot.y > 0.99, 'points up at twelve');
    // A quarter of a turn: three o'clock is to the right of whoever looks at the dial.
    hand.rotation.z = -Math.PI / 2;
    hand.updateMatrixWorld(true);
    const three = new THREE.Vector3(0, 1, 0).applyMatrix4(hand.matrixWorld), out = new THREE.Vector3(0, 0, 1).transformDirection(hand.matrixWorld), right = new THREE.Vector3(0, 1, 0).cross(out);
    assert.ok(three.sub(pivot).dot(right) > 0.99);
  }
});
