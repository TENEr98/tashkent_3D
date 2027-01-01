import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Points, Sport } from '../types.ts';

export interface Pitch {
  /** Painted on the ground; the colour carries the alpha of the soft edge. */
  surface: THREE.BufferGeometry;
  /** Real grass, or a laid court. */
  natural: boolean;
  lines: THREE.BufferGeometry;
  /** Posts and bars. */
  frames: THREE.BufferGeometry | null;
  /** Nets and mesh fences, for a see-through texture: one repeat is a metre. */
  nets: THREE.BufferGeometry | null;
}

const noise = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth patches of about `size` metres. */
function patches(x: number, y: number, size: number) {
  const [u, v] = [x / size, y / size];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [f, g] = [u - i, v - j].map(t => t * t * (3 - 2 * t));
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(noise(i, j), noise(i + 1, j), f), THREE.MathUtils.lerp(noise(i, j + 1), noise(i + 1, j + 1), f), g);
}

/** Paint of hard courts: inside the lines and around them. */
const COURTS: Record<Exclude<Sport, 'soccer'>, [string, string][]> = {
  tennis: [['#3f6f8f', '#4d7a5a'], ['#a5563c', '#8f4a35'], ['#4d7a5a', '#3f6650']],
  basketball: [['#a35a3e', '#5b6f63'], ['#4a6b86', '#8d5a45'], ['#7c7d7b', '#6d6e6c']],
  volleyball: [['#cdb78a', '#c2ac80'], ['#4a6b86', '#5c7a68']],
  other: [['#77796f', '#6d6f66'], ['#5d7560', '#56695a']],
};

