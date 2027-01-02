import * as THREE from 'three';
import { arch, type Model, type XZ } from './kit.ts';
import type { Look } from './looks.ts';

// Rolling stock of the railway museum, drawn after photographs of these very engines. The front looks along +x, wheels stand at y = 0.

const BLACK = 'shine#17191b', IRON = 'shine#2c3033', RED = 'shine#a51d1a', WHITE = 'shine#e6e6df', STEEL = 'shine#a3a9ac', GOLD = 'shine#e3bd3f', GLASS = 'shine#1b262d';
const both = [-1, 1] as const;

/** Flat rings and discs on the outer side of a wheel. */
const ring = (m: Model, look: Look, inner: number, outer: number, x: number, y: number, z: number, s: number, parts = 16) =>
  m.add(look, (inner ? new THREE.RingGeometry(inner, outer, parts) : new THREE.CircleGeometry(outer, parts)).rotateY(s > 0 ? 0 : Math.PI).translate(x, y, z));

function wheels(m: Model, x: number, r: number, { gauge = 0.76, spokes = 0, centre = IRON as Look, rim = WHITE as Look } = {}) {
  const parts = r > 0.55 ? 16 : 11;
  for (const s of both) {
    const z = s * (gauge + 0.07);
    m.add(BLACK, new THREE.CylinderGeometry(r, r, 0.14, parts, 1, true).rotateX(Math.PI / 2).translate(x, r, s * gauge));
    ring(m, spokes ? BLACK : centre, 0, r * 0.95, x, r, z - s * 0.03, s, parts);
    if (r > 0.55) ring(m, rim, r * 0.88, r, x, r, z, s);
    else m.fine(() => ring(m, rim, r * 0.86, r, x, r, z, s, parts));
    if (spokes) m.fine(() => {
      for (let i = 0; i < spokes; i++) m.add(centre, new THREE.PlaneGeometry(r * 0.13, r * 0.8).translate(0, r * 0.45, 0).rotateZ((i / spokes) * Math.PI * 2).rotateY(s > 0 ? 0 : Math.PI).translate(x, r, z - s * 0.01));
      ring(m, centre, 0, r * 0.26, x, r, z, s, 10);
    });
  }
}
/** A bogie: a cast frame between wheels. */
function bogie(m: Model, x: number, axles: number, pitch = 1.85, r = 0.525, rim: Look = WHITE) {
  const half = ((axles - 1) * pitch) / 2;
  for (let i = 0; i < axles; i++) wheels(m, x - half + i * pitch, r, { rim });
  for (const s of both) {
    m.box(BLACK, half * 2 + 0.9, 0.24, 0.16, x, r + 0.12, s * 1.02);
    m.fine(() => {
      for (let i = 0; i < axles; i++) m.box(IRON, 0.42, 0.42, 0.26, x - half + i * pitch, r - 0.2, s * 1.06);
      for (let i = 1; i < axles; i++) m.box(IRON, 0.62, 0.34, 0.2, x - half + (i - 0.5) * pitch, r - 0.02, s * 1.04);
    });
  }
  m.box(BLACK, half * 2 + 0.6, 0.3, 1.5, x, r + 0.15, 0);
}
/** Beam with a coupler, and a cowcatcher of bars if it is a front. */
function beam(m: Model, x: number, s: 1 | -1, { look = RED as Look, bars = 9, y = 0.98, w = 2.9 } = {}) {
  m.box(look, 0.16, 0.46, w, x, y, 0);
  m.fine(() => {
    m.box(BLACK, 0.7, 0.3, 0.42, x + s * 0.35, y + 0.02, 0);
    for (let i = 0; i < bars; i++) {
      const z = (i / (bars - 1) - 0.5) * (w - 0.5);
      m.bar(look, [x + s * 0.05, y, z], [x + s * (0.75 - Math.abs(z) * 0.28), 0.14, z * 0.94], 0.05, 0.05, 4);
    }
    if (bars) for (const side of both) m.bar(look, [x + s * 0.78, 0.18, 0], [x + s * 0.36, 0.18, side * (w / 2 - 0.25)], 0.05, 0.05, 4);
  });
}
const lamp = (m: Model, x: number, y: number, z: number, r: number) => {
  m.bar(BLACK, [x - 0.34, y, z], [x, y, z], r * 0.8, r, 12);
  m.add('glow#f3ead0', new THREE.CircleGeometry(r * 0.88, 14).rotateY(Math.PI / 2).translate(x + 0.01, y, z));
};
const star = (m: Model, look: Look, x: number, y: number, r: number, points = 5, inner = 0.42) => {
  const p = Array.from({ length: points * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / points;
    return new THREE.Vector2(Math.cos(a) * (i % 2 ? r * inner : r), Math.sin(a) * (i % 2 ? r * inner : r));
  });
  m.add(look, new THREE.ShapeGeometry(new THREE.Shape(p)).rotateY(Math.PI / 2).translate(x, y, 0));
};

