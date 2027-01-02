import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { editions } from './edition.ts';

const shape = new THREE.BoxGeometry();
const copies = (look: THREE.Material, coloured: boolean) => {
  const mesh = new THREE.InstancedMesh(shape, look, 2);
  if (coloured) mesh.setColorAt(0, new THREE.Color());
  return mesh;
};

test('a look used in several ways gets an edition for each, and single things keep it', () => {
  const look = new THREE.MeshStandardMaterial({ color: '#123456', alphaTest: 0.5 }), top = new THREE.Group();
  const single = new THREE.Mesh(shape, look), plain = copies(look, false), painted = copies(look, true);
  top.add(single, new THREE.Group().add(plain, painted));
  editions(top);
  assert.equal(single.material, look);
  assert.equal(new Set([single.material, plain.material, painted.material]).size, 3);
  assert.ok(plain.customDepthMaterial && plain.customDepthMaterial !== painted.customDepthMaterial);
  // Nothing changes when they are looked at again.
  const before = [plain.material, painted.material];
  editions(top);
  assert.deepEqual([plain.material, painted.material].map((m, i) => m === before[i]), [true, true]);
  // Whatever happens to the look is seen in its editions: dusk, rain, a picture that has come.
  const own = plain.material as THREE.MeshStandardMaterial;
  assert.ok(own instanceof THREE.MeshStandardMaterial && own.id !== look.id && own.uuid !== look.uuid);
  look.color.set('#abcdef');
  look.emissiveIntensity = 0.7;
  look.needsUpdate = true;
  look.alphaTest = 0.2;
  assert.deepEqual([own.color.getHexString(), own.emissiveIntensity, own.version, own.alphaTest], ['abcdef', 0.7, look.version, 0.2]);
  // Who listens to the one does not hear the other.
  let told = 0;
  own.addEventListener('dispose', () => told++);
  look.dispose();
  assert.equal(told, 0);
  own.dispose();
  assert.equal(told, 1);
});

test('a look used in one way only is left alone', () => {
  const look = new THREE.MeshStandardMaterial(), first = copies(look, true), second = copies(look, true), top = new THREE.Group().add(first, second);
  editions(top);
  assert.ok(first.material === look && second.material === look);
  // Then copies without colours come, and later a single thing.
  const plain = copies(look, false);
  top.add(plain);
  editions(top);
  assert.ok(first.material === look && plain.material !== look);
  top.add(new THREE.Mesh(shape, look));
  editions(top);
  assert.ok(first.material !== look && first.material === second.material && first.material !== plain.material);
});

test('holes are seen in the shadow too', () => {
  const fence = copies(new THREE.MeshStandardMaterial({ map: new THREE.Texture(), alphaTest: 0.5 }), false);
  editions(new THREE.Group().add(fence));
  assert.equal(fence.customDepthMaterial, undefined);
});
