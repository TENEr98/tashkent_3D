import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { open as openCity } from '../city.ts';
import { tashkent } from '../../tashkent/index.ts';
import { CARS } from '../../tashkent/cars.ts';
import { type Around, Droppings, seedOf, spotsOf, surfaceAt, topOf, underTrees } from './droppings.ts';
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
    underTrees(parked, trees).forEach((under, i) => {
      const seed = seedOf(ox + parked[i * 3] / 10, oz + parked[i * 3 + 1] / 10);
      assert.deepEqual(spotsOf(seed, under), spotsOf(seed, under));
      all[+under]++;
      if (spotsOf(seed, under).length) marked[+under]++;
    });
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

test('marks lie on the bonnet, glass, roof and tail of three bodies', () => {
  for (const name of ['cobalt', 'nexia', 'damas']) {
    const { size } = CARS.find(c => c.model === name)!;
    const model = triangles(name, size[0]);
    for (const ahead of [0.35, 0.3, 0.15, 0, -0.1, -0.2, -0.4]) for (const aside of [0, 0.2]) {
      const hit = surfaceAt(model, ahead * size[0], aside * size[2])!;
      const { y } = topOf(size, ahead, aside);
      assert.ok(Math.abs(y - hit.y) < 0.06, `${name} at ${ahead}, ${aside}: ${y.toFixed(2)}, the model has ${hit.y.toFixed(2)}`);
      assert.ok(hit.ny > 0.4);
    }
  }
});

test('an hour of rain washes everything off, and a bird marks the car under it', () => {
  const droppings = new Droppings();
  const mesh = droppings.group.children[0] as THREE.InstancedMesh;
  const camera = new THREE.PerspectiveCamera();
  camera.position.y = 2;
  const cars = Array.from({ length: 30 }, (_, i) => ({ number: i, x: i, z: 0, heading: Math.PI / 2, under: true }));
  const around: Around = { x: 0, z: 0, cars, light: false, own: null, birds: [], rain: 0, clock: 0, surface: () => null };
  droppings.update(0, around, camera);
  const seeded = mesh.count;
  assert.ok(seeded > 10);
  // Over the first car: it flies along +x and lands 3 m/s further.
  const bird = { x: -3 * Math.sqrt(40 / 9.8), y: 20, z: 0, heading: 0, size: 1 };
  droppings.update(130_000, { ...around, birds: [bird] }, camera);
  droppings.update(135_000, around, camera);
  assert.equal(mesh.count, seeded + 1);
  droppings.update(136_000, { ...around, rain: 1, clock: 10 }, camera);
  droppings.update(137_000, { ...around, rain: 1, clock: 3620 }, camera);
  assert.equal(mesh.count, 0);
  camera.position.y = 100;
  droppings.update(138_000, around, camera);
  assert.equal(mesh.count, 0);
});
