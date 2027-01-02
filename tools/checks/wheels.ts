// Where the wheels of a car model are: node tools/checks/wheels.ts [cobalt nexia ...] prints its axles for engine/models/axles.ts.
// A wheel is made of separate pieces that are round from the side, thin, and stand on the ground.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { SOURCES, sourceOf } from '../../engine/models/assets.ts';
import type { Axle } from '../../engine/models/axles.ts';
import { sceneOf } from './glb.ts';

export const fileOf = (name: string) => new URL(`../../frontend/public/models/${sourceOf(name)!.folder}/${name}.glb`, import.meta.url);

/** Corners of every triangle of a model as loadModel() stands it: x ahead, y up from the ground, metres. */
export function standing(name: string) {
  const source = sourceOf(name)!, { scene } = sceneOf(fileOf(name));
  scene.rotation.y = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2 }[source.front] + THREE.MathUtils.degToRad(source.askew ?? 0);
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3()), scale = source.length! / size.x;
  const fit = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z - (source.aside ?? 0) / scale));
  const points: number[] = [], p = new THREE.Vector3();
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh) || source.skip?.includes((o.material as THREE.Material).name)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry, place = new THREE.Matrix4().multiplyMatrices(fit, o.matrixWorld);
    for (let i = 0; i < (index ?? position).count; i++) points.push(...p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(place).toArray());
  });
  return points;
}
/** Pieces that do not touch each other, as lists of points. */
function pieces(points: number[]) {
  const owner = Array.from({ length: points.length / 9 }, (_, i) => i), at = new Map<string, number>();
  const find = (i: number) => { while (owner[i] !== i) i = owner[i] = owner[owner[i]]; return i; };
  for (let i = 0; i < points.length; i += 3) {
    const key = points.slice(i, i + 3).map(v => Math.round(v * 2000)).join(), t = Math.floor(i / 9), other = at.get(key);
    if (other === undefined) at.set(key, t);
    else owner[find(t)] = find(other);
  }
  const lists = new Map<number, number[]>();
  for (let i = 0; i < points.length; i += 3) {
    const root = find(Math.floor(i / 9));
    (lists.get(root) ?? lists.set(root, []).get(root)!).push(points[i], points[i + 1], points[i + 2]);
  }
  return [...lists.values()];
}
const range = (list: number[], k: number) => { let [low, high] = [Infinity, -Infinity]; for (let i = k; i < list.length; i += 3) [low, high] = [Math.min(low, list[i]), Math.max(high, list[i])]; return [low, high]; };
/** By how many radians a wheel is turned to the right: it is thinnest along its own axle. */
function turnOf(list: number[]) {
  const n = list.length / 3, mean = [0, 2].map(k => list.reduce((sum, v, i) => sum + (i % 3 === k ? v : 0), 0) / n);
  let [xx, xz, zz] = [0, 0, 0];
  for (let i = 0; i < list.length; i += 3) { const [x, z] = [list[i] - mean[0], list[i + 2] - mean[1]]; xx += x * x; xz += x * z; zz += z * z; }
  return 0.5 * Math.atan2(2 * xz, xx - zz);
}
export function axlesOf(name: string): Axle[] {
  const points = standing(name);
  const round = pieces(points).flatMap(list => {
    const [[x0, x1], [y0, y1], [z0, z1]] = [0, 1, 2].map(k => range(list, k)), [r, turn] = [(y1 - y0) / 2, turnOf(list)];
    // Turned towards us a wheel looks narrower, by its thickness wider.
    const long = (x1 - x0) / 2;
    if (!(r > 0.2 && r < 0.63 && long > r * 0.9 && long < r * 1.14 && z1 - z0 < 0.62 && y0 < 0.1) || Math.abs(turn) > 0.7) return [];
    const [a, b] = [Math.abs(z0), Math.abs(z1)].sort((p, q) => p - q);
    // Under the weight of the car some are a little flat below: their true size is seen from front to back.
    const full = Math.abs(turn) < 0.03 && long < r * 1.08 ? Math.max(long, r) : r;
    return [{ x: (x0 + x1) / 2, y: y1 - full, r: full, side: Math.sign(z0 + z1), z: [a, b], turn }];
  }).sort((a, b) => b.r - a.r);
  const axles: { x: number; y: number; r: number; z: number[]; turn: number; sides: Set<number> }[] = [];
  for (const w of round) {
    const near = axles.find(a => Math.abs(a.x - w.x) < a.r);
    if (!near) axles.push({ ...w, sides: new Set([w.side]) });
    else {
      near.sides.add(w.side);
      if (w.r > near.r * 0.9) near.z = [Math.min(near.z[0], w.z[0]), Math.max(near.z[1], w.z[1])];
    }
  }
  const found = axles.filter(a => a.sides.size === 2);
  // Wheels grown together with something else: where the model touches the ground there must be a circle of points.
  const low: [number, number][] = [];
  for (let i = 0; i < points.length; i += 3) if (points[i + 1] < 0.06) low.push([points[i], Math.abs(points[i + 2])]);
  const groups: [number, number][][] = [];
  for (const q of low.sort((a, b) => a[0] - b[0])) { const g = groups.at(-1); if (g && q[0] - g.at(-1)![0] < 0.25) g.push(q); else groups.push([q]); }
  for (const g of groups) {
    const at = (g[0][0] + g.at(-1)![0]) / 2;
    if (g.length < 12 || found.some(a => Math.abs(a.x - at) < a.r)) continue;
    const z = [Math.min(...g.map(q => q[1])), Math.max(...g.map(q => q[1]))];
    let best = { score: 0, x: 0, r: 0 };
    for (let x = at - 0.06; x <= at + 0.06; x += 0.004) for (let r = 0.24; r < 0.6; r += 0.004) {
      const around = new Map<number, number>();
      for (let i = 0; i < points.length; i += 3) {
        const [dx, dy, pz] = [points[i] - x, points[i + 1] - r, Math.abs(points[i + 2])];
        if (pz < z[0] - 0.03 || pz > z[1] + 0.03 || Math.abs(Math.hypot(dx, dy) - r) > 0.004) continue;
        const k = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 24);
        around.set(k, (around.get(k) ?? 0) + 1);
      }
      // All the way round, and not many points in one place.
      const score = [...around.values()].reduce((sum, n) => sum + Math.min(n, 6), 0);
      if (around.size > 15 && score > best.score) best = { score, x, r };
    }
    if (best.score) found.push({ ...best, y: best.r, z: [z[0] - 0.02, z[1] + 0.02], turn: 0, sides: new Set() });
  }
  return found.sort((a, b) => b.x - a.x).map(({ x, y, r, z, turn }) => [x, y, r, z[0], z[1], Math.abs(turn) > 0.026 ? (turn * 180) / Math.PI : 0]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2);
  const list = names.length ? names : Object.keys(SOURCES).filter(n => sourceOf(n)!.folder === 'cars' && existsSync(fileOf(n)));
  for (const name of list) {
    const axles = axlesOf(name);
    console.log(axles.length < 2 ? 'НЕТ ' : '    ', name.padEnd(18), JSON.stringify(axles.map(a => a.map((v, i) => +(v ?? 0).toFixed(i < 5 ? 3 : 1)))));
  }
}
