import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIALS } from './model.ts';

type Point = [z: number, y: number];
/** Colour of a place on a surface: one for all of it, or by where it is. */
export type Paint = string | ((x: number, y: number, z: number) => THREE.Color);

/**
 * Builds a station out of shapes as the scene that model.ts reads: named nodes, and in each of them one mesh for every look.
 * Looks are materials that carry one of the names of MATERIALS; there may be several of one name.
 */
export class StationKit {
  readonly scene = new THREE.Scene();
  private nodes = new Map<string, Map<THREE.Material, THREE.BufferGeometry[]>>();

  add(node: string, look: THREE.Material, shape: THREE.BufferGeometry, paint: Paint = '#ffffff') {
    if (!MATERIALS.includes(look.name)) throw new Error(`${look.name}: ${MATERIALS.join(', ')}`);
    const g = shape.index ? shape.toNonIndexed() : shape;
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
    const p = g.getAttribute('position'), colours = new Float32Array(p.count * 3), flat = typeof paint === 'string' ? new THREE.Color(paint) : null;
    for (let i = 0; i < p.count; i++) (flat ?? (paint as Exclude<Paint, string>)(p.getX(i), p.getY(i), p.getZ(i))).toArray(colours, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
    const looks = this.nodes.get(node) ?? this.nodes.set(node, new Map()).get(node)!;
    looks.set(look, [...(looks.get(look) ?? []), g]);
    return this;
  }
  /** A box from corner to corner. Its faces carry metres as uv. */
  box(node: string, look: THREE.Material, [x0, y0, z0]: number[], [x1, y1, z1]: number[], paint?: Paint) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
    for (let i = 0; i < p.count; i++) {
      const [nx, ny] = [Math.abs(n.getX(i)), Math.abs(n.getY(i))];
      uv.setXY(i, nx > 0.5 ? p.getZ(i) : p.getX(i), ny > 0.5 ? p.getZ(i) : p.getY(i));
    }
    return this.add(node, look, g, paint);
  }
  /** Floor one walks on: a piece from corner to corner, `y1` is its height at x1. */
  walk(x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = y0) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x0, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y1, z0], 3));
    g.computeVertexNormals();
    return this.add('walk', WALK, g);
  }
  /** Something in the way. */
  post(x: number, z: number, wide: number, deep = wide, y = 0, high = 3) {
    return this.box(`post_${this.nodes.size}`, WALK, [x - wide / 2, y, z - deep / 2], [x + wide / 2, y + high, z + deep / 2]);
  }
  /** exit_1, train_2, board_1, lamp_7: a place and which way it looks, radians. */
  mark(name: string, x: number, y: number, z: number, turn = 0) {
    this.scene.add(Object.assign(new THREE.Object3D(), { name }).translateX(x).translateY(y).translateZ(z).rotateY(turn));
    return this;
  }
  /** The scene, ready for readStation(). `bay`: how far apart its pieces are and how many there are. */
  done(bay?: { step: number; count: number }) {
    for (const [name, looks] of this.nodes) {
      const node = Object.assign(new THREE.Group(), { name });
      if (name === 'bay') Object.assign(node.userData, bay);
      for (const [look, shapes] of looks) node.add(new THREE.Mesh(mergeGeometries(shapes), look));
      this.scene.add(node);
    }
    return this.scene;
  }
}
const WALK = Object.assign(new THREE.MeshBasicMaterial(), { name: 'Plaster' });

/** A profile drawn across the hall, `[z, y]` by turns, pulled from x0 to x1. Edges sharper than `crease` degrees stay sharp. Its uv are metres: along x and along the profile. */
export function pulled(profile: Point[], x0: number, x1: number, crease = 40) {
  const at: number[] = [], normals: number[] = [], uv: number[] = [];
  const faces = profile.slice(1).map(([z, y], i) => {
    const [dz, dy] = [z - profile[i][0], y - profile[i][1]], length = Math.hypot(dz, dy) || 1;
    return { length, n: [dy / length, -dz / length] as Point };
  });
  const limit = Math.cos((crease * Math.PI) / 180);
  const smooth = (i: number, j: number): Point => {
    const [a, b] = [faces[i].n, faces[j]?.n];
    if (!b || a[0] * b[0] + a[1] * b[1] < limit) return a;
    const [z, y] = [a[0] + b[0], a[1] + b[1]], length = Math.hypot(z, y);
    return [z / length, y / length];
  };
  let run = 0;
  faces.forEach(({ length }, i) => {
    const [[z0, y0], [z1, y1]] = [profile[i], profile[i + 1]], [n0, n1] = [smooth(i, i - 1), smooth(i, i + 1)];
    for (const [x, end] of [[x0, 0], [x1, 0], [x1, 1], [x0, 0], [x1, 1], [x0, 1]] as const) {
      at.push(x, end ? y1 : y0, end ? z1 : z0);
      normals.push(0, (end ? n1 : n0)[1], (end ? n1 : n0)[0]);
      uv.push(x, run + end * length);
    }
    run += length;
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
/** The same shape on the other side of the hall. */
export function across(shape: THREE.BufferGeometry) {
  const g = (shape.index ? shape.toNonIndexed() : shape.clone()).scale(1, 1, -1);
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const [second, third] = [a.getComponent(i + 1, k), a.getComponent(i + 2, k)];
    a.setComponent(i + 1, k, third);
    a.setComponent(i + 2, k, second);
  }
  return g;
}
/** Steps from (x0, y0) to (x1, y1), as wide as z0 to z1. */
export function steps(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, count: number) {
  return mergeGeometries(Array.from({ length: count }, (_, i) => {
    const [a, b, top] = [x0 + ((x1 - x0) * i) / count, x1, y0 + ((y1 - y0) * (i + 1)) / count], low = y0 + ((y1 - y0) * i) / count;
    return new THREE.BoxGeometry(Math.abs(b - a), top - low, z1 - z0).translate((a + b) / 2, (top + low) / 2, (z0 + z1) / 2);
  }));
}
/** Calls once for every bay and gives its middle. */
export const bays = (count: number, step: number, each: (x: number, i: number) => void) => { for (let i = 0; i < count; i++) each((i - (count - 1) / 2) * step, i); };
