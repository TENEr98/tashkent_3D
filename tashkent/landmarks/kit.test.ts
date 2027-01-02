import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Model } from './kit.ts';

// Textures are painted on a canvas, which node does not have.
const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });

/** What was added to a model, before looks are made, for which one needs a page. */
const parts = (m: Model) => [...(m as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat();

test('a box written down at once is the one three.js makes', () => {
  const [quick, slow] = [new Model(0, 0), new Model(0, 0)], [w, h, d, x, y, z] = [3, 7, 2, 1.5, 4, -6];
  quick.within(10, -20, 33, () => quick.box('brick#a03020' as never, w, h, d, x, y, z), 5);
  slow.within(10, -20, 33, () => slow.add('brick#a03020' as never, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z)), 5);
  const [[a], [b]] = [parts(quick), parts(slow)];
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const [p, q] = [a.getAttribute(name), b.getAttribute(name)];
    assert.equal(p.count, q.count, name);
    for (let i = 0; i < p.array.length; i++) assert.ok(Math.abs(p.array[i] - q.array[i]) < 1e-5, `${name} ${i}: ${p.array[i]} and ${q.array[i]}`);
  }
});

test('a plant has leaves all over it, which are only seen from close by', () => {
  const m = new Model(0, 0);
  m.turned('leaf#4f7238', [[0.3, 0], [0.6, 0.8], [0, 2]], 5, 1, 0);
  const named = (m as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  assert.deepEqual([...named.keys()].sort(), ['leaf', 'twig~']);
  const points = named.get('twig~')!.flatMap(g => { const p = g.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)); });
  assert.ok(points.length > 150 && points.every(p => p.y > 0.6 && p.y < 3.4 && Math.hypot(p.x - 5, p.z) < 1.1));
  // From every side and from top to bottom.
  for (const side of [0, 1, 2, 3]) for (const high of [1, 1.5, 2, 2.5]) assert.ok(points.some(p => Math.floor((Math.atan2(p.z, p.x - 5) / Math.PI + 1) * 2) % 4 === side && Math.abs(p.y - high) < 0.4), `${side} ${high}`);
});

test('tables on the bare ground are paved from the wall on, those on a terrace are not', () => {
  const laid = { seats: 4, top: 'square', colour: '#fff', chair: 'wood', paint: '#333' } as const;
  const [ground, terrace] = [0, 0.4].map(y => { const m = new Model(100, 50); m.within(10, 0, 0, () => { for (const x of [-3, 0, 3]) m.lay(x, 4, y, laid); m.box('brick', 1, 1, 1, 0, 0, -1); }); return m.build(); });
  const floors = (group: THREE.Group) => group.children.map(part => new THREE.Box3().setFromObject(part)).filter(box => box.max.y < 0.1);
  const [floor] = floors(ground);
  assert.deepEqual([floor.min.x, floor.max.x, floor.min.z, floor.max.z].map(v => Math.round(v * 10) / 10), [105.7, 114.3, 50, 55.3]);
  assert.ok(ground.userData.hosting.tables.every((t: { y: number }) => Math.abs(t.y - floor.max.y) < 1e-6));
  assert.equal(floors(terrace).length, 0);
});
