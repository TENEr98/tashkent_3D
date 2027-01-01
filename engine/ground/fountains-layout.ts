import type { Fountain } from './fountains.ts';

// Where the nozzles of a fountain stand and how they throw. The map gives outlines at best, so all of this is invented,
// except the four well-known ones, which follow photographs (looked at, not copied):
//   cotton  Navoi theatre: commons.wikimedia.org/wiki/Category:Cotton_fountain_(Tashkent)
//   arch    Independence square, ponds by the arch: commons.wikimedia.org, "Monument at Mustaqillik maydoni 01.jpg", "Independence square enterence Tashkent.jpg"
//   wall    Independence square, wall of water: "Independence square in Tashkent.jpg", "Uzbek Tashkent Fountains (25894429313).jpg"
//   show    Tashkent City park: 200 m long, up to 80 m high, from uzbekistan.travel/en/o/top-5-most-beautiful-fountains-tashkent; no good photograph found, the figures are ours

type P2 = [x: number, z: number];
export const GRAVITY = 9.81;
/** Water in a basin, metres above the ground. */
export const LEVEL = 0.32;
/** How the throw changes with time, see `pulse` in the shader. */
export const PULSE = { steady: 0, dance: 1, burst: 2, show: 3 } as const;

export interface Jet {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** From the nozzle down to the water, metres. */
  drop: number;
  /** Sideways scatter of the drops, m/s. */
  spread: number;
  pulse: number;
  /** Width of a drop, metres. */
  size: number;
  /** Place in a wave of dancing jets and in the colours of the night, 0-1. */
  phase: number;
  hue: number;
}
interface Box { cx: number; cz: number; ux: number; uz: number; long: number; wide: number }

/** Smallest rectangle around the outline: middle, direction of the long side and half sizes. */
export function boxOf(ring: P2[]): Box {
  let best: Box | null = null;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.05) return;
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const along = ring.map(p => p[0] * ux + p[1] * uz);
    const across = ring.map(p => p[1] * ux - p[0] * uz);
    const [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
    const [long, wide] = [(a1 - a0) / 2, (c1 - c0) / 2];
    if (best && long * wide >= best.long * best.wide) return;
    const [m, n] = [(a0 + a1) / 2, (c0 + c1) / 2];
    const middle = { cx: m * ux - n * uz, cz: m * uz + n * ux };
    best = long >= wide ? { ...middle, ux, uz, long, wide } : { ...middle, ux: -uz, uz: ux, long: wide, wide: long };
  });
  return best ?? { cx: ring[0][0], cz: ring[0][1], ux: 1, uz: 0, long: 0.5, wide: 0.5 };
}

export function areaOf(ring: P2[]) {
  let sum = 0;
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    sum += x * nz - nx * z;
  });
  return sum / 2;
}

function holds(ring: P2[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, az], [bx, bz]] = [ring[i], ring[j]];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

/** The outline moved `by` metres inwards. */
export function inset(ring: P2[], by: number): P2[] {
  const side = Math.sign(areaOf(ring)) || 1;
  return ring.map((p, i) => {
    const [a, b] = [ring.at(i - 1)!, ring[(i + 1) % ring.length]];
    const [la, lb] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(b[0] - p[0], b[1] - p[1]) || 1];
    const [ax, az, bx, bz] = [(-(p[1] - a[1]) / la) * side, ((p[0] - a[0]) / la) * side, (-(b[1] - p[1]) / lb) * side, ((b[0] - p[0]) / lb) * side];
    // Sharp corners would shoot far out: at most twice the distance.
    const scale = by / Math.max(0.5, 1 + ax * bx + az * bz);
    return [p[0] + (ax + bx) * scale, p[1] + (az + bz) * scale];
  });
}

/** Points about `step` metres apart along a line. */
function along(line: P2[], step: number, most = 90): P2[] {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const n = Math.min(most, Math.max(3, Math.round(total / step)));
  const result: P2[] = [];
  let i = 0;
  let before = 0;
  for (let k = 0; k < n; k++) {
    const s = ((k + 0.5) / n) * total;
    while (i < lengths.length - 1 && before + lengths[i] < s) before += lengths[i++];
    const t = (s - before) / (lengths[i] || 1);
    result.push([line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]);
  }
  return result;
}
export const circle = (x: number, z: number, r: number, n: number): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);

