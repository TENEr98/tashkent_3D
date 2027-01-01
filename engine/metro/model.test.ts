import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { readStation } from './model.ts';

const stone = Object.assign(new THREE.MeshStandardMaterial(), { name: 'Stone' });
const node = (name: string, ...children: THREE.Object3D[]) => Object.assign(new THREE.Group(), { name }).add(...children);
const place = (name: string, x: number, y: number, z: number, way = 1) => Object.assign(new THREE.Object3D(), { name }).translateX(x).translateY(y).translateZ(z).rotateY(way > 0 ? 0 : Math.PI);
const box = (x: number, y: number, z: number, w: number, h: number, d: number, material = stone) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), material);
/** A piece of floor from corner to corner; `y1` is its height at x1. */
const floor = (x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = y0) =>
  new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x0, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y1, z0], 3)), stone);
const trains = (track: number) => [place('train_1', 0, -1.1, track), place('train_2', 0, -1.1, -track, -1)];
const bay = () => Object.assign(node('bay', box(0, 2, 0, 0.5, 4, 0.5)), { userData: { step: 6, count: 16 } });
const faults = (...nodes: THREE.Object3D[]) => readStation(new THREE.Scene().add(...nodes)).faults;

/** One platform between the tracks, stairs at both ends up to a hall. */
const island = (...more: THREE.Object3D[]) => [
  node('hall', box(0, -0.1, 0, 100, 0.2, 12)), bay(),
  node('walk', floor(-50, 50, -5.9, 5.9), floor(50, 60, -2, 2, 0, 5), floor(-60, -50, -2, 2, 5, 0), floor(60, 70, -6, 6, 5), floor(-70, -60, -6, 6, 5)),
  ...[-3.4, 3.4].flatMap((z, k) => [-18, 0, 18].map((x, i) => node(`post_${k}${i}`, box(x, 2, z, 0.9, 4, 0.9)))),
  place('exit_1', 69, 5, 0), place('exit_2', -69, 5, 0), ...trains(7.5), ...more,
];

test('stations of every plan are read, and their floors lead from the street to both trains', () => {
  assert.deepEqual(faults(...island()), [], 'an island');
  // Two platforms with the tracks between them: one crosses over the tracks in the halls at the ends.
  const sides = [-1, 1].flatMap(s => [floor(-50, 50, Math.min(s * 3.6, s * 9.3), Math.max(s * 3.6, s * 9.3)), floor(50, 60, s > 0 ? 5 : -8, s > 0 ? 8 : -5, 0, 5)]);
  assert.deepEqual(faults(node('hall', box(0, -0.1, 6, 100, 0.2, 5)), node('walk', ...sides, floor(60, 70, -9, 9, 5)), place('exit_1', 69, 5, 0), ...trains(2)), [], 'two platforms');
  // A platform that bends by eighty centimetres.
  const bent = Array.from({ length: 20 }, (_, i) => floor(-50 + i * 5, -45 + i * 5, -4 + 0.8 * Math.sin((i / 19) * Math.PI), 4 + 0.8 * Math.sin((i / 19) * Math.PI)));
  assert.deepEqual(faults(node('hall', box(0, -0.1, 0, 100, 0.2, 8)), node('walk', ...bent, floor(50, 60, -2, 2, 0, 5)), place('exit_1', 59.5, 4.8, 0), ...trains(6)), [], 'a bend');
  const row = [-20, -10, 0, 10, 20].map((x, i) => node(`post_${i}`, box(x, 2, 0, 1.2, 4, 1.2)));
  assert.deepEqual(faults(node('hall', box(0, -0.1, 0, 100, 0.2, 9)), node('walk', floor(-50, 50, -4.5, 4.5), floor(50, 60, -4, 4, 0, 5)), ...row, place('exit_1', 59.5, 4.8, 2), ...trains(6)), [], 'one row of columns');
});

test('nobody walks through a wall, into a column, over an edge or onto the rails', () => {
  const { floor: f, trains: [first, second] } = readStation(new THREE.Scene().add(...island()));
  assert.equal(f.stand(0, 0, 0), 0);
  assert.equal(f.stand(0, 3.4, 0), null, 'inside a column');
  assert.equal(f.stand(9, 5.8, 0), null, 'over the edge');
  assert.equal(f.stand(9, 7.5, 0), null, 'on the rails');
  assert.ok(Math.abs(f.stand(55, 0, 2.3)! - 2.5) < 0.01, 'half way up the stairs');
  assert.equal(f.stand(65, 0, 0), null, 'the hall upstairs is not reached from below');
  assert.equal(f.stand(65, 0, 5), 5);
  assert.deepEqual([first.way, second.way], [1, -1]);
});

test('the check finds a hole, an unknown name, too much weight and an exit that leads nowhere', () => {
  const broken = (change: (nodes: THREE.Object3D[]) => THREE.Object3D[]) => faults(...change(island())).join('; ');
  const walk = (...pieces: THREE.Object3D[]) => (nodes: THREE.Object3D[]) => nodes.map(n => (n.name === 'walk' ? node('walk', ...pieces) : n));
  const ends = [floor(50, 60, -2, 2, 0, 5), floor(-60, -50, -2, 2, 5, 0), floor(60, 70, -6, 6, 5), floor(-70, -60, -6, 6, 5)];
  assert.match(broken(walk(floor(-50, 10, -5.9, 5.9), floor(11.5, 50, -5.9, 5.9), floor(10, 11.5, -5.9, -1), floor(10, 11.5, 0.5, 5.9), ...ends)), /дыра в полу у x 1[01]/);
  assert.match(broken(walk(floor(-50, 50, -5.9, 5.9), ...ends.slice(1, 2), ...ends.slice(2))), /от выхода 1 не дойти до поезда 1/);
  assert.match(broken(nodes => [...nodes, node('lavochka')]), /незнакомый узел «lavochka»/);
  assert.match(broken(nodes => [...nodes.filter(n => n.name !== 'hall'), node('hall', box(0, 0, 0, 1, 1, 1, Object.assign(new THREE.MeshStandardMaterial(), { name: 'Мрамор' })))]), /незнакомый материал «Мрамор»/);
  const heavy = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 200, 60), stone);
  assert.match(broken(nodes => nodes.map(n => (n.name === 'bay' ? Object.assign(node('bay', heavy), { userData: { step: 6, count: 16 } }) : n))), /треугольников 384 тысяч/);
  assert.match(readStation(new THREE.Scene().add(...island()), 4 * 2 ** 20).faults.join(), /файл 4\.0 МБ/);
  assert.match(broken(nodes => nodes.filter(n => n.name !== 'train_2')), /поездов 1/);
});
