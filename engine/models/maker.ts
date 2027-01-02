import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = [x: number, y: number, z: number];
/** Collects the faces of a model made of numbers, by what they are made of. `round`: what of it is smooth where its faces meet at less than forty degrees. */
export class Maker<Skin extends string> {
  private lists = new Map<Skin, { at: number[]; colour: number[]; leaf: number[]; uv: number[] }>();
  /** The leaf of a door that is being made: where it hangs, and which way it swings. */
  leaf: [number, number] = [0, 0];
  private round: readonly Skin[];
  constructor(round: readonly Skin[] = []) {
    this.round = round;
  }
  private list(skin: Skin) {
    let list = this.lists.get(skin);
    if (!list) this.lists.set(skin, (list = { at: [], colour: [], leaf: [], uv: [] }));
    return list;
  }
  /** Four corners one after another; `out` is where its face looks. */
  quad(skin: Skin, css: string, corners: [Point, Point, Point, Point], out: Point, uv: [number, number, number, number] = [0, 0, 1, 1]) {
    const [a, b, c, d] = corners, [u, v] = [b.map((n, i) => n - a[i]), d.map((n, i) => n - a[i])], w = c.map((n, i) => n - a[i]);
    const cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], [n1, n2] = [cross(u, w), cross(w, v)];
    const faces = n1.reduce((sum, n, i) => sum + (n + n2[i]) * out[i], 0) >= 0, [u0, v0, u1, v1] = uv, map = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const order = faces ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], list = this.list(skin), { r, g, b: blue } = new THREE.Color(css);
    for (const k of order) {
      list.at.push(...corners[k]);
      list.colour.push(r, g, blue);
      list.leaf.push(...this.leaf);
      list.uv.push(...map[k]);
    }
  }
  add(skin: Skin, css: string, shape: THREE.BufferGeometry) {
    const p = (shape.index ? shape.toNonIndexed() : shape).getAttribute('position'), list = this.list(skin), { r, g, b } = new THREE.Color(css);
    for (let i = 0; i < p.count; i++) {
      list.at.push(p.getX(i), p.getY(i), p.getZ(i));
      list.colour.push(r, g, b);
      list.leaf.push(...this.leaf);
      list.uv.push(0, 0);
    }
  }
  /** Between two corners. */
  box(skin: Skin, css: string, [x0, y0, z0]: Point, [x1, y1, z1]: Point) {
    this.add(skin, css, new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }
  rod(skin: Skin, css: string, from: Point, to: Point, thick = 0.017) {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)], way = b.clone().sub(a);
    this.add(skin, css, new THREE.CylinderGeometry(thick, thick, way.length(), 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()));
  }
  parts() {
    return [...this.lists].map(([skin, { at, colour, leaf, uv }]) => {
      let geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
      if (leaf.some(Boolean)) geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 2));
      if (uv.some(Boolean)) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry = this.round.includes(skin) ? toCreasedNormals(mergeVertices(geometry, 1e-4), 0.7) : geometry;
      if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
      return { skin, geometry };
    });
  }
}
