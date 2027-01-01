import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Matrix4, Mesh, Scene, Vector3 } from 'three';
import { stationary } from './stationary.ts';

test('a fixed square keeps its world matrix while a moving child and later additions still update', () => {
  const scene = stationary(new Scene());
  const block = new Group();
  block.position.set(-2000, 0, 1000);
  const road = stationary(new Mesh());
  const car = new Group();
  scene.add(stationary(block).add(road, car));
  const position = (m: Matrix4) => new Vector3().setFromMatrixPosition(m).toArray();
  scene.updateMatrixWorld();
  assert.deepEqual(position(road.matrixWorld), [-2000, 0, 1000]);

  let products = 0;
  const multiply = road.matrixWorld.multiplyMatrices.bind(road.matrixWorld);
  road.matrixWorld.multiplyMatrices = (a, b) => { products++; return multiply(a, b); };
  car.position.set(25, 1, 5);
  const detail = new Mesh();
  detail.position.set(0, 12, 30);
  block.add(stationary(detail));
  scene.updateMatrixWorld();
  assert.equal(products, 0);
  assert.deepEqual(position(car.matrixWorld), [-1975, 1, 1005]);
  assert.deepEqual(position(detail.matrixWorld), [-2000, 12, 1030]);

  block.position.x += 1000;
  block.updateMatrix();
  scene.updateMatrixWorld();
  assert.equal(products, 1);
  assert.deepEqual(position(road.matrixWorld), [-1000, 0, 1000]);
});
