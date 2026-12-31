import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Stadium } from '../types.ts';

type XZ = [x: number, z: number];

/** Distance from the centre to a ring along a ray. */
export function reach(ring: XZ[], cx: number, cz: number, dx: number, dz: number) {
  let far = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = [ring[i][0] - cx, ring[i][1] - cz];
    const [bx, bz] = [ring[(i + 1) % ring.length][0] - cx, ring[(i + 1) % ring.length][1] - cz];
    const [ex, ez] = [bx - ax, bz - az];
    // a + u e = t d, solved with cross products.
    const det = dx * ez - dz * ex;
    if (Math.abs(det) < 1e-9) continue;
    const t = (ax * ez - az * ex) / det;
    const u = (ax * dz - az * dx) / det;
    if (t > 0 && u >= 0 && u <= 1) far = Math.max(far, t);
  }
  return far;
}

/** A bowl of seats between the two outlines, under a canopy on raking columns, with lights along its edge. */
export function stadium({ outer, inner, height, seats }: Stadium) {
  const group = new THREE.Group();
  const ring = (p: number[]): XZ[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2] / 10, p[i * 2 + 1] / 10]);
  const [out, hole] = [ring(outer), ring(inner)];
  const cx = hole.reduce((sum, p) => sum + p[0], 0) / hole.length;
  const cz = hole.reduce((sum, p) => sum + p[1], 0) / hole.length;
  const N = 144;
  const rays = Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    return { dx, dz, from: reach(hole, cx, cz, dx, dz), to: reach(out, cx, cz, dx, dz) };
  });
  /** Point at share t between the opening (0) and the outer wall (1). */
  const at = (i: number, t: number, y: number): [number, number, number] => {
    const { dx, dz, from, to } = rays[i % (N + 1)];
    const r = from + (to - from) * t;
    return [cx + dx * r, y, cz + dz * r];
  };
  const mesh = (triangles: number[], material: THREE.Material, colours?: number[]) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(triangles), 3));
    if (colours) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colours), 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  const quad = (list: number[], a: number[], b: number[], c: number[], d: number[]) => list.push(...a, ...b, ...c, ...a, ...c, ...d);
  const both = THREE.DoubleSide;

  // Rows: a step up and a seat, in sectors with aisles between them, in blocks of the two colours.
  const rows = Math.round(height * 1.3);
  const [stands, tints]: [number[], number[]] = [[], []];
  const [main, second, stairs] = [...seats, '#b9b6af'].map(c => new THREE.Color(c));
  const top = height * 0.78;
  for (let r = 0; r < rows; r++) {
    // A walkway runs round between the two tiers.
    const gap = r >= rows / 2 ? 0.05 : 0;
    const [t0, t1] = [0.03 + (r / rows) * 0.8 + gap, 0.03 + ((r + 1) / rows) * 0.8 + gap];
    const [y0, y1] = [1.6 + ((top - 1.6) * r) / rows + gap * 22, 1.6 + ((top - 1.6) * (r + 1)) / rows + gap * 22];
    for (let i = 0; i < N; i++) {
      quad(stands, at(i, t0, y0), at(i, t0, y1), at(i + 1, t0, y1), at(i + 1, t0, y0));
      quad(stands, at(i, t0, y1), at(i, t1, y1), at(i + 1, t1, y1), at(i + 1, t0, y1));
      const tint = i % 9 === 0 ? stairs : Math.floor(i / 9) % 4 === 1 || (r > rows * 0.4 && r < rows * 0.55) ? second : main;
      for (let k = 0; k < 12; k++) tints.push(tint.r * (k < 6 ? 0.6 : 1), tint.g * (k < 6 ? 0.6 : 1), tint.b * (k < 6 ? 0.6 : 1));
    }
  }
  mesh(stands, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: both }), tints);

  // Outer wall: glass behind fins, open arcade at the bottom; parapet at the pitch.
  const [wall, solid, roof, edge]: number[][] = [[], [], [], []];
  for (let i = 0; i < N; i++) {
    quad(wall, at(i, 0.97, 4.5), at(i, 1, height), at(i + 1, 1, height), at(i + 1, 0.97, 4.5));
    quad(solid, at(i, 0.9, 0), at(i, 0.9, 4.5), at(i + 1, 0.9, 4.5), at(i + 1, 0.9, 0));
    quad(solid, at(i, 0.88, top + 1.1), at(i, 1, top + 1.1), at(i + 1, 1, top + 1.1), at(i + 1, 0.88, top + 1.1));
    quad(solid, at(i, 0, 0), at(i, 0, 1.6), at(i + 1, 0, 1.6), at(i + 1, 0, 0));
    quad(solid, at(i, 0, 1.6), at(i, 0.03, 1.6), at(i + 1, 0.03, 1.6), at(i + 1, 0, 1.6));
    quad(roof, at(i, 1.03, height), at(i, 0.62, height + 4.2), at(i + 1, 0.62, height + 4.2), at(i + 1, 1.03, height));
    quad(roof, at(i, 0.62, height + 4.2), at(i, 0.2, height + 3), at(i + 1, 0.2, height + 3), at(i + 1, 0.62, height + 4.2));
    quad(edge, at(i, 0.2, height + 3.1), at(i, 0.2, height + 1.9), at(i + 1, 0.2, height + 1.9), at(i + 1, 0.2, height + 3.1));
    quad(edge, at(i, 1.03, height + 0.4), at(i, 1.03, height - 1), at(i + 1, 1.03, height - 1), at(i + 1, 1.03, height + 0.4));
  }
  mesh(wall, new THREE.MeshStandardMaterial({ color: '#8fb0bd', metalness: 0.5, roughness: 0.2, side: both }));
  mesh(solid, new THREE.MeshStandardMaterial({ color: '#c4c0b7', roughness: 0.9, side: both }));
  mesh(roof, new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: 0.5, side: both }));
  mesh(edge, new THREE.MeshStandardMaterial({ color: seats[0], roughness: 0.5, side: both }));

  // Fins on the wall, ribs under and over the canopy, and a lamp at the end of every other rib.
  const steel: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
  const beam = (a: [number, number, number], b: [number, number, number], thick: number) => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
    steel.push(new THREE.BoxGeometry(thick, p.distanceTo(q), thick).applyQuaternion(turn).translate(...p.add(q).multiplyScalar(0.5).toArray()));
  };
  for (let i = 0; i < N; i += 4) {
    beam(at(i, 1.05, 0), at(i, 1.03, height), 0.6);
    beam(at(i, 1.03, height + 0.3), at(i, 0.62, height + 4.7), 0.45);
    beam(at(i, 0.62, height + 4.7), at(i, 0.2, height + 3.4), 0.35);
    beam(at(i, 0.86, top + 1), at(i, 0.62, height + 4), 0.35);
    if (i % 8 === 0) lamps.push(new THREE.BoxGeometry(2.6, 0.9, 0.5).rotateY(-Math.atan2(rays[i].dz, rays[i].dx) + Math.PI / 2).translate(...at(i, 0.21, height + 4.3)));
  }
  for (const [list, material] of [[steel, new THREE.MeshStandardMaterial({ color: '#f2f4f4', roughness: 0.5 })], [lamps, Object.assign(new THREE.MeshStandardMaterial({ color: '#f7f7ee', emissive: '#fff4d0', emissiveIntensity: 0 }), { name: 'lit' })]] as const) {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = true;
    group.add(m);
  }
  return group;
}
