import * as THREE from 'three';
import { Floor } from './floor.ts';

// A station that comes as a file of its own, frontend/public/models/metro/stations/<name>.glb. Metres, x along the platform, its floor at y = 0, the first track where z > 0.
//   hall       all that stands still and is not repeated
//   up_1, up_2 the halls upstairs, where x grows and at the other end: they are drawn when the visitor is near
//   bay        one piece of the hall; in its extras `step`, metres, and `count`, and `half` the hall when it goes on beyond them
//   walk       a plain floor that is not seen, with stairs and vestibules; post_* are the things in the way
//   exit_1 …   where one leaves for the street, numbered as the entrances on the map
//   train_1, train_2   the middle of a train that stands there, on the rails
//   board_*    places for signs and maps, looking along their z; lamp_*  places of lamps

export const MATERIALS = ['Stone', 'Relief', 'Plaster', 'Metal', 'Glass', 'Glow'];
const NODES = /^(hall|bay|up_[12]|walk|post_\w+|exit_\d|train_[12]|board_\w+|lamp_\w+)$/;
/** What a station may weigh: triangles that are drawn at once, with one of the halls upstairs, and megabytes. */
export const LIMITS = { triangles: 200_000, megabytes: 3 };
/** Side of the squares in which the floor is looked over, metres, and the largest hole that is taken for a mistake, square metres. */
const [GRID, HOLE] = [0.3, 6];

export interface StationModel {
  hall: THREE.Object3D | null;
  /** Upstairs: where x grows, and at the other end. */
  ups: (THREE.Object3D | null)[];
  bay: { object: THREE.Object3D; step: number; count: number; half: number } | null;
  floor: Floor;
  exits: { number: number; at: THREE.Vector3 }[];
  /** On the rails, and which way the train looks: 1 along x, -1 against it. */
  trains: { at: THREE.Vector3; way: 1 | -1 }[];
  boards: THREE.Object3D[];
  lamps: THREE.Vector3[];
  triangles: number;
  /** What is wrong with the file, in words; nobody should see such a station. */
  faults: string[];
}

/** One shape of everything in a node, where it stands, without an index. */
function soup(node: THREE.Object3D) {
  const points: number[] = [], p = new THREE.Vector3();
  node.updateWorldMatrix(true, true);
  node.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry;
    for (let i = 0; i < (index ?? position).count; i++) points.push(...p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld).toArray());
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
}
const middle = (node: THREE.Object3D) => node.getWorldPosition(new THREE.Vector3());

/** Finds the parts of a station in its file and looks it over. `walked`: also step by step, a second's work for a phone; what our tests have walked over already need not be walked again by every visitor. */
export function readStation(scene: THREE.Object3D, bytes = 0, walked = true): StationModel {
  scene.updateMatrixWorld(true);
  const faults: string[] = [];
  // Some programs wrap everything into one more node.
  let root = scene;
  while (root.children.length === 1 && !NODES.test(root.children[0].name)) root = root.children[0];
  const named = (test: RegExp) => root.children.filter(o => test.test(o.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  for (const { name } of root.children) if (!NODES.test(name)) faults.push(`незнакомый узел «${name}»`);
  const [hall, bayNode, walk, ...ups] = [/^hall$/, /^bay$/, /^walk$/, /^up_1$/, /^up_2$/].map(t => named(t)[0] ?? null);
  if (!hall && !bayNode) faults.push('нет ни hall, ни bay');
  const { step, count, half } = (bayNode?.userData ?? {}) as { step?: number; count?: number; half?: number };
  if (bayNode && !(Number(step) > 0 && Number(count) >= 1)) faults.push('у bay в extras нужны step и count');

  const weights = [0, 0, 0];
  for (const [node, times, which] of [[hall, 1, 0], [bayNode, Number(count) || 1, 0], [ups[0], 1, 1], [ups[1], 1, 2]] as const) node?.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    weights[which] += ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * times;
    for (const { name } of [o.material].flat() as THREE.Material[]) if (!MATERIALS.includes(name) && !faults.includes(`незнакомый материал «${name}»`)) faults.push(`незнакомый материал «${name}»`);
  });
  const triangles = weights[0] + Math.max(weights[1], weights[2]);
  if (triangles > LIMITS.triangles) faults.push(`треугольников ${Math.round(triangles / 1000)} тысяч, можно ${LIMITS.triangles / 1000}`);
  if (bytes > LIMITS.megabytes * 2 ** 20) faults.push(`файл ${(bytes / 2 ** 20).toFixed(1)} МБ, можно ${LIMITS.megabytes}`);

  const floor = new Floor(walk ? soup(walk) : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)), named(/^post_/).map(o => new THREE.Box3().setFromObject(o, true)));
  const exits = named(/^exit_/).map(o => ({ number: Number(o.name.slice(5)), at: middle(o) }));
  const trains = named(/^train_/).map(o => ({ at: middle(o), way: (new THREE.Vector3(1, 0, 0).transformDirection(o.matrixWorld).x < 0 ? -1 : 1) as 1 | -1 }));
  if (!walk) faults.push('нет walk: ходить не по чему');
  if (!exits.length) faults.push('нет ни одного exit');
  if (trains.length !== 2) faults.push(`поездов ${trains.length}, нужны train_1 и train_2`);
  if (walk && walked) faults.push(...holes(floor), ...lost(floor, exits, trains));
  return { hall, ups, bay: bayNode && { object: bayNode, step: Number(step), count: Number(count), half: half ?? (Number(step) * Number(count)) / 2 }, floor, exits, trains, boards: named(/^board_/), lamps: named(/^lamp_/).map(middle), triangles, faults };
}

