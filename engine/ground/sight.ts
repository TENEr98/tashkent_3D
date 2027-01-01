import * as THREE from 'three';
import { type Building, CELL, Kind, type Points, type Site } from '../types.ts';
import { YEAR_ZERO } from './geometry.ts';

interface Spot { x: number; y: number; z: number }
type Corner = readonly [x: number, z: number];
/** What a square of the city has to hide something with: houses and trees, in decimetres from its corner. */
export interface Square { corner: Corner; houses: Building[]; trees: Points }
export type Obstacle = 'ground' | 'house' | 'site' | 'tree' | 'place';

/** How tall a tree is follows from its place, decimetres from the corner of its square; one in seven is a slim poplar. */
export function treeAt(x: number, z: number) {
  const hash = ((x * 73 + z * 151) % 997) / 997;
  const poplar = hash > 0.86;
  const height = poplar ? 13 + hash * 6 : 5.5 + hash * 6;
  return { hash, poplar, height, width: height * (poplar ? 0.8 : 1.05) };
}

/** Shares of the way from a to b at which it comes over the outlines and leaves them again, by turns. Inner rings are courtyards. */
export function over(rings: Points[], a: Spot, b: Spot) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const cuts: number[] = [];
  let within = false;
  for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ex, ez, x, z] = [p[j] - p[i], p[j + 1] - p[i + 1], p[i] - a.x, p[i + 1] - a.z];
    if (z > 0 !== z + ez > 0 && x - (ex * z) / ez > 0) within = !within;
    const det = dx * ez - dz * ex;
    const [t, along] = [(x * ez - z * ex) / det, (x * dz - z * dx) / det];
    if (det && t > 0 && t < 1 && along >= 0 && along < 1) cuts.push(t);
  }
  cuts.sort((s, t) => s - t);
  if (within) cuts.unshift(0);
  return cuts.length % 2 ? [...cuts, 1] : cuts;
}

/** The usual mahalla house: over four corners the roof has four slopes. */
export const sloped = ({ p, o, k, rs }: Building) => k === Kind.house && p.length === 8 && !o?.length && !rs;
/** How high they are over the walls at a place inside the outline, decimetres; as hippedRoof in geometry.ts draws them. */
export function slope(p: Points, x: number, z: number) {
  const [a, b, c, d] = [0, 2, 4, 6].map(i => {
    const [dx, dz] = [p[(i + 2) % 8] - p[i], p[(i + 3) % 8] - p[i + 1]];
    const long = Math.hypot(dx, dz);
    return { long, off: Math.abs(dx * (z - p[i + 1]) - dz * (x - p[i])) / (long || 1) };
  });
  const width = a.long >= b.long ? Math.min(b.long, d.long) : Math.min(a.long, c.long);
  return Math.min(width * 0.28, 30) * Math.min(1, (2 * Math.min(a.off, b.off, c.off, d.off)) / width);
}

/** The box round every house of a list, west, east, north, south: every line of sight asks for it. */
const boxes = new WeakMap<Building[], Float32Array>();
function boxed(houses: Building[]) {
  const known = boxes.get(houses);
  if (known) return known;
  const made = new Float32Array(houses.length * 4);
  houses.forEach(({ p }, i) => {
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < p.length; k++) {
      const n = (k % 2) * 2;
      box[n] = Math.min(box[n], p[k]);
      box[n + 1] = Math.max(box[n + 1], p[k]);
    }
    made.set(box, i * 4);
  });
  boxes.set(houses, made);
  return made;
}

/** Does one of the houses stand between two places, or around one of them? Houses are measured from `corner`, places are in metres; those built more than `upTo` years after YEAR_ZERO are not there yet. */
export function walled(houses: Building[], [ox, oz]: Corner, from: Spot, to: Spot, upTo = 254) {
  const [a, b] = [from, to].map(({ x, y, z }) => ({ x: (x - ox) * 10, y: y * 10, z: (z - oz) * 10 }));
  const [west, east, north, south] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)];
  const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  const hides = (house: Building) => {
    const { p, o = [], h, m = 0, y = YEAR_ZERO } = house;
    // No slopes rise higher than three metres.
    const top = sloped(house) ? h + 30 : h;
    if (Math.min(a.y, b.y) >= top || Math.max(a.y, b.y) <= m || y - YEAR_ZERO > upTo) return false;
    const cuts = over([p, ...o], a, b);
    return cuts.some((t, i) => {
      if (i % 2) return false;
      const [low, high] = [at(t).y, at(cuts[i + 1]).y].sort((s, t) => s - t);
      if (low < h && high > m) return true;
      if (top === h || low >= top) return false;
      /** How deep under the roof the line is. It is deepest at one place, and less and less to both sides of it. */
      const deep = (share: number) => { const { x, y, z } = at(share); return h + slope(p, x, z) - y; };
      let [l, r] = [t, cuts[i + 1]];
      for (let n = 0; n < 12; n++) {
        const third = (r - l) / 3;
        if (deep(l + third) < deep(r - third)) l += third;
        else r -= third;
      }
      return deep((l + r) / 2) > 0;
    });
  };
  const box = boxed(houses);
  return houses.some((house, i) => box[i * 4] <= east && box[i * 4 + 1] >= west && box[i * 4 + 2] <= south && box[i * 4 + 3] >= north && hides(house));
}

