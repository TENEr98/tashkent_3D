import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grid, lettering, louvres, swirl } from '../../engine/models/textures.ts';
import type { Stadium } from '../../engine/types.ts';

// Buildings everybody knows, modelled by hand after photographs. Metres, in city coordinates.

type XZ = [x: number, z: number];

/** Outline of Humo Arena from OpenStreetMap: an egg with the wide end to the north. */
const HUMO: XZ[] = [[-2327, 466], [-2310, 452], [-2295, 436], [-2282, 422], [-2270, 406], [-2259, 389], [-2249, 371], [-2245, 352], [-2247, 335], [-2253, 321], [-2262, 309], [-2273, 300], [-2286, 293], [-2301, 290], [-2314, 290], [-2328, 294], [-2339, 300], [-2350, 311], [-2360, 325], [-2369, 341], [-2378, 357], [-2385, 377], [-2392, 395], [-2397, 413], [-2400, 427], [-2400, 437], [-2397, 447], [-2392, 456], [-2385, 464], [-2377, 469], [-2368, 474], [-2359, 476], [-2348, 475], [-2336, 472]];

export function humoArena() {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(HUMO.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const steps = 160;
  const outline = curve.getSpacedPoints(steps);
  const centre = new THREE.Vector3(-2322, 0, 384);
  // The dome sits over the big rink, towards the wide end.
  const summit = new THREE.Vector3(-2308, 0, 358);
  /** 0 at the narrow southern tip, 1 at the wide northern one. */
  const wide = (p: THREE.Vector3) => THREE.MathUtils.clamp((476 - p.z) / 186, 0, 1);
  const rim = (p: THREE.Vector3) => 14.5 + 9 * THREE.MathUtils.smoothstep(wide(p), 0, 0.85);
  type Ring = { scale: number; y: (p: THREE.Vector3) => number; shift?: number };
  const skin = (rings: Ring[], material: THREE.Material, across = 1) => {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    rings.forEach(({ scale, y, shift = 0 }, r) => {
      const middle = centre.clone().lerp(summit, shift);
      outline.forEach((p, i) => {
        position.push(middle.x + (p.x - middle.x) * scale, y(p), middle.z + (p.z - middle.z) * scale);
        uv.push((i / steps) * 120, (r / (rings.length - 1)) * across);
        // The outline runs clockwise seen from above.
        if (r && i) {
          const [a, b, c, d] = [(r - 1) * (steps + 1) + i - 1, (r - 1) * (steps + 1) + i, r * (steps + 1) + i - 1, r * (steps + 1) + i];
          index.push(a, b, c, b, d, c);
        }
      });
    });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3)).setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)).setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const both = THREE.DoubleSide;
  const metal = new THREE.MeshStandardMaterial({ color: '#c3c9cd', metalness: 0.72, roughness: 0.34, side: both });
  const darker = new THREE.MeshStandardMaterial({ color: '#9aa3a9', metalness: 0.7, roughness: 0.42, side: both });
  const ribs = louvres();
  const cladding = new THREE.MeshStandardMaterial({ color: '#c9ced1', metalness: 0.6, roughness: 0.4, map: ribs, side: both });
  const white = new THREE.MeshStandardMaterial({ color: '#eceeed', roughness: 0.55, side: both });
  const paving = new THREE.MeshStandardMaterial({ color: '#c8c4bb', roughness: 0.9, side: both });
  const glass = new THREE.MeshStandardMaterial({ color: '#2f4653', metalness: 0.75, roughness: 0.12, side: both });
  const seam = new THREE.MeshStandardMaterial({ color: '#59636a', metalness: 0.5, roughness: 0.5, side: both });
  const flat = (h: number) => () => h;

  // Podium with its white edge, the promenade on top and the glazed ground floor behind it.
  skin([{ scale: 1.1, y: flat(0) }, { scale: 1.13, y: flat(3.4) }], paving);
  skin([{ scale: 1.13, y: flat(3.4) }, { scale: 1.135, y: flat(4.7) }, { scale: 1.12, y: flat(4.7) }], white);
  skin([{ scale: 1.12, y: flat(4.6) }, { scale: 0.88, y: flat(4.6) }], paving);
  skin([{ scale: 0.895, y: flat(4.6) }, { scale: 0.9, y: flat(8.6) }], glass);
  // The leaning wall of metal louvres.
  const wall: Ring[] = [];
  for (let i = 0; i <= 8; i++) wall.push({ scale: 0.905 + 0.1 * Math.sin((i / 8) * 1.35), y: p => 8.6 + ((rim(p) - 8.6) * i) / 8 });
  skin(wall, cladding, 9);
  // The smooth rounded brow, a dark window band above it, then the roof in rings.
  skin([0, 0.25, 0.5, 0.75, 1].map(t => ({ scale: 1.003 - 0.065 * (1 - Math.cos((t * Math.PI) / 2)) - 0.004 * t, y: p => rim(p) + 5.6 * Math.sin((t * Math.PI) / 2) })), metal);
  const roof = (from: number, to: number, material: THREE.Material) =>
    skin(Array.from({ length: 7 }, (_, i) => {
      const s = from + ((to - from) * i) / 6;
      const rise = 1 - (s / 0.94) ** 1.9;
      return { scale: s, shift: Math.min(1, (0.94 - s) * 1.6), y: (p: THREE.Vector3) => THREE.MathUtils.lerp(rim(p) + 5.6, 41, rise) };
    }), material);
  roof(0.94, 0.885, seam);
  roof(0.885, 0.7, metal);
  roof(0.7, 0.69, seam);
  roof(0.69, 0.48, darker);
  roof(0.48, 0.47, seam);
  roof(0.47, 0.26, metal);
  roof(0.26, 0.25, seam);
  roof(0.25, 0.001, darker);

  /** Point on the wall and its outward direction, `at` 0-1 round the building. */
  const face = (at: number, up: number) => {
    const i = Math.round(at * steps) % steps;
    const p = outline[i];
    const tangent = outline[i + 1].clone().sub(outline[(i + steps - 1) % steps]).normalize();
    const out = new THREE.Vector3(tangent.z, 0, -tangent.x);
    if (out.dot(p.clone().sub(centre)) < 0) out.negate();
    const y = 8.6 + (rim(p) - 8.6) * up;
    const scale = 0.905 + 0.1 * Math.sin(up * 1.35);
    return { p: centre.clone().add(p.clone().sub(centre).multiplyScalar(scale)).setY(y), out, tangent };
  };
  const nearest = (x: number, z: number) => outline.reduce((best, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(outline[best].x - x, outline[best].z - z) ? i : best), 0) / steps;
  const sign = (at: number, up: number, w: number, h: number, material: THREE.Material) => {
    const { p, out } = face(at, up);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.copy(p).addScaledVector(out, 1.1);
    mesh.lookAt(mesh.position.clone().add(out).setY(p.y - 0.28));
    group.add(mesh);
  };
  const emblem = swirl();
  sign(nearest(-2385, 377), 0.55, 9.5, 9.5, new THREE.MeshStandardMaterial({ map: emblem, emissive: '#fff', emissiveMap: emblem, emissiveIntensity: 0.55, transparent: true, alphaTest: 0.3 }));
  sign(nearest(-2339, 300), 0.6, 20, 9, new THREE.MeshStandardMaterial({ color: '#1a5fc0', emissive: '#2f8dff', emissiveIntensity: 0.75, roughness: 0.3 }));

  // The two glazed halls on the avenue side, under white ribbons that fold down to the ground.
  for (const [x, z, length, height] of [[-2385, 377, 58, 9.5], [-2369, 341, 36, 8]] as const) {
    const { p, out, tangent } = face(nearest(x, z), 0);
    const along = tangent.clone();
    const base = p.clone().setY(0).addScaledVector(out, 22);
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.makeBasis(along, new THREE.Vector3(0, 1, 0), along.clone().cross(new THREE.Vector3(0, 1, 0))).setPosition(base);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    const half = length / 2;
    const ribbon = new THREE.Shape();
    ribbon.moveTo(-half, height * 0.55);
    ribbon.quadraticCurveTo(0, height * 0.98, half - 4, height);
    ribbon.quadraticCurveTo(half + 1.5, height, half, height - 3.4);
    ribbon.lineTo(half - 3.2, 0);
    ribbon.lineTo(half - 4.6, 0);
    ribbon.lineTo(half - 1.8, height - 3);
    ribbon.quadraticCurveTo(half - 1.2, height - 1.3, half - 4, height - 1.3);
    ribbon.quadraticCurveTo(0, height * 0.86, -half, height * 0.45);
    place(new THREE.ExtrudeGeometry(ribbon, { depth: 26, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -13), white);
    const pane = new THREE.Shape();
    pane.moveTo(-half + 1, 0);
    pane.lineTo(-half + 1, height * 0.46);
    pane.quadraticCurveTo(0, height * 0.86, half - 4, height - 1.4);
    pane.lineTo(half - 4.4, 0);
    place(new THREE.ExtrudeGeometry(pane, { depth: 22, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -11), glass);
    for (let i = 1; i < length / 3.2; i++) {
      const u = -half + 1 + i * 3.2;
      const t = (u + half) / length;
      if (u < half - 5) place(new THREE.BoxGeometry(0.16, height * (0.46 + 0.4 * t), 22.3).translate(u, (height * (0.46 + 0.4 * t)) / 2, 0), white);
    }
  }
  return group;
}

/** Nest One: four shafts of different height round a core, as in OpenStreetMap, 266.5 m to the tip of the spire. */
export function nestOne() {
  const group = new THREE.Group();
  const [cx, cz, w, d] = [-2320, -76.5, 42, 45];
  const FLOOR = 4.6;
  const BAY = 3.1;
  const facade = grid();
  const walls = new THREE.MeshStandardMaterial({ map: facade.map, emissiveMap: facade.light, emissive: '#fff', emissiveIntensity: 0, metalness: 0.35, roughness: 0.32 });
  walls.name = 'lit';
  const pale = new THREE.MeshStandardMaterial({ color: '#dcd8d0', roughness: 0.6 });
  const rust = new THREE.MeshStandardMaterial({ color: '#b5562c', roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: '#8f979c', metalness: 0.7, roughness: 0.35 });
  const glow = new THREE.MeshStandardMaterial({ color: '#7f95d8', emissive: '#8a8cff', emissiveIntensity: 0.25, roughness: 0.3 });
  glow.name = 'crown';
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (material: THREE.Material, g: THREE.BufferGeometry) => parts.set(material, [...(parts.get(material) ?? []), g.index ? g.toNonIndexed() : g]);
  const box = (material: THREE.Material, l: number, h: number, t: number, x: number, y: number, z: number) => add(material, new THREE.BoxGeometry(l, h, t).translate(x, y + h / 2, z));

  /** A shaft with glass between white piers that run from bottom to top, and a ledge at every floor. */
  const shaft = (l: number, t: number, from: number, to: number, x = 0, z = 0) => {
    const h = to - from;
    for (const [length, turn, ox, oz] of [[l, 0, 0, t / 2], [l, Math.PI, 0, -t / 2], [t, Math.PI / 2, l / 2, 0], [t, -Math.PI / 2, -l / 2, 0]] as const) {
      const bays = Math.max(2, Math.round(length / BAY));
      const g = new THREE.PlaneGeometry(length, h);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * bays) / 8, (uv.getY(i) * Math.round(h / FLOOR)) / 8);
      add(walls, g.rotateY(turn).translate(x + ox, from + h / 2, z + oz));
      const [c, s] = [Math.cos(turn), -Math.sin(turn)];
      for (let i = 0; i <= bays; i++) {
        const u = -length / 2 + (i * length) / bays;
        const thick = i % 4 === 0 || i === bays ? 0.95 : 0.42;
        add(pale, new THREE.BoxGeometry(thick, h, 0.75).rotateY(turn).translate(x + ox + u * c, from + h / 2, z + oz + u * s));
      }
      for (let y = from; y <= to + 0.1; y += FLOOR) add(pale, new THREE.BoxGeometry(length + 0.5, 0.32, 0.5).rotateY(turn).translate(x + ox, y, z + oz));
    }
    box(pale, l + 0.8, 0.6, t + 0.8, x, to, z);
  };
  // x and z of the middle, sizes, height of the roof.
  const shafts = [[-8.5, -12, 21, 21, 246], [-10, 9.5, 22, 22, 237], [11, -11, 20, 19, 237], [10, 10, 20, 25, 227]] as const;
  for (const [x, z, l, t, h] of shafts) {
    shaft(l, t, 0, h, x, z);
    box(steel, 5, 3, 6, x, h + 0.6, z);
    // Rust-coloured strips on the outer corners.
    box(rust, 1.5, h, 1.5, x + Math.sign(x) * (l / 2 - 2.6), 0, z + Math.sign(z) * (t / 2 + 0.2));
  }
  for (const y of [92, 147]) box(rust, w + 0.8, 2.2, d + 1.4, 0, y, 0);
  // The core with the lit slot at its top and the spire.
  box(pale, 1.2, 252, 19, -5.6, 0, -1);
  box(pale, 1.2, 252, 19, 5.6, 0, -1);
  box(glow, 10, 251, 17.5, 0, 0, -1);
  add(steel, new THREE.CylinderGeometry(0.12, 0.8, 15.5, 10).translate(0, 258.75, -1));
  // Entrance: a glazed lobby with a canopy on every long side.
  for (const s of [-1, 1]) {
    box(steel, w * 0.5, 0.5, 6, 0, 7, s * (d / 2 + 3));
    box(rust, w * 0.5, 1.1, 0.3, 0, 7, s * (d / 2 + 6));
  }
  for (const [material, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.position.set(cx, 0, cz);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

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

/** MDIS in Tashkent, the Singapore institute: cream wings on a brick base meeting in a rotunda under a glass dome. */
export function mdis() {
  const group = new THREE.Group();
  const east: XZ[] = [[-6425, 4630], [-6413, 4635], [-6409, 4626], [-6367, 4643], [-6377, 4666], [-6404, 4655], [-6407, 4661], [-6413, 4659], [-6410, 4651], [-6419, 4648]];
  const south: XZ[] = [[-6425, 4630], [-6419, 4648], [-6426, 4650], [-6431, 4660], [-6405, 4670], [-6427, 4724], [-6465, 4709], [-6482, 4712], [-6457, 4649], [-6443, 4655], [-6435, 4635]];
  const cream = new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: 0.8 });
  const brick = new THREE.MeshStandardMaterial({ color: '#80483c', roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: '#2b5060', metalness: 0.7, roughness: 0.12 });
  const roofing = new THREE.MeshStandardMaterial({ color: '#d8d6d0', roughness: 0.95 });
  const step = new THREE.MeshStandardMaterial({ color: '#8f8a84', roughness: 0.9 });
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (m: THREE.Material, g: THREE.BufferGeometry) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    parts.set(m, [...(parts.get(m) ?? []), flat]);
  };
  const block = (ring: XZ[], from: number, to: number, m: THREE.Material) => {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    add(m, new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, from, 0));
  };
  const area = (ring: XZ[]) => ring.reduce((sum, [x, z], i) => sum + ring[(i + ring.length - 1) % ring.length][0] * z - x * ring[(i + ring.length - 1) % ring.length][1], 0);
  /** Something on a wall: `at` metres along it. */
  const onWall = (a: XZ, b: XZ, outward: number, at: number, y: number, w: number, h: number, depth: number, m: THREE.Material) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const out = depth / 2 - 0.05;
    add(m, new THREE.BoxGeometry(w, h, depth).rotateY(-Math.atan2(uz, ux)).translate(a[0] + ux * at + uz * outward * out, y + h / 2, a[1] + uz * at - ux * outward * out));
  };
  for (const [ring, height, floors] of [[east, 15, 3], [south, 10, 1]] as const) {
    block(ring, 0, 1.7, brick);
    block(ring, 1.7, height, cream);
    block(ring, height, height + 0.12, roofing);
    const outward = Math.sign(area(ring));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      onWall(a, b, outward, length / 2, height - 0.2, length + 0.5, 0.8, 0.55, cream);
      if (length < 5) return;
      if (floors === 1) {
        // Tall panes between piers.
        for (let at = 2; at < length - 1.5; at += 2.7) onWall(a, b, outward, at, 2.4, 1.75, 5.8, 0.18, glass);
        for (let at = 3.35; at < length - 1.5; at += 2.7) onWall(a, b, outward, at, 1.7, 0.5, 7.2, 0.5, cream);
      } else {
        for (let f = 0; f < floors; f++) onWall(a, b, outward, length / 2, 2.6 + f * 4.2, length * 0.78, 2.6, 0.2, glass);
        for (let f = 1; f < floors; f++) onWall(a, b, outward, length / 2, 1.4 + f * 4.2, length + 0.2, 0.3, 0.35, cream);
      }
    });
  }
  // Skylights on the long wing.
  for (let i = 0; i < 3; i++) add(glass, new THREE.CylinderGeometry(2, 2, 22, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(-0.38).translate(-6440 - i * 1, 10, 4668 + i * 13));

  // The rotunda: steps, eight pairs of columns, a drum with the name, a ribbed glass dome.
  const [cx, cz] = [-6433, 4626];
  for (let i = 0; i < 8; i++) add(step, new THREE.CylinderGeometry(9.4 + (7 - i) * 0.42, 9.4 + (7 - i) * 0.42, 0.2 * (i + 1), 48).translate(cx, 0.1 * (i + 1), cz));
  for (let i = 0; i < 8; i++) for (const d of [-0.1, 0.1]) {
    const a = (i / 8) * Math.PI * 2 + 0.2 + d;
    add(cream, new THREE.CylinderGeometry(0.42, 0.5, 6.4, 14).translate(cx + Math.cos(a) * 7, 4.8, cz + Math.sin(a) * 7));
  }
  add(cream, new THREE.CylinderGeometry(8, 8, 2.1, 56).translate(cx, 9, cz));
  add(cream, new THREE.CylinderGeometry(8.5, 8.2, 0.4, 56).translate(cx, 10.2, cz));
  add(glass, new THREE.CylinderGeometry(4.3, 4.3, 6.4, 24).translate(cx, 4.8, cz));
  add(cream, new THREE.CylinderGeometry(5, 5, 1.5, 40).translate(cx, 11, cz));
  add(cream, new THREE.SphereGeometry(0.4, 12, 8).translate(cx, 16.9, cz));
  add(cream, new THREE.CylinderGeometry(0.05, 0.12, 2.4, 8).translate(cx, 18.2, cz));
  for (let i = 0; i < 12; i++) add(cream, new THREE.TorusGeometry(4.75, 0.09, 5, 20, Math.PI).rotateY((i / 12) * Math.PI).translate(cx, 11.7, cz));
  for (const [x, z, css] of [[-6446, 4616, '#1e8fc4'], [-6444, 4613, '#d8232a']] as const) {
    add(cream, new THREE.CylinderGeometry(0.06, 0.08, 10, 8).translate(x, 5, z));
    add(new THREE.MeshStandardMaterial({ color: css, side: THREE.DoubleSide }), new THREE.PlaneGeometry(2.2, 1.3).translate(x + 1.1, 9.2, z));
  }
  for (const [material, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx, 11.7, cz), new THREE.MeshStandardMaterial({ color: '#b9d6dc', metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  // The name runs round the drum, on the side of the steps.
  const name = new THREE.Mesh(new THREE.CylinderGeometry(8.06, 8.06, 1.5, 40, 1, true, Math.PI * 0.72, Math.PI * 0.75).translate(cx, 9, cz), new THREE.MeshStandardMaterial({ map: lettering('MDIS in Tashkent'), transparent: true, roughness: 0.6 }));
  group.add(dome, name);
  return group;
}
