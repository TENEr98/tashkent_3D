import type { Laid } from '../../engine/people/dining.ts';
import { arch, type Model, type XZ } from './kit.ts';
import type { Look } from './looks.ts';

// Things that stand before the doors, and pieces of fronts that several kinds of houses share.

const WOOD: Look = '#7d4c2a', LEAF: Look = 'leaf#4f7238', VINE: Look[] = ['leaf#4f7238', 'leaf#6d8f47', 'leaf#5b8040', 'leaf#7f9c4c'], IRON: Look = '#23262a';

/** Flags on poles before the doors; the first is the one of the country. */
const FLAGS: [Look, Look, Look][] = [['#1f8fd0', '#f2f2ee', '#2f9a4e'], ['#c8342b', '#f2f2ee', '#2b4fa0'], ['#f2f2ee', '#c8342b', '#f2f2ee'], ['#2b4fa0', '#e8c23a', '#2b4fa0'], ['#c8342b', '#c8342b', '#c8342b'], ['#2f9a4e', '#f2f2ee', '#c8342b']];
export function flags(m: Model, x: number, z: number, n: number, gap = 2, h = 9) {
  for (let i = 0; i < n; i++) {
    const at = x + (i - (n - 1) / 2) * gap;
    m.bar('shine#d5d9db', [at, 0, z], [at, h, z], 0.06, 0.03, 6);
    FLAGS[i % FLAGS.length].forEach((look, k) => m.plate(look, [[at, h - 0.5 - k * 0.42, z], [at + 1.9, h - 0.62 - k * 0.42, z + 0.16], [at + 1.9, h - 1.04 - k * 0.42, z + 0.16], [at, h - 0.92 - k * 0.42, z]]));
  }
}
/** A clipped tree in a tub. */
export const tree = (m: Model, x: number, z: number, h = 3) => { m.box('stone#6d6a66', 0.9, 0.6, 0.9, x, 0, z); m.turned('leaf#3b5a31', [[0.2, 0], [h * 0.26, h * 0.2], [h * 0.2, h * 0.6], [0, h]], x, 0.5, z, 9); };
/** A table for the guests: colours of its top or cloth and of the chairs, and what else differs from a bare square table for four. */
export const table = (m: Model, x: number, z: number, y = 0, colour = '#f1ece2', paint = '#6b4a33', more: Partial<Pick<Laid, 'seats' | 'top' | 'chair' | 'parasol'>> & { turn?: number } = {}) => {
  const { turn, ...rest } = more;
  m.lay(x, z, y, { seats: 4, top: 'square', chair: 'wood', colour, paint, ...rest }, turn);
};
/** What stands on a flat roof `w` by `d` round z: coolers, the duct of the kitchen, a hatch for the stairs. */
export const onRoof = (m: Model, w: number, d: number, y: number, z = 0) => {
  const [pale, grey, dark]: Look[] = ['leaf#c3c7c9', 'leaf#a3a8aa', 'leaf#3b4044'];
  const at = (i: number): XZ => [(((i * 0.618034) % 1) - 0.5) * (w - 4), z + (((i * 0.754878) % 1) - 0.5) * (d - 5)];
  for (let i = 1, n = Math.max(2, Math.min(9, Math.round((w * d) / 120))); i <= n; i++) {
    const [x, b] = at(i);
    m.box(pale, 1.5, 0.95, 0.9, x, y + 0.18, b);
    m.fine(() => { m.box(dark, 1.1, 0.7, 0.02, x, y + 0.3, b + 0.46); for (const s of [-0.6, 0.6]) m.box(dark, 0.1, 0.18, 0.8, x + s, y, b); });
  }
  const [x, b] = [w * 0.24, z - d * 0.2];
  m.box(grey, 0.5, 0.45, Math.min(8, d * 0.4), x, y + 0.3, b);
  m.cylinder(grey, 0.34, 0.34, 1.9, x, y, b + Math.min(8, d * 0.4) / 2, 10);
  m.cylinder(dark, 0.1, 0.5, 0.3, x, y + 1.9, b + Math.min(8, d * 0.4) / 2, 10);
  m.box('leaf#b4ada0', 2.1, 2, 2.6, -w * 0.27, y, z - d * 0.22);
  m.box(grey, 2.5, 0.14, 3, -w * 0.27, y + 2, z - d * 0.22);
  m.box(dark, 0.9, 1.7, 0.05, -w * 0.27, y, z - d * 0.22 + 1.32);
};
/** Lamps on a slack string. */
export const garland = (m: Model, a: [number, number, number], b: [number, number, number], n = 10, sag = 0.5) => {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); m.turned('glow#ffd287', [[0.04, -0.2], [0.1, -0.1], [0.04, 0]], x, y, z, 5); }
  // Light reaches the ground only from strings that hang over it.
  if (a[1] < 6) for (let d = 0, l = Math.hypot(b[0] - a[0], b[2] - a[2]); d <= l; d += 7) { const [x, , z] = at(l ? d / l : 0); m.shine(x, z); }
  m.fine(() => { for (let i = 0; i < 6; i++) m.bar('#23262a', at(i / 6), at((i + 1) / 6), 0.015, 0.015, 3); });
};

