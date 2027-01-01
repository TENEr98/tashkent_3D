import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { treeCards } from './treeCards.ts';

function view(camera: THREE.Camera) {
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

test('one plot can face away from the viewer and still cast a shadow', () => {
  const card = new THREE.InstancedBufferGeometry();
  const grove = { spots: new Float32Array([1, 2, 1, 1]), looks: new Uint8Array([5, 0, 42, 0]) };
  const seen = treeCards(card, grove, 1000, 1000, [new THREE.Vector3(3, 10)]);
  assert.deepEqual([...card.getAttribute('spot').array], [1001, 1002, 1, 1]);
  assert.equal(grove.spots[0], 1);
  assert.equal(card.instanceCount, 1);
  const eye = new THREE.PerspectiveCamera(60, 1, 1, 5000);
  eye.position.set(1000, 5, 900);
  assert.equal(seen(view(eye)), false);
  const sun = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 5000);
  sun.position.set(1000, 5, 1100);
  assert.equal(seen(view(sun)), true);
  eye.rotation.y = Math.PI;
  assert.equal(seen(view(eye)), true);
  sun.position.x += 100;
  assert.equal(seen(view(sun)), false);
});

test('the last crown keeps a plot even when all midpoints are outside the frame', () => {
  const grove = { spots: new Float32Array([400, -100, 1, 1, 115, -100, 1, 2]), looks: new Uint8Array([0, 0, 0, 0, 0, 1, 0, 0]) };
  const seen = treeCards(new THREE.InstancedBufferGeometry(), grove, 0, 0, [new THREE.Vector3(1, 2), new THREE.Vector3(3, 10)]);
  assert.equal(seen(view(new THREE.PerspectiveCamera(90, 1))), true);
  assert.equal(seen(view(new THREE.PerspectiveCamera(30, 1))), false);
});
