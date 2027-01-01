import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { type End, finish } from './ends.ts';
import { cups } from './fittings.ts';
import { StationKit } from './kit.ts';

/** An end of some hall, and every corner of its shapes. */
function made(more: Partial<End> = {}) {
  const kit = new StationKit(), hall = kit.room([-50, -1.5, -8.5], [50, 5, 8.5]);
  finish(kit, hall, { end: 1, half: 50, stairs: 3.3, top: 4.4, wall: 8.5, track: 6.5, door: 4.9, from: 3, floor: 3.2, wide: 3.3, exits: [1], looks: {}, ...more });
  const scene = kit.done(), corners: THREE.Vector3[] = [];
  scene.traverse(o => { if (o instanceof THREE.Mesh) { const p = (o.geometry as THREE.BufferGeometry).getAttribute('position'); for (let i = 0; i < p.count; i++) corners.push(new THREE.Vector3().fromBufferAttribute(p, i)); } });
  return { scene, corners };
}
/** The highest corner beside the way to the stairs just before the upper hall begins. */
const over = ({ corners }: ReturnType<typeof made>) => Math.max(...corners.filter(c => Math.abs(Math.abs(c.z) - 3.3) < 1e-4 && c.x > 51 && c.x < 53 - 1e-4).map(c => c.y));

test('a level ceiling over the way to the stairs does not rise with them', () => {
  assert.ok(over(made()) > 5.05, String(over(made())));
  assert.ok(Math.abs(over(made({ level: true })) - 4.9) < 1e-6, String(over(made({ level: true }))));
});
test('the middle of a hall is open between the turnstiles, and as many ways as were asked for fill a narrow one', () => {
  const posts = (more: Partial<End>) => made(more).scene.children.filter(o => o.name.startsWith('post_')).map(o => new THREE.Box3().setFromObject(o)).filter(b => b.max.x - b.min.x > 1.4 && b.max.z - b.min.z < 0.3);
  for (const more of [{}, { wide: 5 }, { wide: 8.6 }, { gates: 7 }]) assert.ok(!posts(more).some(b => b.min.z < 0.25 && b.max.z > -0.25), JSON.stringify(more));
  const seven = posts({ gates: 7 });
  assert.equal(seven.length, 8);
  for (const b of seven) assert.ok(Math.abs(b.min.z) < 3.3 && Math.abs(b.max.z) < 3.3);
  assert.ok(Math.max(...seven.map(b => b.max.z)) > 2.9, 'nobody walks round them');
});
test('an inset has as many cups as were asked for, as high as its wall', () => {
  const heights = (rows?: number) => { const kit = new StationKit(), look = new THREE.MeshBasicMaterial({ name: 'Metal' }); kit.room([-5, 0, -5], [5, 5, 5]); cups(kit, 0, 1, { wall: 5, foot: 0, top: 4, ...(rows && { rows }), plate: look, back: look }); const box = new THREE.Box3().setFromObject(kit.done()); return [box.min.y, box.max.y, kit.weight(1).hall]; };
  const [low, high, five] = heights(), [low4, high4, four] = heights(4);
  assert.deepEqual([low, high, low4, high4], [0, 4, 0, 4]);
  assert.ok(four < five);
});
