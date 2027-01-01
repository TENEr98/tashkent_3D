import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Kind } from '../types.ts';
import { areaGeometry, buildingGeometry } from './geometry.ts';
import { WallCover } from './wallCover.ts';

test('ground must be fully behind a present, front-facing opaque facade', () => {
  const cover = new WallCover();
  const eye = new THREE.PerspectiveCamera(90, 2, 0.25, 5000);
  eye.position.set(1050, 2, 100);
  const cell = new THREE.Group();
  cell.position.x = 1000;
  const { geometry, facades } = buildingGeometry([{ p: [300, 700, 700, 700, 700, 900, 300, 900], h: 90, k: Kind.block, y: 2020 }]);
  const wall = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  wall.userData.facades = facades;
  cell.add(wall);
  cell.updateMatrixWorld();
  const view = new THREE.Frustum();
  const update = (year = 50) => {
    cover.update(eye, cell, year);
    view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
  };
  const ground = (right: number, back: number) => {
    const mesh = new THREE.Mesh(areaGeometry([{ k: 'green', p: [450, 0, right, 0, right, back, 450, back] }]));
    cell.add(mesh);
    mesh.updateWorldMatrix(true, false);
    cover.ground(mesh, 1000, 0);
    return mesh;
  };
  const road = ground(550, 500);
  update();
  assert.ok(view.intersectsObject(road));
  assert.equal(road.intersectsFrustum(view), false);
  assert.ok(ground(1800, 500).intersectsFrustum(view)); // protrudes at one corner
  assert.ok(ground(550, 950).intersectsFrustum(view)); // reaches in front
  for (const x of [1045, 1055]) for (const z of [0, 50]) {
    const ray = new THREE.Raycaster(eye.position, new THREE.Vector3(x, 0, z).sub(eye.position).normalize());
    assert.ok(ray.intersectObject(wall).length > 0);
  }
  update(30);
  assert.ok(road.intersectsFrustum(view));
  wall.material.transparent = true;
  update();
  assert.ok(road.intersectsFrustum(view));
  wall.material.transparent = false;
  geometry.getAttribute('year').array.fill(255);
  update();
  assert.ok(road.intersectsFrustum(view));
});