export interface Steam {
  /** Length of the engine and of its tender, metres. */
  l: number;
  t: number;
  /** Axles in front, driven, behind; radius of the driven wheels. */
  axles: [lead: number, driven: number, trail: number];
  r: number;
  /** Radius of the boiler and height of its axis. */
  b: number;
  c: number;
  body?: Look;
  /** Axles of the tender and its colour. */
  under?: number;
  coal?: Look;
  /** Domes on the boiler, or one long casing over them. */
  domes?: number;
  casing?: boolean;
  funnel?: number;
  /** Streamlined, with tall wings at the front. */
  wings?: boolean;
  /** Carries its water at the sides, no tender. */
  tank?: boolean;
  /** Track of 750 mm. */
  narrow?: boolean;
}

/** A steam engine with its tender; the middle of both is at x = 0. */
export function steam(m: Model, { l, t, axles: [lead, n, trail], r, b, c, body = BLACK, under = 4, coal = body, domes = 2, casing = false, funnel = 0.9, wings = false, tank = false, narrow = false }: Steam) {
  const k = narrow ? 0.62 : 1;
  const gauge = narrow ? 0.4 : 0.76;
  const w = 2.9 * k + (narrow ? 0.2 : 0);
  const front = (l + t) / 2;
  const small = 0.45 * k + 0.05;
  const pitch = r * 2 + 0.13;
  const first = front - (tank ? 2.3 : 1.55 * k + 0.5) - (lead ? lead * (small * 2 + 0.35) - 0.1 : 0);
  const last = first - (n - 1) * pitch;
  const back = front - l;
  const deck = r * 2 + 0.16;
  // Frame, wheels, rods.
  m.box(BLACK, l - 0.8, 0.42 * k, 1.05 * k, back + l / 2, r + 0.1, 0);
  for (let i = 0; i < n; i++) wheels(m, first - i * pitch, r, { gauge, spokes: 10, centre: RED });
  for (let i = 0; i < lead; i++) wheels(m, first + r + small + 0.12 + i * (small * 2 + 0.25), small, { gauge, spokes: 8, centre: RED });
  for (let i = 0; i < trail; i++) wheels(m, last - r - small - 0.25 - i * (small * 2 + 0.25), small, { gauge, spokes: 8, centre: RED });
  const pistons = first + r + 0.75 * k + (lead ? 0.35 : 0);
  m.fine(() => { for (const s of both) {
    const z = s * (gauge + 0.2);
    m.box(STEEL, (n - 1) * pitch + 0.2, 0.13, 0.07, (first + last) / 2, r - 0.32, z);
    m.bar(STEEL, [pistons - 0.3, r + 0.02, z + s * 0.12], [first - Math.floor(n / 2) * pitch, r - 0.26, z + s * 0.12], 0.06, 0.08, 6);
    m.bar(STEEL, [first - Math.floor(n / 2) * pitch, r - 0.26, z + s * 0.14], [first - Math.floor(n / 2) * pitch + 0.45, r + 0.62, z + s * 0.1], 0.045, 0.045, 5);
    m.bar(STEEL, [first - Math.floor(n / 2) * pitch + 0.45, r + 0.62, z + s * 0.1], [pistons, r + 0.5, z + s * 0.1], 0.04, 0.04, 5);
    m.bar(BLACK, [pistons - 0.45 * k, r + 0.05, z + s * 0.12], [pistons + 0.75 * k, r + 0.05, z + s * 0.12], 0.36 * k + 0.04, 0.36 * k + 0.04, 14);
    m.bar(BLACK, [pistons - 0.35 * k, r + 0.62 * k, z + s * 0.05], [pistons + 0.65 * k, r + 0.62 * k, z + s * 0.05], 0.2 * k, 0.2 * k, 10);
    m.bar(WHITE, [front - 1.2 * k, c + b * 0.55, s * (b + 0.08)], [back + 2.6 * k, c + b * 0.55, s * (b + 0.08)], 0.025, 0.025, 4);
  } });
  for (const s of both) {
    // Running board with its red edge.
    m.box(BLACK, l - 1.2, 0.06, w / 2 - b * 0.7, back + l / 2 - 0.1, deck, s * (w / 4 + b * 0.35));
    m.box(RED, l - 1.2, 0.13, 0.05, back + l / 2 - 0.1, deck - 0.08, s * (w / 2));
  }
  beam(m, front - 0.42, 1, { y: 0.98 * (narrow ? 0.6 : 1), w: w - 0.1, bars: tank ? 0 : 9 });
  // Boiler: firebox, barrel in rings, smokebox with a door.
  const smoke = front - 1.05 * k - 0.15;
  const belly = back + (tank ? 1.9 : 2.5 * k + 0.3);
  m.bar(body, [belly, c, 0], [smoke - 1.7 * k, c, 0], b * 1.02, b, 20);
  m.bar(BLACK, [smoke - 1.7 * k, c, 0], [smoke, c, 0], b * 1.04, b * 1.04, 20);
  if (!tank) m.box(BLACK, 1.9 * k, b + 0.1, b * 1.9, belly + 1 * k, deck, 0);
  m.bar(BLACK, [smoke, c, 0], [smoke + 0.12, c, 0], b * 0.78, b * 0.7, 16);
  star(m, wings || casing ? RED : GOLD, smoke + 0.16, c, b * (wings || casing ? 0.5 : 0.62), wings || casing ? 5 : 12, wings || casing ? 0.42 : 0.62);
  if (!wings && !casing) m.add(RED, new THREE.CircleGeometry(b * 0.32, 14).rotateY(Math.PI / 2).translate(smoke + 0.17, c, 0));
  m.fine(() => { for (let x = belly + 0.8; x < smoke - 1.6 * k; x += 1.6) m.add(body === BLACK ? 'shine#77705a' : GOLD, new THREE.CylinderGeometry(b * 1.035, b * 1.035, 0.07, 18, 1, true).rotateZ(Math.PI / 2).translate(x, c, 0)); });
  // Chimney, domes, whistle, the big lamp.
  const top = c + b;
  const at = smoke - 0.85 * k;
  m.turned(BLACK, [[0.24 * k + 0.02, -0.3], [0.22 * k + 0.02, 0.1], [0.24 * k + 0.02, funnel * 0.8], [0.33 * k + 0.02, funnel * 0.9], [0.33 * k + 0.02, funnel], [0.2 * k, funnel]], at, top, 0, 12);
  if (casing) {
    m.box(body, smoke - belly - 1.4, 0.42, 0.8, (smoke + belly) / 2 - 0.5, top - 0.1, 0);
    m.bar(body, [belly + 0.4, top + 0.32, 0], [smoke - 1.2, top + 0.32, 0], 0.4, 0.4, 12);
  } else for (let i = 0; i < domes; i++) m.turned(i ? body : BLACK, [[0.42 * k + 0.03, -0.25], [0.42 * k + 0.03, 0.42 * k], [0.34 * k, 0.6 * k], [0, 0.68 * k]], at - 1.35 * k - (i * (at - belly - 2.4 * k)) / domes, top, 0, 12);
  lamp(m, smoke + 0.1, top + 0.24, 0, 0.27 * k + 0.04);
  m.fine(() => { for (const s of both) lamp(m, front - 0.2, 1.52 * (narrow ? 0.62 : 1), s * (w / 2 - 0.4), 0.15); });
  // Cab with a round roof and two windows a side.
  const [cl, ch] = [1.9 * k + 0.25, 1.95 * k + 0.4];
  const cx = back + cl / 2 + 0.25;
  const paint = body === BLACK ? BLACK : body;
  m.box(paint, cl, ch, w, cx, deck, 0);
  m.fine(() => { for (const s of both) {
    for (const d of [-0.24, 0.24]) {
      m.box(WHITE, cl * 0.38, ch * 0.36, 0.03, cx + d * cl, deck + ch * 0.52, s * (w / 2));
      m.box(GLASS, cl * 0.31, ch * 0.29, 0.05, cx + d * cl, deck + ch * 0.555, s * (w / 2));
    }
    m.box(RED, 0.3, 0.05, 0.3, cx, 0.45, s * (w / 2 - 0.15));
  } });
  m.within(cx, 0, 90, () => m.panel(paint, arch(w + 0.24, 0.62, 0.02, true), cl + 0.5, 0, deck + ch, -cl / 2 - 0.25));
  if (tank) {
    for (const s of both) m.box(body, l * 0.66, 1.25, 0.62, front - 0.5 - l * 0.44, deck, s * (w / 2 - 0.31));
    m.box(body, 1.1, ch * 0.72, w, back + 0.3, deck, 0);
    return beam(m, back - 0.2, -1, { bars: 0 });
  }
  if (wings) for (const s of both) {
    // Green shields from the beam to the cab, ribbed, with the skyline casing over the boiler.
    const side: XZ[] = [[-2.1, 0], [0.15, 0], [-0.45, 3.1], [-1.1, 3.55], [-2.1, 3.3]];
    m.panel(body, side, 0.06, front - 0.75, 1.15, s * 1.42 - 0.03);
    for (let i = 0; i < 6; i++) m.box(body, 1.9 - i * 0.12, 0.05, 0.12, front - 1.95 + i * 0.02, 1.5 + i * 0.5, s * 1.45);
    m.box(body, l - 4.6, 0.6, 0.05, back + l / 2 - 0.5, deck - 0.2, s * 1.48);
    m.box(body, l - 4.2, 0.5, 0.08, back + l / 2 - 0.3, top + 0.02, s * 0.46);
  }
  // Tender.
  const tl = t - 0.7;
  const tx = -front + tl / 2 + 0.25;
  const floor = narrow ? 0.85 : 1.35;
  const high = narrow ? 1.15 : 1.75;
  m.box(IRON, tl, 0.25, w - 0.3, tx, floor - 0.25, 0);
  m.box(coal, tl, high, w, tx, floor, 0);
  m.box(coal, tl * 0.62, high * 0.34, w * 0.8, tx + tl * 0.17, floor + high, 0);
  m.box('shine#0c0d0e', tl * 0.58, 0.06, w * 0.7, tx + tl * 0.17, floor + high * 1.34, 0);
  m.fine(() => { for (const s of both) for (const y of [0.08, high - 0.12]) m.box(coal === BLACK ? RED : GOLD, tl - 0.1, 0.05, 0.03, tx, floor + y, s * (w / 2)); });
  const [near, far] = [Math.ceil(under / 2), Math.floor(under / 2)];
  const tr = narrow ? 0.3 : 0.52;
  for (const [count, side] of [[near, 1], [far, -1]] as const) for (let i = 0; i < count; i++) wheels(m, tx + side * (tl * 0.29) + (i - (count - 1) / 2) * (tr * 2 + 0.55) * (narrow ? 0.8 : 1), tr, { gauge, centre: RED });
  for (const s of both) m.box(BLACK, tl * 0.86, 0.22, 0.12, tx, tr, s * (gauge + 0.24));
  beam(m, -front + 0.25, -1, { y: 0.98 * (narrow ? 0.6 : 1), w: w - 0.1, bars: 0 });
}

