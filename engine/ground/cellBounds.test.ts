import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cellBounds } from './cellBounds.ts';

function batch(x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const mesh = cellBounds(new THREE.Mesh(new THREE.BoxGeometry(6, 3, 800).translate(10, 0, -400)), x, z);
  group.add(mesh);
  group.updateMatrixWorld();
  return mesh;
}

test('a long road misses the frame even though its bounding sphere intersects it', () => {
  const road = batch(200, 0);
  const eye = new THREE.PerspectiveCamera(20, 1, 0.5, 3000);
  const view = new THREE.Frustum().setFromProjectionMatrix(eye.projectionMatrix);
  assert.equal(view.intersectsObject(road), true);
  assert.equal(road.intersectsFrustum(view), false);
  eye.lookAt(210, 0, -400);
  eye.updateMatrixWorld();
  view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
  assert.equal(road.intersectsFrustum(view), true);
});

test('the light uses its own planes and keeps geometry grazing the boundary', () => {
  const sun = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 2000);
  const view = new THREE.Frustum().setFromProjectionMatrix(sun.projectionMatrix);
  assert.equal(batch(93, -20).intersectsFrustum(view), true);
  assert.equal(batch(93.5, -20).intersectsFrustum(view), true);
  assert.equal(batch(100, -20).intersectsFrustum(view), false);
  assert.equal(batch(-110, -20).intersectsFrustum(view), true);
});
