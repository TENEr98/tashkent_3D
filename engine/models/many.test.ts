import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { lighten } from './lighten.ts';
import { copyFor, ERRORS, learn, lookFrom, Many, shapeOf, standing } from './many.ts';
import { car } from './models.ts';

const shape = car();
const places = shape.getAttribute('position').clone();
let starts: number[];
before(async () => {
  learn(shape, await lighten(shapeOf(shape)));
  starts = shape.userData.starts;
});
const scene = new THREE.Scene();
/** A camera on the ground at the middle of the city that looks east through a lens of so many millimetres. */
const look = (lens: number, height = 900) => {
  const camera = new THREE.PerspectiveCamera((Math.atan(12 / lens) * 360) / Math.PI, 1.5);
  camera.lookAt(1, 0, 0);
  lookFrom(scene, camera, height);
  return 1.4 / (camera.projectionMatrix.elements[5] * height);
};
const cars = (count: number, x: (i: number) => number) => {
  const many = new Many([{ geometry: shape, material: new THREE.MeshBasicMaterial() }], count);
  for (let i = 0; i < count; i++) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x(i), 0, 0));
  return many;
};
const drawn = (many: Many) => (many.children as THREE.InstancedMesh[]).filter(mesh => mesh.visible).map(({ count, geometry }) => [count, geometry.drawRange.count / 3]);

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
  const slack = look(28.97); // as visitors see: 45 degrees
  const usual = copyFor(500, slack);
  assert.ok(copyFor(5, slack) === 0 && usual > copyFor(50, slack) && copyFor(5000, slack) === ERRORS.length - 1);
  const through = copyFor(500, look(200));
  assert.ok(ERRORS[through] <= 0.03 && through < usual, 'half a kilometre away a long lens shows the handles of the doors');
  assert.ok(copyFor(500, look(28.97, 9000)) < usual, 'on a larger screen more is seen');
});

test('everybody is drawn once, the near ones in full, and what is smaller than a point is not drawn', () => {
  look(28.97);
  const many = cars(62, i => [6, 9000][i] ?? 1000 + i);
  new THREE.Scene().add(many);
  many.spread();
  assert.deepEqual(drawn(many), [[62, starts[1] / 3]], 'in a scene nobody looks at');
  scene.add(many);
  many.spread();
  const [near, far] = drawn(many);
  assert.deepEqual([near[0], far[0]], [1, 60]);
  assert.ok(near[1] === starts[1] / 3 && far[1] < near[1] / 3, `${near[1]} and ${far[1]} triangles`);
  const place = new THREE.Matrix4();
  (many.children[1] as THREE.InstancedMesh).getMatrixAt(59, place);
  assert.equal(place.elements[12], 1061);
  // Two lighter cars do not pay for a command of their own.
  many.count = 4;
  many.spread();
  assert.deepEqual(drawn(many), [[3, starts[1] / 3]]);
});

test('nobody is drawn behind the viewer, but shadows fall from there', () => {
  look(28.97);
  const many = cars(40, i => i * 20 - 400);
  many.castShadow = true;
  scene.add(many);
  assert.ok(many.sees(50, 0, 0) && many.sees(-10, 0, 0) && !many.sees(-80, 0, 0) && !many.sees(50, 0, 90));
  many.settle();
  const seen = drawn(many).slice(0, -1).reduce((sum, [count]) => sum + count, 0);
  assert.ok(seen >= 19 && seen <= 22, `${seen} of 40`);
  // A light from above, over the hundred metres around the viewer.
  const sun = new THREE.OrthographicCamera(-50, 50, 50, -50, 1, 200);
  sun.position.y = 100;
  sun.lookAt(0, 0, 0);
  sun.updateMatrixWorld();
  const box = (shift: number) => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse).multiply(new THREE.Matrix4().makeTranslation(shift, 0, 0)));
  const shade = many.children.at(-1) as THREE.InstancedMesh;
  for (const first of [0, 1]) assert.ok(shade.intersectsFrustum(box(first)) && shade.count === 40, 'the first frame draws both maps, and everybody is in both');
  assert.ok(shade.intersectsFrustum(box(0)) && shade.count >= 5 && shade.count <= 7, `${shade.count} shadows`);
  assert.ok(!shade.intersectsFrustum(box(5000)), 'nobody is there');
  assert.ok(!shade.intersectsFrustum(new THREE.Frustum().setFromProjectionMatrix(new THREE.PerspectiveCamera().projectionMatrix)), 'the viewer does not see what is only for shadows');
});

test('whichever way the viewer goes, nobody in the picture is missing', () => {
  const luck = new THREE.Vector3();
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5;
  const many = standing([{ geometry: shape, material: new THREE.MeshBasicMaterial() }], Array.from({ length: 400 }, () => new THREE.Matrix4().makeTranslation(random() * 4000, 0, random() * 4000)), 2500);
  scene.add(many);
  const camera = new THREE.PerspectiveCamera(45, 1.5);
  camera.position.set(-6000, 120, 0);
  const view = new THREE.Frustum();
  const [place, ball] = [new THREE.Matrix4(), new THREE.Sphere(new THREE.Vector3(), 2)];
  let met = 0;
  for (let i = 0; i < 600; i++) {
    // Comes from far away, then flies about, down to the street and up again, turning and changing the window.
    const there = i < 150;
    camera.position.add(luck.set(there ? 34 : 3 + random() * 2, there ? 0 : Math.sin(i / 40) * 2.5, random() * 2));
    camera.lookAt(camera.position.x + (there ? 1 : Math.cos(i / 90)), camera.position.y - 0.3, camera.position.z + (there ? 0 : Math.sin(i / 70)));
    camera.aspect = there || i % 20 < 10 ? 1.5 : 0.6;
    lookFrom(scene, camera, 900);
    many.settle(camera.position);
    const drawn = new Set((many.children as THREE.InstancedMesh[]).filter(mesh => mesh.visible && !mesh.castShadow).flatMap(mesh => Array.from({ length: mesh.count }, (_, k) => (mesh.getMatrixAt(k, place), place.elements[12]))));
    view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let k = 0; k < many.count; k++) {
      many.getMatrixAt(k, place);
      ball.center.setFromMatrixPosition(place);
      if (!view.intersectsSphere(ball) || ball.center.distanceTo(camera.position) > 2000) continue;
      met++;
      assert.ok(drawn.has(place.elements[12]), `step ${i}: somebody ${ball.center.distanceTo(camera.position).toFixed(0)} m away is missing`);
    }
  }
  assert.ok(met > 2000, `only ${met} were met`);
});

test('a moving fleet uses the costs of its current parts as soon as lighter copies arrive', () => {
  look(28.97);
  const material = new THREE.MeshBasicMaterial();
  const many = cars(62, i => i ? 1000 + i : 6);
  scene.add(many);
  many.spread();
  const split = drawn(many);
  assert.equal(split.length, 2);
  many.count = 2;
  many.spread();
  assert.deepEqual(drawn(many), [[2, starts[1] / 3]]);
  many.count = 62;
  many.spread();
  assert.deepEqual(drawn(many), split);

  const pending = shape.clone();
  delete pending.userData.starts;
  pending.userData.asked = true;
  many.parts = [{ geometry: pending, material }];
  many.spread();
  assert.deepEqual(drawn(many).map(([count]) => count), [62]);
  learn(pending, { index: new Uint32Array(shape.index!.array), starts });
  many.spread();
  assert.deepEqual(drawn(many), split);
});