export interface Diesel {
  l: number;
  /** Axles of a bogie; without bogies, all of them stand between the frames. */
  axles: number;
  body: Look;
  roof?: Look;
  /** Bands along the side: colour, from, height. */
  bands: [Look, number, number][];
  /** A cab at one end or at both, a hood behind it, or an old electric with platforms at the ends. */
  kind: 'cab' | 'hood' | 'box';
  nose?: Look;
  h?: number;
  rigid?: boolean;
  /** Collectors on the roof. */
  bows?: boolean;
  low?: boolean;
}

const RAIL: Look = 'shine#d8b84a';
/** Diesel and electric engines, and railcars: a body on bogies. */
export function diesel(m: Model, { l, axles, body, roof = 'shine#9aa3a5', bands, kind, nose = body, h = 3.05, rigid = false, bows = false, low = false }: Diesel) {
  const [w, floor] = low ? [2.2, 0.8] : [3, 1.25];
  const half = l / 2;
  if (rigid) for (let i = 0; i < axles; i++) wheels(m, (i - (axles - 1) / 2) * 1.7, 0.5, { spokes: 10, centre: RED });
  else for (const s of both) bogie(m, s * (l * (low ? 0.29 : 0.31)), axles, low ? 1.2 : 1.85, low ? 0.36 : 0.525);
  if (!rigid) m.box(IRON, l * 0.2, 0.62, w - 0.7, 0, 0.45, 0);
  m.box(kind === 'hood' ? RED : BLACK, l - 0.7, 0.3, w, 0, floor - 0.3, 0);
  for (const s of both) beam(m, s * (half - 0.38), s, { y: low ? 0.62 : 0.98, w: w - 0.1, bars: low ? 0 : 9 });
  /** Side view of the body from x0 to x1 as a barrel with a round roof. */
  const hull = (look: Look, x0: number, x1: number, high: number, wide: number, rise = 0.42) => {
    m.box(look, x1 - x0, high, wide, (x0 + x1) / 2, floor, 0);
    m.within((x0 + x1) / 2, 0, 90, () => m.panel(roof, arch(wide + 0.08, rise, 0.01, true), x1 - x0 + 0.06, 0, floor + high, -(x1 - x0) / 2 - 0.03));
  };
  const strips = (x0: number, x1: number, wide: number) => { for (const [look, y, high] of bands) for (const s of both) m.box(look, x1 - x0, high, 0.03, (x0 + x1) / 2, floor + y, (s * wide) / 2); };
  if (kind === 'cab' || kind === 'box') {
    const end = half - (kind === 'box' ? 1.35 : 0.75);
    hull(body, -end, end, h, w);
    strips(-end, end, w);
    for (const s of both) {
      // The face leans back over the windows and is rounded in plan.
      if (kind === 'cab') {
        const face: XZ[] = [[0, 0], [0.62, 0], [0.7, h * 0.5], [0.3, h * 0.94], [0, h + 0.1]];
        for (const [z0, depth, reach] of [[0, w * 0.62, 1], [w * 0.4, w * 0.2, 0.72], [-w * 0.4, w * 0.2, 0.72]]) m.panel(nose, face.map(([x, y]): XZ => [s * x * reach, y]), depth, s * end, floor, z0 - depth / 2);
        for (const z of [-0.66, 0.66]) m.within(s * (end + 0.52), 0, 0, () => m.add(GLASS, new THREE.PlaneGeometry(1.14, h * 0.27).rotateX(-0.6).rotateY((s * Math.PI) / 2).translate(0.03 * s, floor + h * 0.72, z)));
        for (const [look, y, high] of bands) m.box(look, 0.06, high, w * 0.6, s * (end + 0.66), floor + y * 0.94, 0);
      } else {
        m.box(BLACK, 1.1, 0.1, w - 0.2, s * (half - 0.8), floor, 0);
        for (const z of [-0.95, 0.95]) m.box(WHITE, 0.05, 0.85, 0.75, s * (end + 0.01), floor + 1.6, z);
        for (const z of [-0.95, 0.95]) m.box(GLASS, 0.07, 0.7, 0.6, s * (end + 0.01), floor + 1.67, z);
        for (const z of [-1.3, 1.3]) m.bar(WHITE, [s * (half - 0.35), floor, z], [s * (half - 0.35), floor + 1.05, z], 0.03, 0.03, 4);
        m.bar(WHITE, [s * (half - 0.35), floor + 1.05, -1.3], [s * (half - 0.35), floor + 1.05, 1.3], 0.03, 0.03, 4);
      }
      if (s > 0) lamp(m, end + (kind === 'cab' ? 0.45 : 0.3), floor + h + 0.28, 0, 0.26);
      for (const z of both) if (s > 0) lamp(m, half - 0.05, floor + 0.35, z * (w / 2 - 0.45), 0.14);
      // Doors, grilles and portholes along the side.
      for (const x of [end - 1.6, -end + 1.6]) m.box(GLASS, 0.62, 0.72, 0.03, x, floor + h * 0.56, s * (w / 2));
      const n = Math.max(2, Math.round((l - 7) / 2.1));
      for (let i = 0; i < n; i++) {
        const x = -end + 3.2 + (i * (end * 2 - 6.4)) / (n - 1);
        if (i % 2) m.box(GLASS, 0.85, 0.5, 0.03, x, floor + h * 0.66, s * (w / 2));
        else m.fine(() => { for (let j = 0; j < 4; j++) m.box(IRON, 1.15, 0.07, 0.04, x, floor + h * 0.56 + j * 0.16, s * (w / 2)); });
      }
    }
    for (let i = 0; i < 3; i++) m.cylinder(IRON, 0.42, 0.42, 0.2, (i - 1) * l * 0.16, floor + h + 0.36, 0, 12);
  } else {
    // A narrow hood in front of the cab, doors and rails along it.
    const cab = -half + (rigid ? 1 : 2.1);
    const [hoodW, length] = [w - 1.05, rigid || low ? 2.1 : 2.4];
    hull(body, cab + length, half - 0.95, h * 0.82, hoodW, 0.3);
    if (!rigid && !low && l > 14) hull(body, -half + 0.8, cab, h * 0.8, hoodW, 0.3);
    strips(cab + length, half - 0.95, hoodW);
    hull(body, cab, cab + length, h, w - 0.16, 0.36);
    m.box(nose, 0.08, h * 0.7, hoodW * 0.86, half - 0.93, floor + 0.05, 0);
    lamp(m, half - 0.62, floor + h * 0.7, 0, 0.25);
    for (const s of both) {
      lamp(m, half - 0.5, floor + 0.38, s * (hoodW / 2 - 0.15), 0.14);
      m.box(GLASS, length * 0.6, h * 0.27, 0.04, cab + length / 2, floor + h * 0.6, s * (w / 2 - 0.08));
      for (const x of [cab - 0.01, cab + length + 0.01]) m.box(GLASS, 0.04, h * 0.25, 0.6, x, floor + h * 0.66, s * (w / 2 - 0.5));
      const x0 = cab + length + 0.2;
      const span = half - 0.55 - x0;
      const posts = Math.max(3, Math.round(span / 1.5));
      m.fine(() => {
      for (let i = 0; i <= posts; i++) m.bar(RAIL, [x0 + (span * i) / posts, floor, s * (w / 2 - 0.05)], [x0 + (span * i) / posts, floor + 1, s * (w / 2 - 0.05)], 0.022, 0.022, 4);
      for (const y of [0.5, 1]) m.bar(RAIL, [x0, floor + y, s * (w / 2 - 0.05)], [half - 0.55, floor + y, s * (w / 2 - 0.05)], 0.022, 0.022, 4);
      m.bar(RAIL, [half - 0.5, floor + 1, s * 0.3], [half - 0.5, floor + 1, s * (w / 2 - 0.05)], 0.022, 0.022, 4);
      const doors = Math.max(3, Math.round(span / 1.1));
      for (let i = 0; i < doors; i++) m.box(i % 3 ? 'shine#174a3a' : IRON, 0.04, h * 0.58, 0.03, x0 + 0.4 + (i * (span - 1.2)) / doors, floor + 0.15, s * (hoodW / 2));
      for (let j = 0; j < 5; j++) m.box(IRON, 1.2, 0.08, 0.04, half - 1.9, floor + 0.55 + j * 0.24, s * (hoodW / 2));
      });
    }
    m.cylinder(IRON, 0.5, 0.5, 0.3, half - 2.4, floor + h * 0.82 + 0.2, 0, 14);
  }
  if (bows) for (const x of [-l * 0.27, l * 0.27]) {
    for (const s of both) {
      m.bar(RED, [x - 0.8, floor + h + 0.5, s * 0.5], [x + 0.2, floor + h + 0.95, s * 0.5], 0.03, 0.03, 4);
      m.bar(RED, [x + 0.8, floor + h + 0.5, s * 0.5], [x - 0.2, floor + h + 0.95, s * 0.5], 0.03, 0.03, 4);
    }
    m.box(STEEL, 0.5, 0.06, 1.7, x, floor + h + 0.98, 0);
  }
}

