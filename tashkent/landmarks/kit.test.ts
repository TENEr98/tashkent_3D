import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Model } from './kit.ts';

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
