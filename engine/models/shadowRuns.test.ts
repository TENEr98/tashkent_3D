import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Many } from './many.ts';

test('shadow runs preserve order, zero scales, changes of size and moving instances', () => {
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const many = new Many([{ geometry, material: new THREE.MeshBasicMaterial(), whole: true }], 4);
  new THREE.Scene().add(many);
  many.position.set(-10, 0, -100);
  many.castShadow = true;
  const place = (i: number, x: number, scale: number) => many.setMatrixAt(i, new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(x, 0, 0));
  place(0, 20, 1);
  place(1, 30, 0);
  place(2, 44, 3);
  place(3, 60, 1);
  many.settle();
  const shade = many.children.find(m => m.castShadow) as THREE.InstancedMesh;
  const draw = (width: number) => {
    const camera = new THREE.OrthographicCamera(-width, width, 100, -100, 1, 500);
    const visible = shade.intersectsFrustum(new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix));
    assert.equal(visible, shade.count > 0);
    return Array.from({ length: shade.count }, (_, i) => shade.instanceMatrix.array[i * 16 + 12]);
  };
  draw(100);
  draw(100);
  assert.deepEqual(draw(100), [20, 44, 60]);
  assert.deepEqual(draw(30), [20, 44]);
  assert.deepEqual(draw(2), []);
  place(2, 44, 1);
  many.instanceMatrix.needsUpdate = true;
  many.settle();
  assert.deepEqual(draw(30), [20]);
  place(1, 30, 1);
  many.spread();
  assert.deepEqual(draw(30), [20, 30]);
});