const key = (i: number, j: number) => `${i},${j}`;
/** Small gaps with floor all around them, where nothing stands: a visitor would stop at nothing. Between two platforms the gap is large and is meant. */
function holes(floor: Floor) {
  const { min, max } = floor.box, [w, d] = [Math.ceil((max.x - min.x) / GRID) + 2, Math.ceil((max.z - min.z) / GRID) + 2];
  const at = (i: number, j: number) => [min.x + (i - 0.5) * GRID, min.z + (j - 0.5) * GRID] as const;
  const seen = new Set<string>(), found: string[] = [];
  const empty = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < d && !seen.has(key(i, j)) && !floor.levels(...at(i, j)).length;
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    if (!empty(i, j)) continue;
    const gap = [[i, j]];
    seen.add(key(i, j));
    let [edge, filled] = [false, false];
    for (const [a, b] of gap) {
      edge ||= !a || !b || a === w - 1 || b === d - 1;
      filled ||= floor.blocked(...at(a, b), 0);
      for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (empty(x, y)) {
        seen.add(key(x, y));
        gap.push([x, y]);
      }
    }
    const [x, z] = at(i, j);
    if (!edge && !filled && gap.length * GRID ** 2 <= HOLE) found.push(`дыра в полу у x ${x.toFixed(1)}, z ${z.toFixed(1)}`);
  }
  return found;
}
/** From every exit one has to get to both trains on foot, a shoulder's width from walls and edges. */
function lost(floor: Floor, exits: StationModel['exits'], trains: StationModel['trains']) {
  const found: string[] = [];
  for (const { number, at } of exits) {
    const start = floor.stand(at.x, at.z, at.y + 0.1);
    if (start === null) {
      found.push(`на выходе ${number} нельзя стоять`);
      continue;
    }
    const seen = new Map<string, number>([[key(0, 0), start]]), way: [number, number, number][] = [[0, 0, start]];
    const missing = new Set(trains.map((_, n) => n));
    for (const [i, j, y] of way) {
      const [x, z] = [at.x + i * GRID, at.z + j * GRID];
      // By the edge of the platform, next to one of the cars.
      for (const n of missing) if (Math.abs(z - trains[n].at.z) < 3 && Math.abs(x - trains[n].at.x) < 40 && Math.abs(y - trains[n].at.y) < 2.5) missing.delete(n);
      if (!missing.size) break;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const next = floor.stand(at.x + a * GRID, at.z + b * GRID, y), id = `${key(a, b)},${Math.round((next ?? 0) / 1.5)}`;
        if (next === null || seen.has(id)) continue;
        seen.set(id, next);
        way.push([a, b, next]);
      }
    }
    for (const n of missing) found.push(`от выхода ${number} не дойти до поезда ${n + 1}`);
  }
  return found;
}
