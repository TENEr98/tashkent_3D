import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { handOver, PICKED, squeeze } from './handOver.ts';

test('once drawn a shape lets go of its numbers, but knows its size and can still be clicked on', () => {
  const g = handOver(new THREE.BoxGeometry(2, 4, 6), PICKED), count = g.getAttribute('normal').count;
  for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUploadCallback();
  assert.equal(g.getAttribute('normal').array.length, 0);
  assert.equal(g.getAttribute('uv').array.length, 0);
  assert.equal(g.getAttribute('normal').count, count, 'three.js draws by the count');
  const hit = new THREE.Raycaster(new THREE.Vector3(10, 0, 0), new THREE.Vector3(-1, 0, 0)).intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial()))[0];
  assert.equal(hit.distance, 9);
  const all = handOver(new THREE.BoxGeometry(2, 4, 6));
  (all.getAttribute('position') as THREE.BufferAttribute).onUploadCallback();
  assert.equal(all.getAttribute('position').array.length, 0);
  assert.deepEqual(all.boundingBox!.max.toArray(), [1, 2, 3]);
});
test('directions and colours take less room and look the same', () => {
  const g = new THREE.SphereGeometry(1, 12, 8), count = g.getAttribute('position').count, before = Array.from(g.getAttribute('normal').array);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => (i % 7) / 7), 3));
  squeeze(g);
  const n = g.getAttribute('normal'), c = g.getAttribute('color');
  assert.ok(n.array instanceof Int16Array && c.array instanceof Uint8Array);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    assert.ok(Math.abs(n.getComponent(i, k) - before[i * 3 + k]) < 1e-4);
    assert.ok(Math.abs(c.getComponent(i, k) - ((i * 3 + k) % 7) / 7) < 0.002);
  }
  const bright = new THREE.BoxGeometry().setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1.4), 3));
  assert.ok(squeeze(bright).getAttribute('color').array instanceof Float32Array, 'brighter than white');
});