/** Nozzles in metres around (ox, oz). */
export function jetsOf(f: Fountain, ox = 0, oz = 0): Jet[] {
  if (f.off || f.d === 'calm') return [];
  const local = (p: number[]): P2[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2] / 10 - ox, p[i * 2 + 1] / 10 - oz]);
  const spots = local(f.j ?? []);
  const ring = f.p && local(f.p);
  const seed = Math.abs(Math.round(((f.p ?? f.j)![0] * 7 + (f.p ?? f.j)![1] * 13))) % 97;
  const base = seed / 97;
  const water = f.w !== undefined ? f.w / 10 : ring || spots.length === 1 ? LEVEL : 0.02;
  const jets: Jet[] = [];
  /** A jet `height` metres high from (x, z) that lands at (x, z) + (dx, dz). */
  const jet = (x: number, z: number, height: number, dx = 0, dz = 0, look: Partial<Jet> = {}) => {
    const y = look.y ?? water;
    const drop = y - water;
    const vy = Math.sqrt(2 * GRAVITY * height);
    const flight = vy / GRAVITY + Math.sqrt((2 * (height + drop)) / GRAVITY);
    // Outlines have corners and waists the plain patterns know nothing about: no water beside the basin.
    if (ring && !(holds(ring, x, z) && holds(ring, x + dx, z + dz))) return;
    const one = { x, z, vx: dx / flight, vy, vz: dz / flight, spread: 0.1 + Math.sqrt(height) * 0.09, pulse: PULSE.steady, size: 0.03 + Math.sqrt(height) * 0.022, phase: 0, hue: base, ...look, y, drop };
    // Tall jets need more drops than one set has.
    for (let i = 0; i < Math.min(16, Math.max(1, Math.round(height / 4))); i++) jets.push(one);
  };
  /** A round group: high in the middle, a ring of arcs falling towards it or a dancing crown. */
  const round = (x: number, z: number, r: number, style: number) => {
    if (r < 1.3) return jet(x, z, Math.max(0.5, r * 0.9));
    const height = Math.min(9, r * 1.15);
    jet(x, z, height, 0, 0, { pulse: style === 1 ? PULSE.dance : PULSE.steady });
    const n = Math.min(36, Math.max(8, Math.round(r * 5)));
    circle(x, z, r * 0.74, n).forEach(([px, pz], i) => {
      const look = { phase: i / n, hue: base + 0.12 };
      if (style === 0) jet(px, pz, height * 0.3, (x - px) * 0.72, (z - pz) * 0.72, look);
      else if (style === 1) jet(px, pz, height * 0.45, 0, 0, { ...look, phase: (i / n) * 3, pulse: PULSE.dance });
      else jet(x + (px - x) * 0.3, z + (pz - z) * 0.3, height * 0.55, (px - x) * 0.75, (pz - z) * 0.75, look);
    });
  };

  if (f.d === 'show') {
    along(spots, 1.6, 140).forEach(([x, z], i, all) => {
      const phase = i / all.length;
      jet(x, z, 9, 0, 0, { phase: phase * 5, hue: phase, pulse: PULSE.show });
      const next = all[Math.min(i + 1, all.length - 1)];
      const last = all[Math.max(i - 1, 0)];
      const length = Math.hypot(next[0] - last[0], next[1] - last[1]);
      // Arcs thrown to both sides, square to the line.
      if (i % 3 === 0) for (const side of [-7, 7]) jet(x, z, 6, ((next[1] - last[1]) / length) * side, (-(next[0] - last[0]) / length) * side, { phase: phase * 5 + 0.5, hue: phase + 0.3, pulse: PULSE.show });
      if (i % 14 === 7) jet(x, z, 28, 0, 0, { phase: phase * 2, hue: phase + 0.5, pulse: PULSE.show });
    });
    const [x, z] = spots[Math.floor(spots.length / 2)];
    jet(x, z, 80, 0, 0, { phase: 0.2, pulse: PULSE.show, size: 0.5, spread: 1.6 });
    return jets;
  }
  if (!ring) {
    // Points on a square are jets out of the paving, points in a pond stand in its water, a single point gets a round basin.
    if (spots.length === 1) round(...spots[0], water === LEVEL ? ROUND : 3, seed % 3);
    else spots.forEach(([x, z], i) => jet(x, z, f.w === undefined ? 2.2 : 4, 0, 0, { phase: i / spots.length, hue: base + i * 0.07, pulse: f.w === undefined ? PULSE.burst : PULSE.dance }));
    return jets;
  }

  const { cx, cz, ux, uz, long, wide } = boxOf(ring);
  if (f.d === 'cotton') {
    circle(cx, cz, 0.35, 4).forEach(([x, z]) => jet(x, z, 8.5, (x - cx) * 3, (z - cz) * 3, { y: 4.4, spread: 0.4 }));
    circle(0, 0, 1, 8).forEach(([dx, dz], i) => {
      for (const fan of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const [x, z] = [dx * Math.cos(fan) - dz * Math.sin(fan), dz * Math.cos(fan) + dx * Math.sin(fan)];
        jet(cx + dx * 4.1, cz + dz * 4.1, 1.7, x * 6.5, z * 6.5, { y: 1.15, hue: base + i / 8 });
      }
    });
    return jets;
  }
  if (f.d === 'arch') {
    for (const k of [-0.6, 0, 0.6]) {
      const [x, z] = [cx + ux * long * k, cz + uz * long * k];
      const r = wide * ARCH;
      circle(x, z, r, 44).forEach(([px, pz], i) => jet(px, pz, 1, 0, 0, { y: 0.75, phase: (i / 44) * 4, pulse: PULSE.dance }));
      for (const [share, height, n] of [[0.5, 2.6, 16], [0.3, 4.4, 10], [0.12, 6.5, 4]]) circle(x, z, r * share, n).forEach(([px, pz]) => jet(px, pz, height, 0, 0, { y: 0.75, hue: base + share }));
    }
    return jets;
  }
  if (f.d === 'wall') {
    // The curtain leans towards the pool, which lies east of the strip.
    const side = -uz > 0 ? 1 : -1;
    const n = Math.round((long * 2) / 0.6);
    for (let i = 0; i <= n; i++) {
      const s = (i / n - 0.5) * 2 * (long - 1);
      const [x, z] = [cx + ux * s + uz * side * wide * 0.6, cz + uz * s - ux * side * wide * 0.6];
      jet(x, z, 8, -uz * side * wide * 1.3, ux * side * wide * 1.3, { spread: 0.35, hue: base + (i / n) * 0.25 });
      jet(x, z, 5, -uz * side * wide * 0.8, ux * side * wide * 0.8, { spread: 0.35, hue: base + (i / n) * 0.25 });
    }
    return jets;
  }

  const filled = Math.abs(areaOf(ring)) / (4 * long * wide);
  if (filled < 0.6 && long > 2) {
    // Bent and ring-shaped basins: jets follow the outline.
    const depth = areaDepth(ring);
    const path = inset(ring, depth * 0.9);
    along([...path, path[0]], Math.max(1, depth * 0.8)).forEach(([x, z], i, all) => jet(x, z, Math.min(2.5, depth * 1.1 + 0.4), 0, 0, { phase: (i / all.length) * 6, hue: base + i / all.length, pulse: PULSE.dance }));
  } else if (long > wide * 2.4) {
    const step = Math.min(3, Math.max(0.8, wide * 0.7));
    const n = Math.min(60, Math.max(2, Math.round((long * 1.8) / step)));
    for (let i = 0; i <= n; i++) {
      const s = (i / n - 0.5) * 1.8 * long;
      const look = { phase: (i / n) * 3, hue: base + (i / n) * 0.4 };
      const [x, z] = [cx + ux * s, cz + uz * s];
      if (wide < 1.2 || seed % 2) jet(x, z, Math.min(3.5, 0.6 + wide * 0.8), 0, 0, { ...look, pulse: PULSE.dance });
      if (wide >= 1.2) for (const side of [-0.75, 0.75]) jet(x - uz * wide * side, z + ux * wide * side, Math.min(3, 0.5 + wide * 0.4), uz * wide * side * 0.85, -ux * wide * side * 0.85, look);
    }
  } else {
    const groups = Math.max(1, Math.min(3, Math.round(long / wide)));
    for (let i = 0; i < groups; i++) {
      const s = ((i + 0.5) / groups - 0.5) * 2 * long;
      const [x, z] = [cx + ux * s, cz + uz * s];
      round(x, z, Math.min(wide * 0.92, 10), seed % 3);
    }
  }
  return jets;
}

/** Radius of the basin where the map only has a point. */
export const ROUND = 2.8;
/** Size of the round troughs in the ponds by the arch, as a share of half the width of the pond. */
export const ARCH = 0.5;
/** Rough distance from the middle to the edge: the radius of a round basin, half the width of a strip. */
export function areaDepth(ring: P2[]) {
  const perimeter = ring.reduce((sum, p, i) => sum + Math.hypot(p[0] - ring.at(i - 1)![0], p[1] - ring.at(i - 1)![1]), 0);
  return (2 * Math.abs(areaOf(ring))) / perimeter;
}
