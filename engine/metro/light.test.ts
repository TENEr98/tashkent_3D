import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { StationKit } from './kit.ts';
import { lit, pack, shine } from './light.ts';

const station = (n: number) => {
  const kit = new StationKit();
  kit.room([-5, 0, -5], [5, 4, 5]);
  return kit.add('hall', kit.skin('Stone', { rough: 0.5 }), new THREE.PlaneGeometry(4, 4, n, n)).done();
};
test('light comes back out of its file as it was, colour and direction, also where it jumps', () => {
  const scene = station(6), [mesh] = lit(scene), { count } = mesh.geometry.getAttribute('position');
  const light = Float32Array.from({ length: count * 3 }, (_, i) => ((i * 7919) % 101) / 50), lead = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) lead.set([Math.cos(i * 2.4) * 0.8, 0.6, Math.sin(i * 2.4) * 0.8], i * 3);
  assert.equal(shine(scene, pack([count], light, lead).buffer), null);
  const bright = (scene.userData as { bright: { value: number } }).bright.value, [l, d] = ['light', 'lead'].map(key => mesh.geometry.getAttribute(key));
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    assert.ok(Math.abs(l.getComponent(i, k) ** 2 * bright - Math.min(bright, light[i * 3 + k])) < 0.02, `light ${i} ${k}`);
    assert.ok(Math.abs(d.getComponent(i, k) - lead[i * 3 + k]) < 0.05, `lead ${i} ${k}: ${d.getComponent(i, k)} ${lead[i * 3 + k]}`);
  }
});
test('light of another shape is not put on', () => {
  const [mesh] = lit(station(6)), { count } = mesh.geometry.getAttribute('position');
  assert.match(shine(station(5), pack([count], new Float32Array(count * 3), new Float32Array(count * 3)).buffer)!, /другой формы/);
});
