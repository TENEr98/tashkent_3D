import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { fit, handOver, PICKED, squeeze, write } from './handOver.ts';

test('once drawn a shape lets go of its numbers, but knows its size and can still be clicked on', () => {
  const g = handOver(new THREE.BoxGeometry(2, 4, 6), { keep: PICKED }), count = g.getAttribute('normal').count;
  for (const a of [...Object.values(g.attributes), g.index!]) (a instanceof THREE.InterleavedBufferAttribute ? a.data : a as THREE.BufferAttribute).onUploadCallback();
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
test('a look without pictures does not ask where on a picture a corner lies', () => {
  const plain = new THREE.MeshStandardMaterial(), has = (look: THREE.Material) => 'uv' in handOver(new THREE.BoxGeometry(), { look }).attributes;
  assert.ok(!has(plain));
  assert.ok(has(new THREE.MeshStandardMaterial({ normalMap: new THREE.Texture() })));
  assert.ok(has(Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile() {} })), 'who draws in his own way may ask for anything');
  assert.ok(!has(Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile() {}, userData: { places: false } })));
  assert.ok(has(Object.assign(new THREE.MeshStandardMaterial(), { userData: { places: true } })), 'its picture comes later');
  assert.ok(has(new THREE.ShaderMaterial()));
});
test('a shared corner is kept once, every triangle stays as it was, and steps are whole fours of bytes', () => {
  const before = new THREE.SphereGeometry(3, 20, 12).toNonIndexed(), g = squeeze(before.clone());
  fit(g);
  assert.equal(g.index!.count, before.getAttribute('position').count);
  assert.ok(g.getAttribute('position').count < g.index!.count / 4, `${g.getAttribute('position').count} points`);
  for (let i = 0; i < g.index!.count; i++) for (const name of ['position', 'normal', 'uv']) {
    const [a, b] = [g.getAttribute(name), before.getAttribute(name)], at = g.index!.getX(i);
    for (let k = 0; k < a.itemSize; k++) assert.ok(Math.abs(a.getComponent(at, k) - b.getComponent(i, k)) < 1e-4, `${name} of corner ${i}`);
  }
  for (const a of Object.values(g.attributes)) assert.equal(((a instanceof THREE.InterleavedBufferAttribute ? a.data.stride : a.itemSize) * a.array.BYTES_PER_ELEMENT) % 4, 0);
});
test('things that change by themselves share no corners, and it is known where each begins', () => {
  // Three squares of two triangles each in the same place: all the same numbers.
  const square = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1], seams = [0, 6, 6, 12, 18];
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([...square, ...square, ...square]), 3)).setAttribute('when', new THREE.BufferAttribute(new Uint8Array(36), 2));
  fit(g, seams);
  assert.deepEqual(seams, [0, 4, 4, 8, 12], 'the second has nothing in it, the last begins where all ends');
  const when = g.getAttribute('when') as THREE.InterleavedBufferAttribute;
  write(when, 1, 7, seams[2], seams[3]);
  assert.deepEqual(Array.from({ length: 12 }, (_, i) => [when.getX(i), when.getY(i)].join()), [...Array(4).fill('0,0'), ...Array(4).fill('0,7'), ...Array(4).fill('0,0')]);
});
