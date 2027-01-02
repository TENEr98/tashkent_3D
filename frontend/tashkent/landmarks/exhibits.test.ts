import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { footprint } from '../../../engine/ground/landmark.ts';

test('a packed model stands in the way where it is, as the same one in metres does', () => {
  const box = new THREE.BoxGeometry(4, 2, 1).toNonIndexed();
  const metres = box.getAttribute('position');
  // As light files have it: whole steps of 1/32767 with a gap after every corner, the scale in the node.
  const packed = new THREE.InterleavedBuffer(new Int16Array(metres.count * 4), 4);
  for (let i = 0; i < metres.count; i++) packed.array.set([0, 1, 2].map(k => Math.round((metres.getComponent(i, k) / 2) * 32767)), i * 4);
  const light = new THREE.BufferGeometry().setAttribute('position', new THREE.InterleavedBufferAttribute(packed, 3, 0, true));
  const [plain, small] = [new THREE.Mesh(box), new THREE.Mesh(light)];
  small.scale.setScalar(2);
  for (const mesh of [plain, small]) mesh.position.set(100, 1, 50);
  const [a, b] = [footprint(plain), footprint(small)];
  assert.ok(a.length > 20 && Math.abs(a.length - b.length) < 12, `${a.length} and ${b.length} numbers`);
  for (let i = 0; i < b.length; i += 2) assert.ok(Math.abs(b[i] - 100) < 2.01 && Math.abs(b[i + 1] - 50) < 0.51, `${b[i]},${b[i + 1]}`);
});

test('every model of the museums is there and its author is named', () => {
  const credits = readFileSync(new URL('../../public/credits.html', import.meta.url), 'utf8');
  const code = readFileSync(new URL('museums.ts', import.meta.url), 'utf8');
  const names = [...new Set([...code.matchAll(/\b([a-z]+\d+): \[(?:standing|inPark|FIGHTER)/g)].map(m => m[1]))];
  assert.equal(names.length, 9);
  for (const name of names) assert.ok(existsSync(new URL(`../../public/models/museums/${name}.glb`, import.meta.url)), name);
  for (const author of ['Ryan.Qin', 'Nikcore', 'Vermishel', 'manilov.ap', 'RomanGurd', 'cosenkokir', 'Pavluha', 'TomattoNutshell']) assert.ok(credits.includes(`автор ${author}`), author);
});