/** Is there the crown of a tree between two places? `trees` are x, z by turns, decimetres from `corner`. */
export function leafy(trees: Points, [ox, oz]: Corner, from: Spot, to: Spot) {
  // Nine trees of ten are nowhere near: the widest crown reaches six metres.
  const [west, east, north, south] = [Math.min(from.x, to.x) - ox - 7, Math.max(from.x, to.x) - ox + 7, Math.min(from.z, to.z) - oz - 7, Math.max(from.z, to.z) - oz + 7].map(v => v * 10);
  for (let i = 0; i < trees.length; i += 2) {
    if (trees[i] < west || trees[i] > east || trees[i + 1] < north || trees[i + 1] > south) continue;
    const { height, width } = treeAt(trees[i], trees[i + 1]);
    // A crown is an egg over the trunk; measured in its own widths and heights it is a ball of radius one.
    const [wide, tall] = [width * 0.4, height * 0.38];
    const [x, y, z] = [(from.x - ox - trees[i] / 10) / wide, (from.y - height * 0.62) / tall, (from.z - oz - trees[i + 1] / 10) / wide];
    const [dx, dy, dz] = [(to.x - from.x) / wide, (to.y - from.y) / tall, (to.z - from.z) / wide];
    const t = Math.max(0, Math.min(1, -(x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1)));
    if (Math.hypot(x + dx * t, y + dy * t, z + dz * t) < 1) return true;
  }
  return false;
}

/** A building site as a house as high as it is meant to be by now. While the city lives it is often lower: it shows how it has grown. */
export const rising = ({ p, floors, done }: Site): Building => ({ p, h: floors * 32 * (done ?? 0.5), k: Kind.block });

/** Metres. */
const SIDE = 4;
type Solid = { box: THREE.Box3; faces: Float32Array; over: Map<string, number[]> };
const solids = new WeakMap<THREE.Object3D, Solid>();
/** All triangles of a famous place, nine numbers each, and which of them lie over every four metres of the ground. A market has a hundred thousand: asking each of them would take seconds. */
function solid(group: THREE.Object3D): Solid {
  const known = solids.get(group);
  if (known) return known;
  const [faces, box, point, one]: [number[], THREE.Box3, THREE.Vector3, THREE.Matrix4] = [[], new THREE.Box3(), new THREE.Vector3(), new THREE.Matrix4()];
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry;
    for (let copy = 0; copy < (o instanceof THREE.InstancedMesh ? o.count : 1); copy++) {
      const place = o instanceof THREE.InstancedMesh ? (o.getMatrixAt(copy, one), one.premultiply(o.matrixWorld)) : o.matrixWorld;
      for (let i = 0; i < (index ?? position).count; i++) {
        point.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(place);
        box.expandByPoint(point);
        faces.push(point.x, point.y, point.z);
      }
    }
  });
  const over: Solid['over'] = new Map();
  for (let i = 0; i < faces.length; i += 9) {
    const [xs, zs] = [0, 2].map(k => [faces[i + k], faces[i + 3 + k], faces[i + 6 + k]]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].map(v => Math.floor(v / SIDE));
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const list = over.get(`${x} ${z}`);
      if (list) list.push(i);
      else over.set(`${x} ${z}`, [i]);
    }
  }
  const made = { box, faces: new Float32Array(faces), over };
  solids.set(group, made);
  return made;
}
/** Does a line from a to b go through a wall or a roof of it? */
function pierced(group: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  const { box, faces, over } = solid(group);
  const ray = new THREE.Ray(a, b.clone().sub(a).normalize());
  const [far, hit, p, q, r] = [a.distanceTo(b), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  if (!box.containsPoint(a) && !(ray.intersectBox(box, hit) && hit.distanceTo(a) <= far)) return false;
  const [from, to] = a.x < b.x ? [a, b] : [b, a];
  for (let x = Math.floor(from.x / SIDE); x <= Math.floor(to.x / SIDE); x++) {
    // Of every strip from north to south only the part the line passes.
    const [z0, z1] = [x, x + 1].map(edge => from.z + (to.z - from.z) * Math.max(0, Math.min(1, (edge * SIDE - from.x) / (to.x - from.x || 1))));
    const [low, high] = to.x - from.x < 0.001 ? [Math.min(from.z, to.z), Math.max(from.z, to.z)] : [Math.min(z0, z1), Math.max(z0, z1)];
    for (let z = Math.floor(low / SIDE); z <= Math.floor(high / SIDE); z++) for (const i of over.get(`${x} ${z}`) ?? []) {
      if (ray.intersectTriangle(p.fromArray(faces, i), q.fromArray(faces, i + 3), r.fromArray(faces, i + 6), false, hit) && hit.distanceTo(a) <= far) return true;
    }
  }
  return false;
}

/** What stands between two places, or around one of them; null when nothing does. Sites are measured from the middle of the city, famous places are told by their shape. */
export function between(squares: Iterable<Square>, sites: Building[][], famous: THREE.Object3D[], from: Spot, to: Spot, upTo?: number): Obstacle | null {
  if (Math.min(from.y, to.y) < 0) return 'ground';
  for (const { corner, houses, trees } of squares) {
    // Houses stick out of the square they belong to.
    const [x, z] = [corner[0] - 300, corner[1] - 300];
    if (Math.max(from.x, to.x) < x || Math.min(from.x, to.x) > x + CELL + 600 || Math.max(from.z, to.z) < z || Math.min(from.z, to.z) > z + CELL + 600) continue;
    if (walled(houses, corner, from, to, upTo)) return 'house';
    if (leafy(trees, corner, from, to)) return 'tree';
  }
  if (sites.some(yard => walled(yard, [0, 0], from, to))) return 'site';
  const [a, b] = [from, to].map(({ x, y, z }) => new THREE.Vector3(x, y, z));
  return famous.some(group => pierced(group, a, b)) ? 'place' : null;
}
