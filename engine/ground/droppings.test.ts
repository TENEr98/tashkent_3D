import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { open as openCity } from '../city.ts';
import { tashkent } from '../../tashkent/index.ts';
import { CARS } from '../../tashkent/cars.ts';
import { type Around, Droppings, PLACES, seedOf, spotsOf, topsOf } from './droppings.ts';
import { type Cell, cellOrigin } from '../types.ts';

openCity(tashkent);
const city = new URL('../../public/city/', import.meta.url);

test('a third to a half of the cars under trees are marked, few in the open, always the same ones', () => {
  // Five real squares of the city, those with the largest files among the squares of the centre.
  const keys = readdirSync(city).filter(f => /^-?[0-4]_-?[0-4]\.json$/.test(f)).sort((a, b) => statSync(new URL(b, city)).size - statSync(new URL(a, city)).size).slice(0, 5);
  const marked = [0, 0];
  const all = [0, 0];
  for (const file of keys) {
    const { parked, trees } = JSON.parse(readFileSync(new URL(file, city), 'utf8')) as Cell;
    const [ox, oz] = cellOrigin(file.slice(0, -5));
    for (let i = 0; i < parked.length / 3; i++) {
      const under = trees.some((_, t) => t % 2 === 0 && Math.hypot(trees[t] - parked[i * 3], trees[t + 1] - parked[i * 3 + 1]) < 50);
      const seed = seedOf(ox + parked[i * 3] / 10, oz + parked[i * 3 + 1] / 10);
      assert.deepEqual(spotsOf(seed, under), spotsOf(seed, under));
      all[+under]++;
      if (spotsOf(seed, under).length) marked[+under]++;
    }
  }
  const [open, under] = marked.map((n, i) => n / all[i]);
  assert.ok(all[0] > 100 && all[1] > 100, `${all}`);
  assert.ok(under > 0.35 && under < 0.5, `under trees ${under}`);
  assert.ok(open > 0.05 && open < 0.12, `in the open ${open}`);
});

/** The triangles of a model, fitted as loadModel in assets.ts fits them. */
function triangles(name: string, length: number) {
  const glb = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const size = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + size).toString());
  const data = new DataView(glb.buffer, glb.byteOffset + 28 + size);
  const read = (number: number) => {
    const a = json.accessors[number];
    const view = json.bufferViews[a.bufferView];
    const [bytes, get] = ({ 5121: [1, 'getUint8'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] } as const)[a.componentType as 5126];
    const width = a.type === 'VEC3' ? 3 : 1;
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count * width }, (_, i) => data[get](start + Math.floor(i / width) * (view.byteStride ?? width * bytes) + (i % width) * bytes, true));
  };
  const points: THREE.Vector3[] = [];
  for (const node of json.nodes) {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...(node.translation ?? [0, 0, 0]) as [number, number, number]), new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1]) as [number, number, number, number]), new THREE.Vector3(...(node.scale ?? [1, 1, 1]) as [number, number, number]));
    for (const p of json.meshes[node.mesh].primitives) {
      if (/^(Rack|Visors|Shades)$/.test(json.materials[p.material].name)) continue;
      const position = read(p.attributes.POSITION);
      for (const i of read(p.indices)) points.push(new THREE.Vector3().fromArray(position, i * 3).applyMatrix4(place));
    }
  }
  const box = new THREE.Box3().setFromPoints(points);
  const centre = box.getCenter(new THREE.Vector3());
  return points.flatMap(p => p.sub(new THREE.Vector3(centre.x, box.min.y, centre.z)).multiplyScalar(length / (box.max.x - box.min.x)).toArray());
}

/** The same as the page gives: one shape for each material. */
const model = (name: string, length: number) => [{ geometry: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(triangles(name, length), 3)), material: new THREE.Material() }];
/** The highest point of a soup of triangles straight above a place, found the slow way. */
function highest(p: ArrayLike<number>, x: number, z: number) {
  const ray = new THREE.Ray(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)), [a, b, c, hit] = Array.from({ length: 4 }, () => new THREE.Vector3());
  let best = 0;
  for (let i = 0; i < p.length; i += 9) if (ray.intersectTriangle(a.fromArray(p, i), b.fromArray(p, i + 3), c.fromArray(p, i + 6), false, hit)) best = Math.max(best, hit.y);
  return best;
}