/** A playing field in the rectangle that fits its outline (decimetres); null when the outline is no rectangle. */
export function pitch(p: Points, sport: Sport): Pitch | null {
  const n = p.length / 2;
  let longest = 0;
  let angle = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [dx, dz] = [p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]];
    if (Math.hypot(dx, dz) > longest) [longest, angle] = [Math.hypot(dx, dz), Math.atan2(dz, dx)];
  }
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let [u0, u1, v0, v1, area] = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
    const [u, v] = [(p[i * 2] * c + p[i * 2 + 1] * s) / 10, (p[i * 2 + 1] * c - p[i * 2] * s) / 10];
    [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
  }
  // The longest edge may be the short side of a cut-off corner; the long side of the field runs along u.
  if (v1 - v0 > u1 - u0) {
    angle += Math.PI / 2;
    [u0, u1, v0, v1] = [v0, v1, -u1, -u0];
  }
  const [L, W] = [(u1 - u0) / 2, (v1 - v0) / 2];
  if (Math.abs(area) / 200 < L * W * 4 * 0.8 || W < 3) return null;
  const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const place = new THREE.Matrix4().makeRotationY(-angle).setPosition(cu * Math.cos(angle) - cv * Math.sin(angle), 0, cu * Math.sin(angle) + cv * Math.cos(angle));
  const seed = Math.abs(Math.round(p[0] * 7 + p[1] * 13));
  const natural = sport === 'soccer' && L > 32;

  // The field of play lies inside the outline, as mapped fields include their margins.
  const inset = natural ? 1.5 : sport === 'soccer' ? 0.8 : Math.min(3, W * 0.22);
  const [l, w] = [L - inset, W - inset];

  // ---------- ground ----------
  const fade = natural ? 4 : 0;
  const [along, across] = natural ? [Math.round((L + fade) / 1.4), Math.round((W + fade) / 1.7)] : [Math.round(L), Math.round(W)].map(v => Math.max(4, Math.min(24, v)));
  const surface = new THREE.PlaneGeometry((L + fade) * 2, (W + fade) * 2, along, across).rotateX(-Math.PI / 2);
  const at = surface.getAttribute('position');
  const uv = surface.getAttribute('uv');
  const tint = new Float32Array(at.count * 4);
  const colour = new THREE.Color();
  const dirt = new THREE.Color('#c3a985');
  const pair = sport === 'soccer' ? null : COURTS[sport][seed % COURTS[sport].length];
  const [court, apron] = pair ? pair.map(v => new THREE.Color(v)) : [null, null];
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    let alpha = 1;
    if (natural) {
      // Mown across the field, five and a half metres a stripe, faintly; bald where everybody runs.
      const stripe = Math.floor((x + L) / 5.5) % 2 ? 1.05 : 0.95;
      const worn = Math.max(
        1 - Math.hypot((Math.abs(x) - (l - 2)) / 7, z / 6),
        (1 - Math.hypot(x / 7, z / 7)) * 0.5,
        (1 - Math.hypot((Math.abs(x) - (l - 11)) / 4, z / 4)) * 0.6,
        patches(x + seed, z, 11) - 0.78,
        0,
      );
      colour.setRGB(0.62, 0.98, 0.42).multiplyScalar(stripe * (0.88 + patches(x, z + seed, 6) * 0.24)).lerp(dirt, Math.min(0.85, worn * 1.1));
      const out = Math.max(Math.abs(x) - L, Math.abs(z) - W, 0);
      alpha = 1 - THREE.MathUtils.smoothstep(out + Math.min(1, out) * patches(x, z, 3) * 1.6, 0.4, fade);
    } else if (sport === 'soccer') colour.setRGB(0.17, 0.33, 0.13).multiplyScalar(0.94 + patches(x + seed, z, 5) * 0.12);
    else colour.copy(Math.abs(x) <= l && Math.abs(z) <= w ? court! : apron!).multiplyScalar(0.93 + patches(x, z + seed, 4) * 0.14);
    tint.set([colour.r, colour.g, colour.b, alpha], i * 4);
    uv.setXY(i, (x + seed) / 9, z / 9);
  }
  surface.setAttribute('color', new THREE.BufferAttribute(tint, 4));

  // ---------- lines ----------
  const pieces: THREE.BufferGeometry[] = [];
  const thick = natural ? 0.12 : 0.07;
  const line = (x0: number, z0: number, x1: number, z1: number) => pieces.push(new THREE.PlaneGeometry(Math.abs(x1 - x0) + thick, Math.abs(z1 - z0) + thick).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
  const frame = (x0: number, z0: number, x1: number, z1: number) => {
    line(x0, z0, x1, z0);
    line(x0, z1, x1, z1);
    line(x0, z0, x0, z1);
    line(x1, z0, x1, z1);
  };
  const arc = (x: number, r: number, from = 0, sweep = Math.PI * 2) => pieces.push(new THREE.RingGeometry(r - thick / 2, r + thick / 2, 40, 1, from, sweep).rotateX(-Math.PI / 2).translate(x, 0, 0));

  // ---------- goals, hoops, nets, fences ----------
  const bars: THREE.BufferGeometry[] = [];
  const nets: THREE.BufferGeometry[] = [];
  const bar = (a: [number, number, number], b: [number, number, number], thickness: number) => {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    bars.push(new THREE.CylinderGeometry(thickness, thickness, from.distanceTo(to), 6, 1, true).applyQuaternion(turn).translate(...from.add(to).multiplyScalar(0.5).toArray()));
  };
  /** A flat net through four corners, textured by the metre. */
  const net = (a: [number, number, number], b: [number, number, number], d: [number, number, number], e: [number, number, number]) => {
    const [A, B, D] = [a, b, d].map(v => new THREE.Vector3(...v));
    const [long, high] = [A.distanceTo(B), A.distanceTo(D)];
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...d, ...d, ...b, ...e]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, long, 0, 0, high, 0, high, long, 0, long, high]), 2));
    g.computeVertexNormals();
    nets.push(g);
  };
  const middleNet = (half: number, top: number) => {
    for (const z of [-half, half]) bar([0, 0, z], [0, top + 0.05, z], 0.05);
    bar([0, top, -half], [0, top, half], 0.025);
    net([0, sport === 'volleyball' ? top - 1 : 0.05, -half], [0, sport === 'volleyball' ? top - 1 : 0.05, half], [0, top, -half], [0, top, half]);
  };

  if (sport === 'soccer') {
    frame(-l, -w, l, w);
    line(0, -w, 0, w);
    // Real proportions of a full-size field, shrunk with the smaller ones.
    const k = Math.min(1, l / 52.5, w / 34);
    arc(0, 9.15 * k);
    for (const side of [-1, 1]) {
      if (natural) {
        frame(side * l, -20.15 * k, side * (l - 16.5 * k), 20.15 * k);
        frame(side * l, -9.16 * k, side * (l - 5.5 * k), 9.16 * k);
        arc(side * (l - 11 * k), 9.15 * k, side > 0 ? Math.PI - 0.92 : -0.92, 1.84);
        for (const z of [-w, w]) {
          bar([side * l, 0, z], [side * l, 1.5, z], 0.025);
        }
      } else arc(side * l, Math.min(6, w * 0.6), side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
      const [half, high, deep] = natural ? [3.66, 2.44, 2] : [1.5, 2, 1];
      const [x, back] = [side * l, side * (l + deep)];
      bar([x, 0, -half], [x, high, -half], 0.06);
      bar([x, 0, half], [x, high, half], 0.06);
      bar([x, high, -half], [x, high, half], 0.06);
      const shelf = side * (l + deep * 0.4);
      for (const z of [-half, half]) {
        bar([x, high, z], [shelf, high, z], 0.03);
        bar([shelf, high, z], [back, 0, z], 0.03);
        net([x, 0, z], [back, 0, z], [x, high, z], [shelf, high, z]);
      }
      bar([back, 0.03, -half], [back, 0.03, half], 0.03);
      net([back, 0, -half], [back, 0, half], [shelf, high, -half], [shelf, high, half]);
      net([shelf, high, -half], [shelf, high, half], [x, high, -half], [x, high, half]);
    }
  } else if (sport === 'tennis') {
    const [a, b] = [Math.min(l, 11.885), Math.min(w, 5.485)];
    frame(-a, -b, a, b);
    for (const z of [-b * 0.75, b * 0.75]) line(-a, z, a, z);
    for (const x of [-a * 0.54, a * 0.54]) line(x, -b * 0.75, x, b * 0.75);
    line(-a * 0.54, 0, a * 0.54, 0);
    middleNet(b + 0.9, 1);
  } else if (sport === 'basketball') {
    const [a, b] = [Math.min(l, 14), Math.min(w, 7.5)];
    frame(-a, -b, a, b);
    line(0, -b, 0, b);
    arc(0, 1.8);
    for (const side of [-1, 1]) {
      frame(side * a, -2.45, side * (a - 5.8), 2.45);
      arc(side * (a - 5.8), 1.8, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
      if (b > 7) arc(side * (a - 1.6), 6.75, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
      bar([side * (a + 1), 0, 0], [side * (a + 1), 3.2, 0], 0.09);
      bar([side * (a + 1), 3.2, 0], [side * (a - 1.1), 3.4, 0], 0.06);
      bars.push(new THREE.BoxGeometry(0.05, 1.05, 1.8).translate(side * (a - 1.2), 3.45, 0), new THREE.TorusGeometry(0.23, 0.02, 5, 14).rotateX(Math.PI / 2).translate(side * (a - 1.6), 3.05, 0));
    }
  } else if (sport === 'volleyball') {
    const [a, b] = [Math.min(l, 9), Math.min(w, 4.5)];
    frame(-a, -b, a, b);
    line(0, -b, 0, b);
    for (const x of [-a / 3, a / 3]) line(x, -b, x, b);
    middleNet(b + 0.6, 2.43);
  } else frame(-l, -w, l, w);

  // Courts and small fields stand in a cage; two gates are left open.
  if (!natural && sport !== 'other') {
    const high = sport === 'volleyball' ? 2.5 : 4;
    const [x, z] = [L + 0.4, W + 0.4];
    const side = (a: [number, number], b: [number, number]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const posts = Math.max(2, Math.round(length / 3));
      const gate = Math.floor(posts / 2);
      const spot = (i: number): [number, number] => [a[0] + ((b[0] - a[0]) * i) / posts, a[1] + ((b[1] - a[1]) * i) / posts];
      for (let i = 0; i < posts; i++) {
        const [q, r] = [spot(i), spot(i + 1)];
        bar([q[0], 0, q[1]], [q[0], high, q[1]], 0.035);
        bar([q[0], high, q[1]], [r[0], high, r[1]], 0.025);
        const low = i === gate && a[1] !== b[1] ? 2.1 : 0.05;
        net([q[0], low, q[1]], [r[0], low, r[1]], [q[0], high, q[1]], [r[0], high, r[1]]);
      }
    };
    side([-x, -z], [x, -z]);
    side([x, -z], [x, z]);
    side([x, z], [-x, z]);
    side([-x, z], [-x, -z]);
  }
  const join = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g))).applyMatrix4(place) : null);
  return { natural, surface: surface.applyMatrix4(place), lines: join(pieces)!, frames: join(bars), nets: join(nets) };
}
