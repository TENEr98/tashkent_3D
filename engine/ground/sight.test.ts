import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Kind } from '../types.ts';
import { buildingGeometry } from './geometry.ts';
import { KINDS, modelOf } from './planting.ts';
import { between, leafy, rising, walled } from './sight.ts';

const corner = [1000, -2000] as const;
const at = (x: number, y: number, z: number) => ({ x: 1000 + x, y, z: -2000 + z });
/** Thirty metres square and nine high, with a courtyard in the middle; and a tower part that begins at twenty metres. */
const yard = { p: [0, 0, 300, 0, 300, 300, 0, 300], o: [[100, 100, 200, 100, 200, 200, 100, 200]], h: 90, k: Kind.block };
const upper = { p: [500, 0, 600, 0, 600, 100, 500, 100], m: 200, h: 400, k: Kind.tower };
/** An elm as it was modelled. */
const elm = (x: number, z: number) => ({ spots: Float32Array.of(x, z, 1, 1), looks: Uint8Array.of(0, KINDS.indexOf('elm') * 3, 0, 0) });
const hidden = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => walled([yard, upper], corner, a, b);

test('a house hides what is behind it, not what is beside, above or in its courtyard', () => {
  assert.equal(hidden(at(-10, 2, 15), at(40, 2, 15)), true, 'through it');
  assert.equal(hidden(at(-10, 2, -5), at(40, 2, -5)), false, 'along it');
  assert.equal(hidden(at(-10, 12, 15), at(40, 12, 15)), false, 'over the roof');
  assert.equal(hidden(at(-10, 30, 15), at(40, 2, 15)), true, 'down through the roof');
  assert.equal(hidden(at(11, 2, 15), at(19, 2, 15)), false, 'across the courtyard');
  assert.equal(hidden(at(15, 2, 15), at(15, 60, 15)), false, 'straight up out of the courtyard');
  assert.equal(hidden(at(5, 2, 15), at(5, 2, 15)), true, 'a camera inside the wall');
  assert.equal(hidden(at(5, 9.5, 15), at(5, 9.5, 15)), false, 'a camera on the roof');
});
test('one sees under what begins high above the ground, and not through it', () => {
  assert.equal(hidden(at(45, 2, 5), at(65, 2, 5)), false);
  assert.equal(hidden(at(45, 30, 5), at(65, 30, 5)), true);
});
test('a tree hides with its crown, not with its trunk', () => {
  const trees = elm(10, 10);
  const { height } = modelOf(trees.looks[1]);
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 10), at(20, height * 0.6, 10)), true);
  assert.equal(leafy(trees, corner, at(0, 1, 10), at(20, 1, 10)), false, 'under it');
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 16), at(20, height * 0.6, 16)), false, 'past it');
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 10), at(5, height * 0.6, 10)), false, 'before it');
});
test('a house with four slopes hides as much as is drawn of it', () => {
  const house = { p: [0, 0, 200, 0, 200, 100, 0, 100], h: 37, k: Kind.house };
  const { geometry } = buildingGeometry([house]);
  const roof = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const drawn = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => {
    const [from, to] = [a, b].map(({ x, y, z }) => new THREE.Vector3(x - 1000, y, z + 2000));
    return new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to)).intersectObject(roof).length > 0;
  };
  let hits = 0;
  for (const y of [3.5, 4.2, 4.9, 5.6, 6.3, 6.7]) for (const x of [0.4, 2, 5, 10, 18]) for (const rise of [-1.5, 0, 1.5]) {
    const [a, b] = [at(x, y, -5), at(x + 0.3, y + rise, 15)];
    assert.equal(walled([house], corner, a, b), drawn(a, b), `over ${x} at ${y}, rising ${rise}`);
    hits += Number(drawn(a, b));
  }
  assert.ok(hits > 20 && hits < 70, `${hits}`);
});
test('what stands in the way is told by its name', () => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 10).translate(1070, 5, -1950), new THREE.MeshBasicMaterial());
  const see = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => between([{ corner, houses: [yard], trees: elm(10, 50) }], [[rising({ p: [10_300, -19_600, 10_400, -19_600, 10_400, -19_400, 10_300, -19_400], floors: 10, done: 0.5 })]], [wall], a, b);
  assert.equal(see(at(-10, 2, 15), at(40, 2, 15)), 'house');
  assert.equal(see(at(-10, 4, 50), at(20, 4, 50)), 'tree');
  assert.equal(see(at(20, 4, 50), at(50, 4, 50)), 'site');
  assert.equal(see(at(20, 17, 50), at(50, 17, 50)), null, 'half built, half as high');
  assert.equal(see(at(60, 4, 50), at(80, 4, 50)), 'place');
  assert.equal(see(at(80, 4, 50), at(60, 4, 50)), 'place', 'from both sides');
  assert.equal(see(at(60, 11, 50), at(80, 11, 50)), null, 'over it');
  assert.equal(see(at(60, 4, 50), at(60, -1, 50)), 'ground');
  const later = [{ corner, houses: [{ ...yard, y: 1995 }], trees: null }];
  assert.deepEqual([10, 15].map(years => between(later, [], [], at(-10, 2, 15), at(40, 2, 15), years)), [null, 'house'], 'in 1990 it was not there yet');
});
test('lines through a famous place meet the same walls as three.js finds', () => {
  const shape = new THREE.Mesh(new THREE.TorusKnotGeometry(20, 5, 60, 8).translate(5, 20, -7), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const place = new THREE.Group().add(shape);
  place.position.set(300, 0, 200);
  place.updateMatrixWorld(true);
  let seed = 1;
  const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spot = () => new THREE.Vector3(270 + luck() * 70, luck() * 45, 155 + luck() * 70);
  let hits = 0;
  for (let i = 0; i < 400; i++) {
    const [a, b] = [spot(), spot()];
    const hit = new THREE.Raycaster(a, b.clone().sub(a).normalize(), 0, a.distanceTo(b)).intersectObject(place).length > 0;
    assert.equal(between([], [], [place], a, b) === 'place', hit, `${a.toArray()} to ${b.toArray()}`);
    hits += Number(hit);
  }
  assert.ok(hits > 100 && hits < 350, `${hits}`);
});