test('marks lie on the bonnet, glass, roof and tail of three bodies: neither over the surface nor under it', () => {
  for (const name of ['cobalt', 'damas', 'matiz']) {
    const { size } = CARS.find(c => c.model === name)!, parts = model(name, size[0]), p = parts[0].geometry.getAttribute('position').array;
    const began = performance.now(), tops = topsOf(parts, size), ms = performance.now() - began;
    const zones = new Set<number>();
    const off: number[] = [];
    tops.forEach((hit, place) => {
      if (!hit) return;
      zones.add(PLACES[place][0] > 0.25 ? 0 : PLACES[place][0] > 0.05 ? 1 : PLACES[place][0] > -0.3 ? 2 : 3);
      // The corners of a mark of the middle size, as it is tilted.
      for (const [dx, dz] of [[0, 0], [0.03, 0.03], [-0.03, 0.03], [0.03, -0.03], [-0.03, -0.03]]) {
        const y = hit.y - (hit.nx * dx + hit.nz * dz) / hit.ny;
        off.push(Math.abs(y - highest(p, hit.x + dx, hit.z + dz)) * hit.ny);
      }
    });
    const found = tops.filter(t => t).length;
    console.log(`${name}: ${found} places of ${PLACES.length}, ${zones.size} zones, ${off.filter(v => v > 0.008).length} of ${off.length} points more than 8 mm off, at most ${(Math.max(...off) * 1000).toFixed(0)}, measured in ${ms.toFixed(1)} ms`);
    // A corner may hang over the gap between a door and the roof.
    assert.ok(off.filter(v => v > 0.008).length <= off.length * 0.02 && Math.max(...off) < 0.02 && found >= 14 && zones.size >= 3, name);
  }
});

test('an hour of rain washes everything off, and once in a minute or two a bird marks the car under it', () => {
  const droppings = new Droppings(() => 0.5);
  const mesh = droppings.group.children[0] as THREE.InstancedMesh;
  const camera = new THREE.PerspectiveCamera();
  camera.position.y = 2;
  for (const { model: name, size } of CARS) droppings.learn(name, [{ geometry: new THREE.BoxGeometry(size[0], size[1], size[2]).translate(0, size[1] / 2, 0).toNonIndexed(), material: new THREE.Material() }]);
  const cars = Array.from({ length: 30 }, (_, i) => ({ number: i, x: i, z: 0, heading: Math.PI / 2 }));
  const around: Around = { x: 0, z: 0, cars, light: false, own: null, birds: [], rain: 0, clock: 0, shaded: () => true };
  droppings.update(0, around, camera);
  const seeded = mesh.count;
  assert.ok(seeded > 10);
  // Over the first car: it flies along +x and lands 3 m/s further.
  const bird = { x: -3 * Math.sqrt(40 / 9.8), y: 20, z: 0, heading: 0, size: 1 };
  const fell: number[] = [];
  let before = seeded;
  for (let t = 0; t < 900_000; t += 500) {
    droppings.update(t, { ...around, birds: [bird] }, camera);
    if (mesh.count > before) fell.push(t);
    before = mesh.count;
  }
  // While it falls it is drawn as well, so every time is seen once, when it is let go.
  assert.ok(fell.length >= 900 / 125 && fell.length <= 900 / 60, `${fell.length} times in a quarter of an hour`);
  assert.ok(droppings.group.children.length <= 2, 'two commands to draw at most');
  const all = mesh.count;
  droppings.update(900_500, { ...around, rain: 1, clock: 10 }, camera);
  droppings.update(901_000, { ...around, rain: 1, clock: 1810 }, camera);
  assert.equal(mesh.count, all, 'half an hour is not enough');
  droppings.update(902_000, { ...around, rain: 1, clock: 3620 }, camera);
  assert.equal(mesh.count, 0);
  camera.position.y = 100;
  droppings.update(903_000, around, camera);
  assert.equal(mesh.count, 0);
});
