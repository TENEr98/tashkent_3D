// What people keep on their roofs. Each kind is one shape, placed about the city and drawn as the other small things are, see models/many.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Many, standing } from '../models/many.ts';
import { type Building, Kind } from '../types.ts';
import { contains, hashOf, hippedFaces, isHipped, liftRooms, roofTop, wind } from './geometry.ts';
import { stationary } from './stationary.ts';

const paint = (g: THREE.BufferGeometry, css: string) => {
  const colour = new THREE.Color(css);
  const plain = g.index ? g.toNonIndexed() : g;
  plain.setAttribute('color', new THREE.BufferAttribute(new Float32Array(plain.getAttribute('position').count * 3).map((_, i) => colour.toArray()[i % 3]), 3));
  return plain;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, css: string, tilt = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), css);
const tube = (r: number, h: number, x: number, y: number, z: number, css: string, lie = false) => paint(new THREE.CylinderGeometry(r, r, h, 7).rotateZ(lie ? Math.PI / 2 : 0).translate(x, y, z), css);
const METAL = '#9aa1a5';
const DARK = '#33393d';

/** Every kind: how it is built, with its foot at zero, and the radius of the ground it takes, metres. */
export const ROOF_KINDS = {
  exit: { r: 1.9, shadow: true, make: () => [box(2.4, 2.1, 2, 0, 1.05, 0, '#b9b2a6'), box(2.7, 0.15, 2.3, 0, 2.18, 0, '#6f6b66'), box(0.9, 1.8, 0.06, -0.4, 0.9, 1.02, '#5b4636')] },
  vent: { r: 0.75, make: () => [box(0.7, 1.1, 0.7, 0, 0.55, 0, '#8f897f'), box(1, 0.1, 1, 0, 1.3, 0, METAL), box(0.08, 0.25, 0.08, 0.3, 1.18, 0.3, METAL), box(0.08, 0.25, 0.08, -0.3, 1.18, -0.3, METAL)] },
  aerial: { r: 0.7, make: () => [box(0.05, 3.4, 0.05, 0, 1.7, 0, METAL), ...[0, 1, 2, 3].map(i => box(1.3 - i * 0.18, 0.03, 0.03, 0, 3.25 - i * 0.28, 0, METAL))] },
  // Everybody points at the same satellites, to the south-west: dishes are not turned.
  dish: { r: 0.8, fixed: true, make: () => [box(0.06, 0.8, 0.06, 0, 0.4, 0, METAL), paint(new THREE.SphereGeometry(0.75, 10, 4, 0, Math.PI * 2, 0, 0.7).rotateX(-1.9).rotateY(-0.7).translate(-0.35, 0.95, 0.42), '#e4e6e5'), box(0.03, 0.03, 0.7, -0.15, 0.85, 0.2, DARK)] },
  tank: { r: 0.85, shadow: true, make: () => [tube(0.75, 1.4, 0, 1.05, 0, '#3f6f96'), tube(0.25, 0.25, 0, 1.87, 0, '#2f4a63'), ...[-0.5, 0.5].map(x => box(0.12, 0.35, 1.2, x, 0.17, 0, DARK))] },
  // A water heater of the sun: dark pipes under a slope, the white tank above them.
  heater: { r: 1.25, shadow: true, make: () => [box(1.6, 0.08, 1.7, 0, 0.75, 0.25, '#1d2933', 0.6), ...[-0.5, 0, 0.5].map(x => box(0.06, 0.1, 1.65, x, 0.8, 0.27, '#55697a', 0.6)), tube(0.28, 1.75, 0, 1.4, -0.55, '#f0f1ee', true), ...[-0.65, 0.65].map(x => box(0.07, 1.3, 0.07, x, 0.65, -0.5, METAL))] },
  panel: { r: 1.5, make: () => [box(2.4, 0.06, 1.3, 0, 0.6, 0, '#1c2f57', 0.5), box(2.45, 0.04, 0.06, 0, 0.62, 0, '#b8c2cc', 0.5), ...[-1, 1].map(x => box(0.07, 0.85, 0.07, x, 0.42, -0.45, METAL))] },
  ac: { r: 0.7, make: () => [box(0.95, 0.65, 0.4, 0, 0.47, 0, '#e8e9e6'), tube(0.22, 0.02, -0.15, 0.47, 0.21, DARK), box(0.85, 0.14, 0.34, 0, 0.07, 0, DARK)] },
  // A stanchion of the fence that once ran along the parapet.
  post: { r: 0.15, make: () => [box(0.07, 1.15, 0.07, 0, 0.57, 0, DARK), box(0.2, 0.06, 0.06, 0, 1.12, 0, DARK)] },
  /** Wires between two stanchions, one metre long and stretched to its length. */
  wire: { r: 0, make: () => [box(1, 0.018, 0.018, 0, 1.08, 0, '#17181a'), box(1, 0.018, 0.018, 0, 0.86, 0, '#17181a')] },
  ladder: { r: 0.45, make: () => [...[-0.25, 0.25].map(x => box(0.05, 2.5, 0.05, x, 1.25, 0, METAL)), ...[0.3, 0.65, 1, 1.35, 1.7, 2.05].map(y => box(0.5, 0.04, 0.04, 0, y, 0, METAL))] },
  // The pigeon loft of a private house: a painted box with a wire front on legs.
  dovecote: { r: 1.1, shadow: true, make: () => [...[-0.7, 0.7].flatMap(x => [-0.4, 0.4].map(z => box(0.08, 0.7, 0.08, x, 0.35, z, '#6b4a33'))), box(1.6, 0.9, 1, 0, 1.15, 0, '#4f86a8'), box(1.4, 0.6, 0.03, 0, 1.15, 0.51, '#2b3136'), ...[-0.45, 0, 0.45].map(x => box(0.04, 0.62, 0.03, x, 1.15, 0.53, '#d9d6cc')), box(1.9, 0.08, 1.3, 0, 1.66, 0, '#8a5a34', 0.12)] },
  chimney: { r: 0.45, make: () => [box(0.55, 1.4, 0.55, 0, 0.7, 0, '#9c5a44'), box(0.7, 0.1, 0.7, 0, 1.45, 0, DARK)] },
} satisfies Record<string, { r: number; make(): THREE.BufferGeometry[]; shadow?: boolean; fixed?: boolean }>;
export type RoofKind = keyof typeof ROOF_KINDS;

