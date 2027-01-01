import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { lighten } from './lighten.ts';
import { copyFor, ERRORS, learn, lookFrom, Many, shapeOf } from './many.ts';
import { car } from './models.ts';

const shape = car();
const places = shape.getAttribute('position').clone();
let starts: number[];
before(async () => {
  learn(shape, await lighten(shapeOf(shape, [1, 1, 1])), [1, 1, 1]);
  starts = shape.userData.starts;
});
/** A camera on the ground at the middle of the city that looks east through a lens of so many millimetres. */
const look = (lens: number, height = 900) => {
  const camera = new THREE.PerspectiveCamera((Math.atan(12 / lens) * 360) / Math.PI, 1.5);
  camera.lookAt(1, 0, 0);
  lookFrom(camera, height);
};

test('the simpler a copy is, the further it strays, but no further than it says', () => {
  const index = shape.index!;
  const triangle = new THREE.Triangle(), [point, near] = [new THREE.Vector3(), new THREE.Vector3()];
  let [triangles, strayed] = [Infinity, 0];
  ERRORS.slice(0, -1).forEach((error, copy) => {
    const count = (starts[copy + 1] - starts[copy]) / 3;
    assert.ok(count < triangles && count > 0, `copy ${copy}: ${count} triangles after ${triangles}`);
    triangles = count;
    let most = 0;
    for (let i = 0; i < places.count; i++) {
      point.fromBufferAttribute(places, i);
      let least = Infinity;
      for (let k = starts[copy]; k < starts[copy + 1]; k += 3) least = Math.min(least, triangle.setFromAttributeAndIndices(places, index.getX(k), index.getX(k + 1), index.getX(k + 2)).closestPointToPoint(point, near).distanceTo(point));
      most = Math.max(most, least);
    }
    assert.ok(most >= strayed - 1e-6 && most <= error * 1.5 + 1e-6, `copy ${copy}: ${most} m, it was to be ${error}`);
    strayed = most;
  });
});

test('a copy is chosen by the points of the screen, not by metres', () => {
  look(28.97); // as visitors see: 45 degrees
  const usual = copyFor(500);
  assert.ok(copyFor(5) === 0 && usual > copyFor(50) && copyFor(5000) === ERRORS.length - 1);
  look(200);
  assert.ok(ERRORS[copyFor(500)] <= 0.03 && copyFor(500) < usual, 'half a kilometre away a long lens shows the handles of the doors');
  look(28.97, 9000);
  assert.ok(copyFor(500) < usual, 'on a larger screen more is seen');
});

test('everybody is drawn once, the near ones in full, and what is smaller than a point is not drawn', () => {
  look(28.97);
  const cars = new Many([{ geometry: shape, material: new THREE.MeshBasicMaterial() }], 62);
  const at = (i: number, x: number) => cars.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0));
  at(0, 6);
  at(1, 9000);
  for (let i = 2; i < 62; i++) at(i, 1000 + i);
  cars.spread();
  const drawn = (cars.children as THREE.InstancedMesh[]).filter(mesh => mesh.visible).map(({ count, geometry }) => [count, geometry.drawRange.count / 3]);
  assert.deepEqual(drawn.map(([count]) => count), [1, 60]);
  assert.ok(drawn[0][1] === (starts[1] - starts[0]) / 3 && drawn[1][1] < drawn[0][1] / 3);
  const place = new THREE.Matrix4();
  (cars.children[1] as THREE.InstancedMesh).getMatrixAt(59, place);
  assert.equal(place.elements[12], 1061);
  // Two lighter cars do not pay for a command of their own.
  cars.count = 4;
  cars.spread();
  assert.deepEqual((cars.children as THREE.InstancedMesh[]).filter(mesh => mesh.visible).map(mesh => mesh.count), [3]);
});

test('nobody is drawn behind the viewer', () => {
  look(28.97);
  const cars = new Many([{ geometry: shape, material: new THREE.MeshBasicMaterial() }], 1);
  assert.ok(cars.sees(50, 0, 0) && cars.sees(-10, 0, 0) && !cars.sees(-80, 0, 0) && !cars.sees(50, 0, 90));
});