export interface Coach { l: number; body: Look; band: Look; roof?: Look; low?: boolean; decks?: 1 | 2; rows?: number }
/** A passenger carriage: windows in a pale band, one or two floors. */
export function coach(m: Model, { l, body, band, roof = 'shine#8f979b', low = false, decks = 1, rows = Math.round(l / 2.1) }: Coach) {
  const [w, floor, h] = low ? [2.2, 0.62, 2] : [3.05, decks > 1 ? 0.75 : 1.2, decks > 1 ? 4 : 2.75];
  for (const s of both) bogie(m, s * (l / 2 - (low ? 1.7 : 3.4)), 2, low ? 1.2 : 2.3, low ? 0.36 : 0.475);
  m.box(IRON, l - 0.3, 0.18, w - 0.2, 0, floor - 0.18, 0);
  if (!low) for (const x of [-2, 1.4]) m.box(BLACK, 2.2, 0.5, w - 0.8, x, floor - 0.68, 0);
  m.box(body, l, h, w, 0, floor, 0);
  m.within(0, 0, 90, () => m.panel(roof, arch(w + 0.1, low ? 0.34 : 0.55, 0.02, true), l + 0.1, 0, floor + h, -l / 2 - 0.05));
  for (const s of both) {
    for (let d = 0; d < decks; d++) {
      const y = floor + (h / decks) * d + (h / decks) * 0.4;
      const high = (h / decks) * 0.46;
      m.box(band, l - (low ? 1 : 2.2), high, 0.02, 0, y, s * (w / 2 + 0.005));
      for (let i = 0; i < rows; i++) m.box(GLASS, ((l - 3) / rows) * 0.62, high * 0.78, 0.03, ((i + 0.5) / rows - 0.5) * (l - 3), y + high * 0.11, s * (w / 2 + 0.01));
    }
    for (const x of [-l / 2 + 0.6, l / 2 - 0.6]) {
      m.box(roof, 0.7, h * 0.72 / decks, 0.03, x, floor + 0.05, s * (w / 2));
      m.box(IRON, 0.6, 0.06, 0.3, x, floor - 0.35, s * (w / 2 - 0.1));
    }
    m.box(RED, l, 0.05, 0.03, 0, floor + h * (0.37 / decks), s * (w / 2 + 0.005));
    if (!low) beam(m, s * (l / 2 + 0.05), s, { look: BLACK, bars: 0 });
    m.box(IRON, 0.35, h * 0.7 / decks, 1.1, s * (l / 2 + 0.1), floor + 0.1, 0);
  }
}