export interface RoofThing { kind: RoofKind; x: number; y: number; z: number; turn: number; /** Of wires: their length. */ long?: number }

/** Height of a hipped roof over a point of it. */
function slopeAt(faces: ReturnType<typeof hippedFaces>, x: number, z: number) {
  for (const [a, b, c, d] of faces) {
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
      const det = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / det;
      const v = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * p[1] + v * q[1] + (1 - u - v) * r[1];
    }
  }
  return null;
}

/** What stands on the roof of one house, metres of its square. The house itself decides: neighbours keep different things. */
export function roofThings(b: Building): RoofThing[] {
  // Famous places and what is sacred keep their roofs bare.
  if (b.m || b.rs || b.w || b.about || b.k === Kind.tower) return [];
  const ring = wind(b.p, false);
  const holes = (b.o ?? []).map(o => wind(o, true));
  const hash = hashOf(b);
  const top = roofTop(b, hash);
  const faces = isHipped(b, ring, holes) ? hippedFaces(ring, top) : null;
  const lifts = !faces && top > 11 ? liftRooms(ring, holes, hash).map(({ corners }) => ({ x: (corners[0].x + corners[2].x) / 2, z: (corners[0].y + corners[2].y) / 2, r: corners[0].distanceTo(corners[2]) / 2 })) : [];
  let seed = (hash % 2147483000) + 17;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 3; i++) next();
  const [low, high] = ring.reduce(([l, h], p) => [l.clone().min(p), h.clone().max(p)], [ring[0], ring[0]]);
  const inside = (x: number, z: number) => {
    const p = new THREE.Vector2(x, z);
    return contains(ring, p) && !holes.some(h => contains(h, p));
  };
  const taken = [...lifts];
  const things: RoofThing[] = [];
  /** Puts a thing at a place if all of the ground it takes is roof; it stands on the lowest of it, so that it never hangs in the air. */
  const put = (kind: RoofKind, x: number, z: number, turn: number) => {
    const { r } = ROOF_KINDS[kind];
    const around = [[x, z], ...Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4), z + r * Math.sin((i * Math.PI) / 4)])];
    if (!around.every(([px, pz]) => inside(px, pz)) || taken.some(t => Math.hypot(t.x - x, t.z - z) < t.r + r)) return false;
    const heights = faces ? around.map(([px, pz]) => slopeAt(faces, px, pz)) : [top];
    if (heights.some(h => h === null)) return false;
    taken.push({ x, z, r });
    things.push({ kind, x, z, y: Math.min(...(heights as number[])), turn });
    return true;
  };
  // Walls of houses run one way: things stand square to the longest.
  let longest = 0;
  const side = (i: number) => ring[i].distanceTo(ring[(i + 1) % ring.length]);
  for (let i = 1; i < ring.length; i++) if (side(i) > side(longest)) longest = i;
  const along = ring[(longest + 1) % ring.length].clone().sub(ring[longest]);
  const square = -Math.atan2(along.y, along.x);
  const somewhere = (kind: RoofKind) => {
    for (let i = 0; i < 8; i++) {
      if (put(kind, low.x + next() * (high.x - low.x), low.y + next() * (high.y - low.y), 'fixed' in ROOF_KINDS[kind] ? 0 : square)) return true;
    }
    return false;
  };

  if (b.k === Kind.house) {
    const pool: [RoofKind, share: number][] = [['dish', 0.35], ['aerial', 0.22], ['chimney', 0.25], ['heater', 0.3], ['panel', 0.06], ['dovecote', 0.08], ['tank', 0.12], ['ac', 0.06]];
    for (const [kind, share] of pool) if (next() < share) somewhere(kind);
    return things;
  }
  const area = Math.abs(THREE.ShapeUtils.area(ring));
  // Four or five kinds of the pool for this house, so the next one looks different.
  const pool: RoofKind[] = ['vent', 'aerial', 'dish', 'tank', 'heater', 'panel', 'ac'];
  const own = pool.map(kind => [next(), kind] as const).sort((a, z) => a[0] - z[0]).slice(0, 4 + (hash % 2)).map(([, kind]) => kind);
  if (somewhere('exit')) {
    const exit = things.at(-1)!;
    // The ladder stands by the door of the way out.
    const [c, s] = [Math.cos(exit.turn), Math.sin(exit.turn)];
    taken.pop();
    put('ladder', exit.x + c * 1.6 + s * 0.6, exit.z - s * 1.6 + c * 0.6, exit.turn);
    taken.push({ x: exit.x, z: exit.z, r: ROOF_KINDS.exit.r });
  }
  for (let i = 0, count = Math.min(24, Math.round(area / 45)); i < count; i++) somewhere(own[Math.floor(next() * own.length)]);
  // Stanchions a step inside the longest wall, and wires between them.
  const from = ring[longest], unit = along.clone().normalize();
  const inward = new THREE.Vector2(-unit.y, unit.x);
  if (!inside(from.x + along.x / 2 + inward.x, from.y + along.y / 2 + inward.y)) inward.negate();
  let last: THREE.Vector2 | null = null;
  for (let at = 2 + (hash % 3); at < along.length() - 1.5 && hash % 3 !== 0; at += 6) {
    const p = from.clone().addScaledVector(unit, at).addScaledVector(inward, 1);
    if (!put('post', p.x, p.y, square)) {
      last = null;
      continue;
    }
    const middle = last?.clone().add(p).multiplyScalar(0.5);
    if (middle && inside(middle.x, middle.y)) things.push({ kind: 'wire', x: middle.x, z: middle.y, y: top, turn: square, long: last!.distanceTo(p) });
    last = p;
  }
  return things;
}