export const moved = (p: XZ[], x: number, y: number) => p.map(([a, b]): XZ => [a + x, b + y]);
const GLASS = /sash|lazing|mirror|lobby|drapes|Hall/;
/** A window or a doorway under an arch, pointed or round, in a raised frame; glass wider than a door has bars of its own. */
export const opening = (m: Model, look: Look, trim: Look, w: number, h: number, x: number, y: number, round = true, z = 0.05) => {
  const spring = h - w * (round ? 0.5 : 0.62);
  const inner = moved(arch(w, h, spring, round), x, y + 0.03);
  GLASS.test(look) ? m.glazed(look, inner, z) : m.pierced(look, inner, [], z, 0);
  if (GLASS.test(look) && look !== 'sash' && w > 1.5) m.fine(() => {
    const n = Math.round(w / 0.8), r = w / 2;
    for (let i = 1; i < n; i++) { const a = (i / n - 0.5) * w, t = Math.abs(a) / r; m.box('leaf#25282b', 0.055, spring + (h - spring) * (round ? Math.sqrt(1 - t * t) : 1 - t ** 1.5), 0.05, x + a, y, z + 0.03); }
    for (let v = 1.15; v < spring + 0.2; v += 1.15) m.box('leaf#25282b', w, 0.055, 0.05, x, y + v, z + 0.03);
  });
  m.pierced(trim, moved(arch(w + 0.56, h + 0.3, spring, round), x, y), [inner], z + 0.16, 0.16);
};
export const column = (m: Model, look: Look, x: number, y: number, z: number, h: number, r: number) => {
  m.box(look, r * 2.8, r * 0.7, r * 2.8, x, y, z);
  m.turned(look, [[r, r * 0.7], [r * 0.86, h - r * 2.6], [r * 0.98, h - r * 2.4], [r * 1.4, h - r * 0.6]], x, y, z, 14);
  m.box(look, r * 3, r * 0.6, r * 3, x, y + h - r * 0.6, z);
};
/** Carved pillar of an aivan: a thin neck over the stone, a bulb, brackets under the beam. */
export const carved = (m: Model, x: number, y: number, z: number, h: number) => {
  m.turned('stone#a7a299', [[0.4, 0], [0.34, 0.34], [0.2, 0.5]], x, y, z, 10);
  m.turned(WOOD, [[0.15, 0.5], [0.31, 0.86], [0.28, 1.12], [0.15, 1.36], [0.25, 1.52], [0.2, h * 0.62], [0.15, h - 0.74], [0.24, h - 0.6]], x, y, z, 10);
  for (let k = 0; k < 3; k++) m.box('#8f5a34', 0.5 + k * 0.55, 0.2, 0.34, x, y + h - 0.6 + k * 0.2, z);
};
export const balustrade = (m: Model, look: Look, x0: number, x1: number, y: number, z: number) => {
  const [length, x] = [x1 - x0, (x0 + x1) / 2];
  for (const k of [0, 0.9]) m.box(look, length, 0.16, 0.36, x, y + k, z);
  const n = Math.max(1, Math.round(length / 3.4));
  for (let i = 0; i <= n; i++) m.box(look, 0.5, 1.2, 0.5, x0 + (i * length) / n, y, z);
  m.fine(() => { for (let i = 0; i < length / 0.5; i++) m.box(look, 0.18, 0.74, 0.18, x0 + 0.25 + i * 0.5, y + 0.16, z); });
};
export const lamp = (m: Model, x: number, z: number) => {
  m.bar(IRON, [x, 0, z], [x, 3.7, z], 0.1, 0.05, 6);
  m.box(IRON, 1.2, 0.06, 0.06, x, 3.1, z);
  for (const s of [-1, 0, 1]) m.turned('glow#fff0cf', [[0.1, 0], [0.21, 0.22], [0.1, 0.44]], x + s * 0.55, s ? 3.16 : 3.7, z, 8);
  m.shine(x, z);
};
export const fountain = (m: Model, x: number, z: number, r = 3) => {
  m.turned('stone#c9c2b4', [[r, 0], [r, 0.6], [r - 0.35, 0.6], [r - 0.35, 0.3]], x, 0, z, 28);
  m.cylinder('#5fa3b8', r - 0.35, r - 0.35, 0.06, x, 0.38, z, 28);
  m.cylinder('glow#a8dcff', r - 0.3, r - 0.3, 0.04, x, 0.5, z, 28);
  m.cylinder('#5fa3b8', r - 0.5, r - 0.5, 0.05, x, 0.5, z, 28);
  m.turned('stone#d8d2c6', [[0.6, 0], [0.24, 0.6], [0.28, 1.2], [1.2, 1.6], [1.25, 1.72], [0, 1.62]], x, 0.3, z, 16);
};

