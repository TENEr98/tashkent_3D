import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { bowl, FOOT, RIM, SPOUT, teapot } from './china.ts';

/** Share of the triangles whose front looks the same way as their light. */
function outward(shape: THREE.BufferGeometry) {
  const [p, n] = [shape.getAttribute('position'), shape.getAttribute('normal')];
  const index = shape.index!;
  const at = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, index.getX(i));
  let good = 0, all = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [at(p, i), at(p, i + 1), at(p, i + 2)];
    const front = b.sub(a).cross(c.sub(a));
    if (front.length() < 1e-9) continue; // where two rings meet for a sharp line of gold
    all++;
    if (front.dot(at(n, i).add(at(n, i + 1)).add(at(n, i + 2))) > 0) good++;
  }
  return good / all;
}

test('the china is as large as real china, shows its front and has a picture everywhere', () => {
  for (const [shape, size, top] of [[bowl(24), [0.1, RIM + FOOT, 0.1], RIM], [bowl(24, true), [0.1, RIM + FOOT, 0.1], RIM], [teapot(), [0.31, 0.18, 0.177], 0.18]] as const) {
    shape.computeBoundingBox();
    const box = shape.boundingBox!;
    box.getSize(new THREE.Vector3()).toArray().forEach((v, i) => assert.ok(Math.abs(v - size[i]) < 0.006, `${i}: ${v}`));
    assert.ok(Math.abs(box.max.y - top) < 1e-6);
    assert.ok(outward(shape) > 0.995, `front ${outward(shape)}`);
    for (const name of ['position', 'normal', 'uv']) for (const v of shape.getAttribute(name).array) assert.ok(Number.isFinite(v), name);
    for (let i = 1; i < shape.getAttribute('uv').count * 2; i += 2) assert.ok(shape.getAttribute('uv').array[i] > 0 && shape.getAttribute('uv').array[i] < 1);
  }
  const pot = teapot();
  pot.computeBoundingBox();
  assert.ok(Math.abs(pot.boundingBox!.max.x - SPOUT[0]) < 0.012, 'tea leaves at the end of the spout');
});