/** The things of all roofs near the viewer: one Many for a kind, made anew when a square of the city comes or goes. */
export class Roofs {
  readonly group = stationary(new THREE.Group());
  private squares = new Map<string, { x: number; z: number; things: RoofThing[] }>();
  private shapes = new Map<RoofKind, THREE.BufferGeometry>();
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private stale = false;
  private waited = 0;

  /** `x` and `z`: where the square of these houses begins. */
  set(key: string, x: number, z: number, houses: Building[]) {
    const things = houses.flatMap(roofThings);
    if (!things.length) return this.delete(key);
    this.squares.set(key, { x, z, things });
    this.stale = true;
  }
  delete(key: string) {
    if (this.squares.delete(key)) this.stale = true;
  }

  /** To be called every frame before drawing. True when the things have been put anew. */
  update() {
    // Squares come one a frame: all are put anew together, not once for each.
    const renewed = this.stale && ++this.waited > 30;
    if (renewed) {
      this.stale = false;
      this.waited = 0;
      for (const old of [...this.group.children] as Many[]) {
        old.dispose();
        this.group.remove(old);
      }
      const places = new Map<RoofKind, THREE.Matrix4[]>();
      const [position, turn, scale, up] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
      for (const { x, z, things } of this.squares.values()) {
        for (const t of things) {
          const list = places.get(t.kind) ?? places.set(t.kind, []).get(t.kind)!;
          list.push(new THREE.Matrix4().compose(position.set(x + t.x, t.y, z + t.z), turn.setFromAxisAngle(up, t.turn), scale.set(t.long ?? 1, 1, 1)));
        }
      }
      for (const [kind, list] of places) {
        let shape = this.shapes.get(kind);
        if (!shape) this.shapes.set(kind, (shape = mergeGeometries(ROOF_KINDS[kind].make())));
        const things = standing([{ geometry: shape, material: this.material }], list);
        things.castShadow = 'shadow' in ROOF_KINDS[kind];
        this.group.add(things);
      }
    }
    for (const things of this.group.children as Many[]) things.settle();
    return renewed;
  }
}