/** Cauldron of rice on a brick stove. */
export const kazan = (m: Model, x: number, z: number, r = 0.9) => {
  m.cylinder('#b06f4a', r * 1.18, r * 1.24, 0.82, x, 0, z, 16);
  m.turned('#26272a', [[r * 0.7, 0.72], [r, 0.95], [r * 1.06, 1.16], [r * 0.94, 1.16], [r * 0.86, 1]], x, 0, z, 18);
  m.cylinder('#dfae52', r * 0.9, r * 0.9, 0.05, x, 1.04, z, 16);
  m.box('#1a1412', r * 0.7, 0.4, 0.1, x, 0.14, z + r * 1.2);
};
/** Beams on posts overgrown with vine. */
export const pergola = (m: Model, w: number, d: number, x: number, z: number, h = 3) => {
  const n = Math.max(1, Math.round(w / 3.4));
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) m.box(WOOD, 0.18, h, 0.18, x - w / 2 + (i * w) / n, 0, z + (s * d) / 2);
  for (const s of [-1, 1]) m.box(WOOD, w + 0.6, 0.2, 0.16, x, h, z + (s * d) / 2);
  for (let i = 0; i <= w / 0.9; i++) m.box(WOOD, 0.1, 0.16, d + 0.8, x - w / 2 + i * 0.9, h + 0.2, z);
  for (let i = 0; i < w * d * 3.4; i++) {
    const [a, b, turn, k] = [((i * 0.618034) % 1) - 0.5, ((i * 0.754878) % 1) - 0.5, i * 2.4, 0.15 + (i % 4) * 0.05];
    // Here and there the sky shows through.
    if (Math.sin(a * w * 1.3) * Math.cos(b * d * 1.7 + a * 4) > 0.55) continue;
    const [px, py, pz, c, s, lean] = [x + a * w, h + 0.34 + (i % 7) * 0.025, z + b * d, Math.cos(turn) * k, Math.sin(turn) * k, Math.sin(i * 1.7) * 0.09];
    m.plate(VINE[i % 4], [[px - c, py - lean, pz - s], [px + s, py + lean, pz - c], [px + c, py + lean, pz + s], [px - s, py - lean, pz + c]]);
  }
  // Shoots hang down at the edge.
  m.fine(() => { for (let i = 0; i < w * 1.6; i++) for (let k = 0; k < 4; k++) { const px = x - w / 2 + i / 1.6 + Math.sin(i + k) * 0.1, y = h + 0.3 - k * (0.1 + ((i * 7) % 5) * 0.05), e = z + d / 2 + 0.2 + (k % 2) * 0.08; m.plate(VINE[(i + k) % 4], [[px - 0.12, y, e], [px, y + 0.09, e + 0.04], [px + 0.12, y - 0.02, e], [px + 0.01, y - 0.16, e + 0.05]]); } });
};
/** Striped cloth over a window. */
export const awning = (m: Model, x: number, y: number, z: number, w: number, look: Look, out = 1.2) => {
  const n = Math.max(3, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    const [a, b] = [x - w / 2 + (i * w) / n, x - w / 2 + ((i + 1) * w) / n];
    m.plate(i % 2 ? '#f6f1e6' : look, [[a, y, z], [b, y, z], [b, y - 0.62, z + out], [a, y - 0.62, z + out]]);
    m.plate(i % 2 ? '#f6f1e6' : look, [[a, y - 0.62, z + out], [b, y - 0.62, z + out], [b, y - 0.86, z + out], [a, y - 0.86, z + out]]);
  }
};
export const board = (m: Model, text: string, w: number, h: number, x: number, y: number, z: number, back: Look, color: string, plain = false) => {
  m.box(back, w + h * 0.9, h * 1.5, 0.14, x, y - h * 0.75, z);
  m.sign(text, w, h, x, y, z + 0.09, color, plain);
};
export const green = (m: Model, w: number, x: number, z: number) => { m.box('#6a5444', w, 0.5, 0.5, x, 0, z); m.fine(() => { for (let i = 0; i < w / 0.45; i++) m.turned(i % 3 ? LEAF : 'leaf#7f9c4c', [[0.1, 0], [0.27, 0.24], [0.16, 0.5], [0, 0.64]], x - w / 2 + 0.24 + i * 0.45, 0.45, z, 6); }); };

/** Rows of cars of the guests in the streets around, see parking.ts: asphalt beside the carriageway, white lines, a kerb before the wheels. */
export const parked = (m: Model, rows: [x: number, z: number, degrees: number, cars: number][]) => rows.forEach(([x, z, degrees, cars]) => {
  const a = (degrees * Math.PI) / 180, side = Math.sign(cars), n = Math.abs(cars), step = 2.6;
  m.city([x, z], [Math.cos(a), Math.sin(a)], () => {
    const middle = (side * (n - 1) * step) / 2;
    m.box('stone#74767a', n * step + 0.3, 0.05, 5.6, middle, 0, -0.2);
    m.box('stone#b9b4aa', n * step + 0.3, 0.16, 0.2, middle, 0, 2.7);
    for (let i = 0; i <= n; i++) m.box('#e9e7e0', 0.1, 0.02, 4.9, side * (i - 0.5) * step, 0.05, -0.2);
    for (let i = 0; i < n; i++) m.bay(side * i * step, 0);
  });
});
/** Circles that keep the trees off those rows. */
export const rowsClear = (rows: [x: number, z: number, degrees: number, cars: number][]) => rows.flatMap(([x, z, degrees, cars]) => {
  const a = (degrees * Math.PI) / 180, side = Math.sign(cars);
  return Array.from({ length: Math.ceil(Math.abs(cars) / 2) }, (_, i): [number, number, number] => { const d = side * (i * 2 + 0.5) * 2.6; return [x + Math.sin(a) * d, z - Math.cos(a) * d, 3.6]; });
});
