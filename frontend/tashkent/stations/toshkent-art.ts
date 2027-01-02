import { Clay, curve, ease, noise, type Tone } from '../../../engine/metro/clay.ts';
import { paper, type Pen, relief, type Slopes } from '../../../engine/metro/relief.ts';

// Toshkent: six panels of glazed ceramics behind the tracks and the relief of rays over the stairs. Drawings of our own in the manner and on
// the subjects of S. Sultanmuratov and O. Khabibullin. Metres everywhere: aside from the middle of a panel, up from the floor of the platform.

type Spot = [x: number, y: number];
type Path = (c: Pen) => void;
/** Where on the way, its colour, its height from 0 to 1. */
type Stop = [at: number, css: string, height: number];
const random = (seed: number) => { let now = seed * 7919 + 13; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };
const grey = (v: number) => { const g = Math.round(255 * Math.max(0, Math.min(1, v))); return `rgb(${g},${g},${g})`; };

const MILK = '#dedde1', CREAM = '#d3cec9', HAZE = '#afb7d0', SKY = '#7888c2', BLUE = '#4a58a6', INK = '#343c80', TEAL = '#40717f', SEA = '#64969f', DEEP = '#20404c', SLATE = '#4d5b79', JOINT = '#1b1f2a', RUST = '#66564a';

/** A pen that draws the same thing twice: in colours, and as greys that say how high it stands. */
class Glaze {
  readonly c: Pen;
  private high: boolean;
  constructor(c: Pen, high: boolean) { [this.c, this.high] = [c, high]; }
  at(x: number, y: number, turn: number, draw: (g: this) => unknown, size = 1, over = 1) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(size, size * over);
    draw(this);
    c.restore();
    return this;
  }
  within(path: Path, draw: () => unknown) { const { c } = this; c.save(); c.beginPath(); path(c); c.clip(); draw(); c.restore(); return this; }
  /** A piece whose glaze runs from one place to another. */
  run(path: Path, [x0, y0, x1, y1]: number[], stops: Stop[]) {
    const g = this.c.createLinearGradient(x0, y0, x1, y1);
    return this.fill(path, g, stops);
  }
  /** The same from a middle outwards: `from` and `to` are radii. */
  glow(path: Path, [x, y, from, to]: number[], stops: Stop[]) { return this.fill(path, this.c.createRadialGradient(x, y, from, x, y, to), stops); }
  private fill(path: Path, g: CanvasGradient, stops: Stop[]) {
    for (const [s, css, v] of stops) g.addColorStop(s, this.high ? grey(v) : css);
    this.c.beginPath();
    path(this.c);
    this.c.fillStyle = g;
    this.c.fill();
    return this;
  }
  line(points: Spot[], wide: number, css: string, height: number, soft = false) {
    const { c } = this, p = soft ? curve(points, false, 8) : points;
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = wide;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = this.high ? grey(height) : css;
    c.stroke();
    return this;
  }
  /** A spot of colour that lies on everything and has no height. */
  tint(path: Path, css: string | CanvasGradient) { if (this.high) return this; this.c.beginPath(); path(this.c); this.c.fillStyle = css; this.c.fill(); return this; }
}
const box = (x: number, y: number, w: number, h: number): Path => c => c.rect(x, y, w, h);
const disc = (x: number, y: number, r: number): Path => c => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); };
const shape = (points: Spot[], soft = false): Path => c => { (soft ? curve(points, true, 6) : points).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
/** A leaf along x. */
const leaf = (long: number, wide: number, bend = 0): Path => c => { c.moveTo(0, 0); c.bezierCurveTo(long * 0.15, wide * 0.75, long * 0.65, wide * 0.6 + bend * 0.5, long, bend); c.bezierCurveTo(long * 0.65, -wide * 0.5 + bend * 0.5, long * 0.15, -wide * 0.7, 0, 0); c.closePath(); };

// ---------- the six panels: what stands on them, for the one who builds them and the one who glazes them ----------

/** Left and lower edge, size, how far it stands out. */
export type Slab = [x: number, y: number, w: number, h: number, out: number];
/** A half-ball: its middle, its radius, and whether it is a tree of leaves, not a white one. */
export type Ball = [x: number, y: number, r: number, green?: 1];
export const LOW = -0.45;
/** Half the width of a panel and its height; the niche with the figures: half, the middle of its arch and the radius of the band over it, where the feet stand, how deep the pedestal goes; where the steps of the frame end. */
export const FORM = {
  wide: { half: 2.67, top: 3.89, niche: 0.535, arch: 2.815, band: 0.775, foot: 0.4, base: 0.254, steps: 2.62 },
  narrow: { half: 1.175, top: 3.7, niche: 0.555, arch: 2.5, band: 0.82, foot: 0.318, base: 0.14, steps: 2.384 },
};
/** Four strips of the frame, each so wide, one deeper than the other. */
export const STRIP = { count: 4, wide: 0.056 };
/** Of a wide panel: the sides beside the middle [from, to], their top, the marble teeth between end here. */
export const SIDE = { from: 1.24, top: 3.67, tooth: 2.55, middle: 1.015, post: [0.97, 1.13], field: [1.14, 2.08], edge: [2.155, 2.446], shelf: 2.8 };

const towers = (x: number, y: number, n: number, seed: number, size = 1): Slab[] => { const dice = random(seed); return Array.from({ length: n }, (_, i): Slab => [x + i * 0.135 * size + dice(-0.015, 0.015), y + ((i * 2) % 3) * 0.08 * size + dice(0, 0.05), dice(0.16, 0.22) * size, dice(0.36, 0.54) * size, 0.045 + ((i * 2) % 3) * 0.03]); };
const bunch = (x: number, y: number, seed: number, n = 9, r = 0.05): Ball[] => { const dice = random(seed); return Array.from({ length: n }, (_, i): Ball => [x + ((i % 4) - 1.5 + (Math.floor(i / 4) % 2) * 0.5) * r * 2.25 + dice(-0.01, 0.01), y - Math.floor(i / 4) * r * 2 + dice(-0.012, 0.012), r * dice(0.85, 1.05)]); };
const grove = (x0: number, x1: number, y: number, seed: number, rows = 2, r = 0.08): Ball[] => { const dice = random(seed), many = Math.round((x1 - x0) / (r * 1.5)); return Array.from({ length: many * rows }, (_, i): Ball => [x0 + ((i % many) + 0.5 + (Math.floor(i / many) % 2) * 0.4) * ((x1 - x0) / (many + 0.3)), y + Math.floor(i / many) * r * 1.25 + dice(-0.015, 0.015), r * dice(0.8, 1.1), 1]); };
const mirrored = <T extends number[]>(list: T[], wide = false) => list.map(s => [wide ? -s[0] - s[2] : -s[0], ...s.slice(1)] as unknown as T);

export interface Panel { form: 'wide' | 'narrow'; slabs: Slab[]; balls: Ball[]; /** Middle of the square that the figures are modelled in, and half its side. */ clay: [x: number, y: number, half: number] }
export const PANELS: Record<'scroll' | 'branch' | 'wreath' | 'globe' | 'doves' | 'orchard', Panel> = {
  scroll: {
    form: 'wide', clay: [0, 1.56, 1.18],
    slabs: [...towers(1.2, 1.9, 3, 3), ...towers(1.62, 1.8, 3, 5), ...towers(1.17, 1.22, 2, 8), ...towers(1.56, 1.2, 3, 2), ...towers(1.2, 0.36, 2, 6, 0.9), ...towers(1.6, 0.34, 3, 9, 0.9), ...towers(-2.05, 1.86, 3, 11), ...towers(-1.62, 1.94, 3, 4), ...towers(-2.05, 1.24, 3, 7), ...towers(-1.5, 1.16, 2, 12), ...towers(-2.02, 0.36, 3, 13, 0.9), ...towers(-1.52, 0.34, 2, 14, 0.9)],
    balls: [[1.42, 2.47, 0.065], [-1.72, 2.5, 0.06], [-1.28, 1.72, 0.055], ...grove(1.16, 2.06, 0.9, 5, 2, 0.08), ...grove(-2.06, -1.16, 0.92, 9, 2, 0.08)],
  },
  branch: {
    form: 'wide', clay: [0, 1.84, 1.46],
    slabs: [...towers(1.18, 1.86, 3, 21), ...towers(1.62, 1.92, 3, 23), ...towers(1.18, 1.14, 3, 22), ...towers(1.66, 1.22, 2, 28), ...towers(-2.05, 1.9, 3, 24), ...towers(-1.6, 1.84, 3, 27), ...towers(-2.05, 1.2, 2, 29), ...towers(-1.66, 1.12, 3, 30)],
    balls: [[1.86, 2.5, 0.055], [-1.3, 2.48, 0.06], ...grove(1.16, 2.06, 0.42, 25, 4, 0.08), ...grove(-2.06, -1.16, 0.42, 26, 4, 0.08)],
  },
  wreath: {
    form: 'narrow', clay: [0, 1.46, 1.18],
    slabs: [...towers(-1.1, 1.66, 3, 31), ...towers(-1.12, 1.06, 3, 32), ...towers(-1.08, 0.48, 3, 36, 0.95), ...towers(0.62, 1.62, 3, 33), ...towers(0.66, 1.02, 3, 34), ...towers(0.62, 0.46, 3, 35, 0.95)],
    balls: [[-0.98, 1.58, 0.05], [-0.88, 1.55, 0.065], [0.98, 1.54, 0.055], [1.07, 1.5, 0.045], [-0.7, 0.98, 0.06], [0.72, 0.98, 0.05]],
  },
  globe: { form: 'narrow', clay: [0, 1.46, 1.18], slabs: [], balls: [...bunch(-0.86, 2.28, 41, 7, 0.045), ...bunch(0.86, 2.28, 42, 7, 0.045)] },
  doves: {
    form: 'narrow', clay: [0, 1.46, 1.18],
    slabs: [...towers(-1.12, 1.2, 3, 51), ...towers(0.62, 1.22, 3, 52)],
    balls: [...bunch(-0.86, 2.2, 53, 10), ...bunch(0.86, 2.2, 54, 10)],
  },
  orchard: {
    form: 'narrow', clay: [0, 1.46, 1.18],
    slabs: [[-1.02, 0.47, 0.15, 0.62, 0.06], [-0.86, 0.47, 0.17, 0.78, 0.09], [0.66, 0.47, 0.16, 0.72, 0.09], [0.84, 0.47, 0.17, 0.95, 0.06], [0.98, 1.34, 0.13, 0.4, 0.05]],
    balls: [[-0.24, 2.72, 0.06], [-0.08, 2.79, 0.065], [0.1, 2.78, 0.06], [0.25, 2.7, 0.055], [-0.34, 2.58, 0.055], [-0.17, 2.6, 0.06], [0.01, 2.64, 0.065], [0.18, 2.58, 0.06], [0.35, 2.56, 0.05], [-0.09, 2.49, 0.05], [0.1, 2.48, 0.05]],
  },
};
export type Name = keyof typeof PANELS;
/** All panels on one sheet: two wide ones over four narrow ones; points to a metre. */
export const SHEET = { scale: 240, size: [2564, 2040] as [number, number] };
const order: Name[] = ['scroll', 'branch', 'wreath', 'globe', 'doves', 'orchard'];
const corner = (name: Name): Spot => { const i = order.indexOf(name); return i < 2 ? [i * 1282, 0] : [(i - 2) * 564 + 2, 1043]; };
/** Where a place of a panel lies on the sheet, as textures count. */
export function onSheet(name: Name, x: number, y: number): [u: number, v: number] {
  const { half, top } = FORM[PANELS[name].form], [px, py] = corner(name), { scale, size } = SHEET;
  return [(px + (Math.max(-half + 0.003, Math.min(half - 0.003, x)) + half) * scale) / size[0], 1 - (py + (top - Math.max(LOW + 0.003, Math.min(top - 0.003, y))) * scale) / size[1]];
}

// ---------- figures ----------

const SKIN: Tone = [229, 225, 224], GOWN: Tone = [221, 217, 219], HAIR: Tone = [142, 131, 126], LINE: Tone = [104, 92, 88], CLOTH: Tone = [146, 158, 206], SHIRT: Tone = [206, 208, 220], PAPER: Tone = [222, 220, 216], BLOOM: Tone = [206, 206, 216], LEAVES: Tone = [150, 160, 196];
/** Joints of an arm in parts of the height of who it belongs to: shoulder, elbow, wrist; where the fingers point, on which side the thumb is. */
type Arm = [Spot, Spot, Spot, turn: number, thumb: 1 | -1, sleeve?: number, z?: number];
interface Body { x: number; foot?: number; tall: number; /** Which way the head looks; leans. */ way?: number; lean?: number; /** How far it stands before the others. */ z?: number; dress: 'gown' | 'skirt' | 'trousers'; hair: 'long' | 'short' | 'plait'; arms: Arm[]; /** How far the hem flies aside. */ sway?: number; cap?: true }

/** Somebody who stands there from head to foot, as one models them for a wall: long, smooth and a little stiff. */
function person(c: Clay, [cx, cy, half]: Panel['clay'], { x, foot = 0.34, tall: T, way = 0, lean = 0, z = 0, dress, hair, arms, sway = 0, cap }: Body) {
  const P = (a: number, h: number): Spot => [(x + a * T - cx) / half, (foot + h * T - cy) / half], r = (v: number) => (v * T) / half, all = (list: Spot[]) => list.map(([a, h]) => P(a, h)), both = (list: Spot[]) => all([...list, ...list.map(([a, h]): Spot => [-a, h]).reverse()]);
  const on = (a: number, h: number, up: number, thick: number): [number, number, number, number] => [...P(a, h), z + up, r(thick)], scratch = (list: Spot[], wide = 0.0024, deep = 0.008, tone: Tone = LINE) => c.cut(curve(all(list)), r(wide), deep, tone);
  const man = dress === 'trousers', fly = (h: number) => sway * Math.max(0, 0.6 - h) ** 1.2;
  // Hair that falls behind the shoulders lies deepest.
  if (hair === 'long') {
    c.swell(both([[0.03, 1.0], [0.07, 0.965], [0.082, 0.9], [0.088, 0.83], [0.07, 0.765], [0.03, 0.75]]), z - 0.01, 0.045, { edge: r(0.03), tone: HAIR });
    for (const e of [1, -1]) c.strands(7, t => P(e * (0.03 + t * 0.03), 0.975 - t * 0.03), t => P(e * (0.075 + t * 0.022), 0.9), t => P(e * (0.05 + t * 0.045), 0.765 - t * 0.02), z + 0.03, r(0.0085), { tone: HAIR });
  }
  c.limb([on(0, 0.79, 0.01, 0.03), on(lean * 0.2, 0.88, 0.02, 0.026)], { tone: SKIN, blend: 0.01 });
  // Legs and feet.
  if (man) for (const e of [1, -1]) {
    c.limb([on(e * 0.045, 0.5, 0.0, 0.056), on(e * 0.05, 0.28, 0.005, 0.043), on(e * 0.052, 0.045, 0, 0.036)], { tone: CLOTH, blend: 0.006 });
    scratch([[e * 0.03, 0.47], [e * 0.045, 0.3], [e * 0.04, 0.06]]);
    scratch([[e * 0.07, 0.3], [e * 0.045, 0.285], [e * 0.02, 0.295]]);
  } else for (const e of [1, -1]) c.limb([on(e * 0.036 + sway * 0.1, 0.27, -0.005, 0.031), on(e * 0.04 + sway * (e > 0 ? 0.32 : 0.02), 0.12, -0.005, 0.026), on(e * 0.042 + sway * (e > 0 ? 0.42 : -0.05), 0.03, -0.01, 0.018)], { tone: SKIN, blend: 0.006 });
  for (const e of [1, -1]) c.ball(...P(e * 0.05 + (man ? 0 : sway * (e > 0 ? 0.45 : -0.05)) + e * 0.008, 0.013), z + 0.015, r(0.04), r(0.017), r(0.024), e * 0.12, { tone: man ? HAIR : SKIN });
  // What they wear.
  if (man) {
    c.swell(both([[0.034, 0.852], [0.122, 0.822], [0.126, 0.745], [0.1, 0.64], [0.096, 0.505], [0.03, 0.488]]), z + 0.01, 0.06, { edge: r(0.05), tone: SHIRT });
    c.ball(...P(0, 0.72), z + 0.035, r(0.085), r(0.075), r(0.028), 0, { tone: SHIRT });
    scratch([[-0.03, 0.85], [0, 0.805], [0.03, 0.85]], 0.004, 0.014);
    scratch([[0, 0.805], [0.002, 0.65], [0, 0.5]]);
    for (const e of [1, -1]) for (const d of [0, 0.02]) scratch([[e * 0.09, 0.62 - d], [e * 0.06, 0.585 - d], [e * 0.03, 0.59 - d]]);
  } else {
    const hem = dress === 'skirt' ? 0.27 : 0.205, side: Spot[] = [[0.03, 0.85], [0.104, 0.818], [0.1, 0.75], [0.078, 0.69], [0.067, 0.625], [0.084, 0.55], [0.1, 0.47], [0.115, 0.36], [0.138, hem]];
    const line: Spot[] = [...side, [0.07, hem - 0.012], [0, hem - 0.016], [-0.07, hem - 0.012], ...[...side].reverse().map(([a, h]): Spot => [-a, h])];
    c.swell(all(line.map(([a, h]): Spot => [a + fly(h), h])), z + 0.005, 0.058, { edge: r(0.05), tone: GOWN });
    for (const e of [1, -1]) c.ball(...P(e * 0.04, 0.738), z + 0.035, r(0.04), r(0.036), r(0.022), 0, { tone: GOWN });
    // Folds: a ridge beside every line.
    for (let i = -4; i <= 4; i++) { const way_ = (h: number, s: number): Spot => [(i + s) * (0.013 + (0.62 - h) * 0.042) + fly(h), h]; for (const [s, deep] of [[0, 0.011], [0.5, -0.009]] as const) c.cut(curve(all([way_(0.6, s), way_(0.48, s), way_(0.34, s), way_(hem + 0.004, s)])), r(0.0052), deep, deep > 0 ? [158, 158, 184] : undefined); }
    for (let i = -3; i <= 3; i++) scratch([[i * 0.011, 0.775], [i * 0.0125, 0.7], [i * 0.0115, 0.63]], 0.002, 0.005, [176, 174, 184]);
    scratch([[-0.072, 0.61], [0, 0.597], [0.072, 0.61]], 0.003, 0.01);
    scratch([[-0.032, 0.852], [0, 0.828], [0.032, 0.852]], 0.0035, 0.01);
  }
  for (const [[sx, sy], [ex, ey], [hx, hy], turn, thumb, sleeve = man ? 1 : 0.42, up = 0] of arms) {
    const s = z + 0.035 + up, mid = (t: number): Spot => [sx + (ex - sx) * t, sy + (ey - sy) * t], [qx, qy] = mid(sleeve);
    c.hand(...P(hx, hy), s + 0.035, r(0.046), turn, thumb, 0.2, { tone: SKIN });
    c.limb([on(sx, sy, s - z, 0.03), on(ex, ey, s - z + 0.02, 0.0235), on(hx, hy, s - z + 0.035, 0.0165)], { tone: SKIN, blend: 0.006 });
    c.limb([on(sx, sy, s - z + 0.004, 0.035), on(qx, qy, s - z + 0.012, man ? 0.03 : 0.032)], { tone: man ? SHIRT : GOWN, blend: 0.006 });
    scratch([[qx - 0.02, qy - 0.012], [qx, qy - 0.016], [qx + 0.02, qy + 0.004]], 0.003, 0.01);
  }
  const [hx, hy] = [lean * 0.35, 0.93], s = r(0.0675), at = (a: number, b: number): Spot => [hx + (a * Math.cos(lean) - b * Math.sin(lean)) * 0.0675, hy + (a * Math.sin(lean) + b * Math.cos(lean)) * 0.0675];
  c.head(...P(hx, hy), z + 0.045, s, { way, lean, wide: man ? 0.98 : 0.9, smile: 0.12, stern: man ? 0.25 : 0, age: 0.05, tone: SKIN });
  for (const e of [1, -1]) if (Math.abs(way + e * 0.38) < 1.1) scratch([at(e * 0.1 + way * 0.5, 0.3), at(e * 0.28 + way * 0.5, 0.37), at(e * 0.48 + way * 0.45, 0.28)], 0.0028, 0.006, [96, 84, 82]);
  // Eyes as a brush draws them: a dark almond under its lid.
  for (const e of [1, -1]) { const aside = Math.asin((e * 0.275) / 0.74) + way; if (Math.abs(aside) > 1.15) continue; const [a, b] = [Math.sin(aside) * 0.74 * 0.9, 0.1], [px, py] = P(...at(a, b)); c.tint(px, py, s * 0.1, s * 0.062, SKIN).tint(px, py - s * 0.005, s * 0.085, s * 0.04, [112, 100, 98], 0.9).tint(px + s * 0.01 * Math.sign(way), py, s * 0.036, s * 0.038, [62, 54, 58]); scratch([at(a - 0.14, b + 0.01), at(a, b + 0.075), at(a + 0.14, b + 0.01)], 0.0024, 0.004, [84, 74, 74]); }
  scratch([at(way * 0.5 - 0.13, -0.43), at(way * 0.5, -0.425), at(way * 0.5 + 0.13, -0.43)], 0.0022, 0.004, [120, 100, 98]);
  const k = Math.sign(way) || 1, turned = (list: Spot[]) => list.map(([a, b]) => at(a * k, b));
  if (hair === 'short') {
    c.swell(all(turned([[0.76, 0.22], [0.8, 0.62], [0.5, 1.0], [0, 1.16], [-0.55, 1.04], [-0.86, 0.66], [-0.86, 0.1], [-0.72, -0.16], [-0.62, 0.26], [-0.4, 0.58], [0.2, 0.7], [0.6, 0.58]])), z + 0.075, 0.04, { edge: r(0.03), tone: HAIR });
    for (let i = 0; i < 7; i++) scratch(turned([[0.6 - i * 0.2, 0.66 - Math.abs(i - 2) * 0.02], [0.4 - i * 0.2, 0.9], [0.1 - i * 0.16, 1.06 - i * 0.03]]), 0.002, 0.007);
  } else {
    c.swell(all(turned([[0.12, 1.1], [0.5, 1.0], [0.78, 0.66], [0.82, 0.2], [0.72, -0.3], [0.62, 0.1], [0.52, 0.46], [0.2, 0.74], [0.06, 0.8]])), z + 0.075, 0.035, { edge: r(0.024), tone: HAIR });
    c.swell(all(turned([[0.16, 1.1], [-0.4, 1.06], [-0.82, 0.74], [-0.94, 0.2], [-0.84, -0.4], [-0.62, -0.1], [-0.54, 0.36], [-0.2, 0.7], [0.1, 0.82]])), z + 0.075, 0.035, { edge: r(0.024), tone: HAIR });
    for (let i = 0; i < 5; i++) { scratch(turned([[0.1, 1.04 - i * 0.05], [-0.4 - i * 0.06, 0.94 - i * 0.05], [-0.78 + i * 0.02, 0.4 - i * 0.02], [-0.84 + i * 0.05, -0.2]]), 0.0018, 0.006); if (i < 4) scratch(turned([[0.14, 1.02 - i * 0.05], [0.46 + i * 0.03, 0.86 - i * 0.04], [0.72 - i * 0.03, 0.3]]), 0.0018, 0.006); }
  }
  if (hair === 'plait') {
    const fall: Spot[] = [[-k * 0.066, 0.9], [-k * 0.082, 0.8], [-k * 0.078, 0.66], [-k * 0.084, 0.5], [-k * 0.08, 0.4]];
    c.limb(curve(fall, false, 3).map(([a, h], i, l) => on(a, h, 0.07, 0.019 - (i / l.length) * 0.006)), { tone: HAIR, blend: 0.004, folds: 11, deep: 0.34 });
  }
  // A band over the brow.
  if (cap) c.limb(curve([at(-0.72, 0.56), at(-0.4, 0.6), at(0, 0.58), at(0.4, 0.6), at(0.72, 0.56)], false, 3).map(([a, h]) => on(a, h, 0.1, 0.0095)), { tone: GOWN, blend: 0.003 });
}
const figures: Record<Name, (c: Clay, m: Panel['clay']) => void> = {
  // A woman walks with a scroll in her hands.
  scroll: (c, m) => {
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    person(c, m, { x: 0.05, foot: 0.44, tall: 2.02, way: 0.42, dress: 'gown', hair: 'long', sway: 0.24, cap: true, arms: [[[-0.1, 0.8], [-0.15, 0.68], [-0.2, 0.735], 2.75, -1, 0.5, 0.02], [[0.1, 0.8], [0.135, 0.64], [-0.03, 0.575], 3.1, 1, 0.6, 0.05]] });
    c.swell([P(-0.42, 1.52), P(-0.07, 1.5), P(-0.07, 2.06), P(-0.42, 2.08)], 0.1, 0.02, { edge: 0.02, tone: PAPER });
    for (const y of [1.5, 2.08]) c.limb([[...P(-0.45, y), 0.13, 0.03], [...P(-0.05, y - 0.01), 0.13, 0.03]], { tone: PAPER, blend: 0.004 });
    for (let i = 0; i < 7; i++) c.cut([P(-0.38, 1.97 - i * 0.065), P(-0.38 + 0.26 - (i % 3) * 0.05, 1.965 - i * 0.065)], 0.0026, 0.004, [150, 150, 172]);
    c.hand(...P(-0.37, 1.95), 0.16, 0.085, -0.15, 1, 0.5, { tone: SKIN }).hand(...P(-0.02, 1.63), 0.165, 0.085, 3.1, 1, 0.3, { tone: SKIN });
  },
  // A woman lifts a bunch of cotton and flowers, blossoms fall from her other hand.
  branch: (c, m) => {
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    person(c, m, { x: 0.02, foot: 0.44, tall: 2.02, way: -0.12, dress: 'gown', hair: 'long', sway: 0.06, cap: true, arms: [[[-0.1, 0.81], [-0.155, 0.94], [-0.075, 1.065], 1.25, 1, 0.62, 0.02], [[0.1, 0.8], [0.165, 0.69], [0.235, 0.625], 0.15, 1, 0.6, 0.03]] });
    c.limb([[...P(-0.19, 2.5), 0.1, 0.022], [...P(-0.02, 2.72), 0.12, 0.03], [...P(0.16, 2.94), 0.12, 0.02]], { tone: LEAVES, blend: 0.006 });
    for (let i = 0; i < 9; i++) { const t = i / 8, [x, y]: Spot = [-0.1 + t * 0.34 + Math.sin(i * 2.4) * 0.06, 2.64 + t * 0.44 + Math.cos(i * 2.4) * 0.05]; if (i % 2) for (let q = 0; q < 5; q++) c.ball(...P(x + Math.cos(q * 1.257) * 0.034, y + Math.sin(q * 1.257) * 0.034), 0.15, 0.019, 0.019, 0.016, 0, { tone: BLOOM }); else { const a = 0.9 + Math.sin(i * 3.3) * 0.9; c.swell(([[0, 0], [0.06, 0.04], [0.14, 0.03], [0.19, 0], [0.13, -0.035], [0.05, -0.035]] as Spot[]).map(([u, v]) => P(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a))), 0.12, 0.03, { edge: 0.03, tone: LEAVES }); } }
  },
  // Three friends hold a garland over their heads.
  wreath: (c, m) => {
    person(c, m, { x: 0.02, tall: 1.84, z: -0.03, way: 0.1, dress: 'gown', hair: 'long', arms: [[[-0.1, 0.81], [-0.07, 0.99], [-0.085, 1.14], 1.6, 1, 0.5, -0.05]] });
    person(c, m, { x: -0.27, tall: 1.88, z: 0.03, way: 0.2, dress: 'gown', hair: 'long', arms: [[[-0.1, 0.81], [-0.125, 0.985], [-0.06, 1.12], 1.3, 1, 0.45], [[0.1, 0.8], [0.13, 0.65], [0.115, 0.52], -1.6, 1, 0.5]] });
    person(c, m, { x: 0.31, tall: 1.92, z: 0.01, way: -0.3, dress: 'trousers', hair: 'short', arms: [[[0.115, 0.81], [0.135, 0.98], [0.05, 1.1], 1.9, -1, 0.9], [[-0.115, 0.8], [-0.15, 0.66], [-0.1, 0.56], -0.9, -1, 1]] });
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    c.swell(([[0, 0], [0.05, 0.06], [0.07, 0.16], [0.03, 0.27], [-0.03, 0.17], [-0.04, 0.06]] as Spot[]).map(([u, v]) => P(0.1 + u + v * 0.35, 1.2 + v)), 0.12, 0.03, { edge: 0.03, tone: LEAVES });
  },
  // Three young people, arm in arm, one with a branch of palm.
  globe: (c, m) => {
    person(c, m, { x: 0.02, tall: 1.9, z: -0.03, way: 0.25, dress: 'trousers', hair: 'short', arms: [] });
    person(c, m, { x: -0.26, tall: 1.84, z: 0.02, way: 0.35, dress: 'trousers', hair: 'short', arms: [[[-0.115, 0.81], [-0.17, 0.7], [-0.13, 0.835], 1.75, 1, 1], [[0.115, 0.8], [0.19, 0.665], [0.28, 0.69], 0.2, 1, 1]] });
    person(c, m, { x: 0.27, tall: 1.84, z: 0.03, way: -0.15, dress: 'gown', hair: 'long', sway: 0.12, arms: [[[0.1, 0.8], [0.13, 0.64], [0.1, 0.5], -1.5, -1, 0.45], [[-0.1, 0.8], [-0.155, 0.68], [-0.245, 0.69], 3.0, -1, 0.5]] });
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    for (let i = 0; i < 15; i++) { const t = i / 14, [x, y]: Spot = [-0.5 + t * 0.02 + t * t * 0.16, 1.62 + t * 0.82], long = 0.15 * Math.sin(Math.PI * (0.16 + t * 0.72)); for (const e of [1, -1]) c.limb([[...P(x, y), 0.14, 0.013], [...P(x + e * long * 0.72, y + long * 0.55), 0.15, 0.011], [...P(x + e * long, y + long * 0.95), 0.13, 0.004]], { tone: BLOOM, blend: 0.003 }); }
    c.limb([[...P(-0.5, 1.5), 0.15, 0.012], [...P(-0.47, 2.0), 0.16, 0.012], [...P(-0.33, 2.46), 0.14, 0.006]], { tone: BLOOM, blend: 0.003 });
  },
  // Doves fly up from their hands.
  doves: (c, m) => {
    person(c, m, { x: 0.02, tall: 1.84, z: 0.03, way: -0.1, dress: 'gown', hair: 'long', arms: [[[-0.1, 0.8], [-0.115, 0.64], [-0.02, 0.545], -0.5, 1, 0.5, 0.02], [[0.1, 0.8], [0.115, 0.64], [0.03, 0.54], -2.6, -1, 0.5, 0.03]] });
    person(c, m, { x: -0.3, tall: 1.86, z: 0, way: 0.55, dress: 'skirt', hair: 'plait', arms: [[[-0.1, 0.81], [-0.12, 0.985], [-0.045, 1.13], 1.35, 1, 0.45]] });
    person(c, m, { x: 0.33, tall: 1.92, z: -0.01, way: -0.25, dress: 'trousers', hair: 'short', arms: [[[0.115, 0.81], [0.135, 0.98], [0.07, 1.12], 1.75, -1, 0.9], [[-0.115, 0.81], [-0.13, 0.98], [-0.055, 1.1], 1.45, 1, 0.9, -0.03]] });
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    for (let i = 0; i < 9; i++) c.ball(...P(0.02 + ((i % 3) - 1) * 0.045, 1.36 + Math.floor(i / 3) * 0.045 + (i % 2) * 0.01), 0.17, 0.02, 0.02, 0.018, 0, { tone: BLOOM });
  },
  // Under an apple tree: one gives the others a twig in bloom.
  orchard: (c, m) => {
    person(c, m, { x: 0.02, tall: 1.84, z: 0.01, way: -0.2, dress: 'gown', hair: 'long', arms: [[[0.1, 0.8], [0.125, 0.66], [0.02, 0.655], 2.9, -1, 0.5, 0.03]] });
    person(c, m, { x: -0.3, tall: 1.86, z: 0.02, way: 0.3, dress: 'trousers', hair: 'short', arms: [[[-0.115, 0.8], [-0.14, 0.645], [-0.03, 0.6], 0.15, 1, 1, 0.02], [[0.115, 0.8], [0.15, 0.68], [0.06, 0.615], 3.0, 1, 1, 0.03]] });
    person(c, m, { x: 0.33, tall: 1.92, z: 0.02, way: -0.15, dress: 'trousers', hair: 'short', arms: [[[0.115, 0.8], [0.14, 0.64], [0.125, 0.5], -1.6, -1, 1], [[-0.115, 0.8], [-0.15, 0.68], [-0.13, 0.55], -1.4, 1, 1]] });
    const P = (x: number, y: number): Spot => [(x - m[0]) / m[2], (y - m[1]) / m[2]];
    c.limb([[...P(0.06, 1.5), 0.17, 0.008], [...P(0.1, 1.66), 0.17, 0.007], [...P(0.18, 1.78), 0.16, 0.004]], { tone: LEAVES, blend: 0.003 });
    for (const [x, y] of [[0.08, 1.62], [0.13, 1.72], [0.05, 1.7], [0.18, 1.78], [0.17, 1.68]] as Spot[]) for (let q = 0; q < 5; q++) c.ball(...P(x + Math.cos(q * 1.257) * 0.022, y + Math.sin(q * 1.257) * 0.022), 0.17, 0.0135, 0.0135, 0.012, 0, { tone: BLOOM });
  },
};
/** The figures of a panel in so many points a side: few of them for its shape, many for its glaze. Heights are in halves of its square; -1: nothing. */
export const model = (name: Name, size: number) => { const clay = new Clay(size); figures[name](clay, PANELS[name].clay); return clay; };

// ---------- glaze ----------

/** Dark ground of a panel: uneven glaze on tiles of a foot, joints between them. */
function ground(g: Glaze, x0: number, y0: number, x1: number, y1: number, [a, b]: [string, string], seed: number, tile = 0.34) {
  const dice = random(seed);
  g.run(box(x0, y0, x1 - x0, y1 - y0), [x0, y1, x0, y0], [[0, a, 0.16], [1, b, 0.16]]);
  g.within(box(x0, y0, x1 - x0, y1 - y0), () => {
    for (let i = 0; i < (x1 - x0) * (y1 - y0) * 90; i++) { const [x, y, r] = [dice(x0, x1), dice(y0, y1), dice(0.006, 0.03)]; g.tint(c => c.ellipse(x, y, r, r * 0.7, dice(0, 3), 0, 7), dice() > 0.5 ? 'rgba(150,172,214,.15)' : 'rgba(10,14,36,.16)'); }
    for (let y = y0 + tile * dice(0.3, 1); y < y1; y += tile) g.line([[x0, y], [x1, y]], 0.006, JOINT, 0.1);
    for (let x = x0 + tile * dice(0.3, 1); x < x1; x += tile * dice(0.8, 1.2)) g.line([[x, y0], [x, y1]], 0.006, JOINT, 0.1);
  });
}
function slab(g: Glaze, [x, y, w, h, out]: Slab, seed: number) {
  const dice = random(seed + 3), kind = dice(), high = 0.3 + out * 3.2, sunny = dice() > 0.45;
  g.run(box(x, y, w, h), sunny ? [x, y + h, x + w, y] : [x + w, y + h, x, y], [[0, MILK, high], [0.5, CREAM, high], [0.78, HAZE, high], [1, dice() > 0.5 ? SKY : BLUE, high]]);
  const row = (n: number, draw: (t: number) => unknown) => { for (let i = 1; i < n; i++) draw(i / n); };
  if (kind < 0.24) { row(7, t => g.line([[x + w * 0.14, y + h * t], [x + w * 0.86, y + h * t]], 0.006, '#8d97bd', high - 0.07)); row(4, t => g.line([[x + w * t, y + h * 0.1], [x + w * t, y + h * 0.9]], 0.005, '#8d97bd', high - 0.06)); } else if (kind < 0.42) row(6, t => g.line([[x + w * 0.42, y + h * t], [x + w * 0.94, y + h * t]], 0.012, MILK, high + 0.05)); else if (kind < 0.55) row(6, t => g.line([[x + w * t, y + h * 0.08], [x + w * t, y + h * 0.92]], 0.007, '#8f93a8', high - 0.08));
  g.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], 0.004, 'rgba(70,58,50,.55)', high - 0.05);
}
function ball(g: Glaze, [x, y, r, green]: Ball, seed: number) {
  const dice = random(seed + 11);
  if (green) {
    g.glow(disc(x, y, r), [x - r * 0.25, y + r * 0.35, 0, r * 1.15], [[0, '#6f95a6', 0.62], [0.55, TEAL, 0.52], [1, DEEP, 0.22]]);
    const turn = dice(-0.5, 0.5);
    for (let i = -3; i <= 3; i++) { const a = Math.PI / 2 + turn + i * 0.36; g.line([[x - Math.cos(a) * r * 0.55, y - Math.sin(a) * r * 0.62], [x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.25], [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86]], r * 0.045, '#0f2733', 0.3, true); }
    return;
  }
  g.glow(disc(x, y, r), [x - r * 0.3, y + r * 0.35, 0, r * 1.25], [[0, '#e4e4e8', 0.72], [0.55, CREAM, 0.6], [1, dice() > 0.5 ? SKY : '#76706e', 0.25]]);
  // A flower is pressed into every second one.
  if (dice() > 0.45) { g.line(Array.from({ length: 13 }, (_, i): Spot => [x + Math.cos((i / 12) * 6.2832) * r * 0.62, y + Math.sin((i / 12) * 6.2832) * r * 0.62]), r * 0.1, '#8a8894', 0.5); for (let k = 0; k < 5; k++) g.at(x, y, k * 1.2566 + 0.3, u => u.run(leaf(r * 0.52, r * 0.36), [0, 0, r * 0.5, 0], [[0, '#4a4a66', 0.4], [1, '#a9a8b4', 0.55]])); }
}
const cloud = (g: Glaze, x: number, y: number, s: number, tone = CREAM) => { for (const [a, b, r] of [[-0.9, 0, 0.5], [-0.25, 0.12, 0.62], [0.5, 0.02, 0.52], [1.05, -0.06, 0.34]]) g.glow(c => c.ellipse(x + a * s, y + b * s, r * s, r * s * 0.72, 0, 0, 7), [x + (a - 0.1) * s, y + (b + 0.25) * s, 0, r * s * 1.2], [[0, '#dcdce2', 0.7], [0.6, tone, 0.58], [1, '#7b809c', 0.28]]); };
/** A round flower on a stalk, as on all the lower fields. */
const bells = (g: Glaze, x: number, y: number, n: number, high: number, seed: number, tone: Stop[] = [[0, SKY, 0.34], [1, INK, 0.28]]) => {
  const dice = random(seed);
  for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * 0.062, h = high * dice(0.72, 1), bend = dice(-0.03, 0.03); g.at(a, y, Math.PI / 2 + bend, u => u.run(leaf(h, 0.06, bend), [0, 0, h, 0], tone)); ball(g, [a + bend * 1.2, y + h, 0.036 * dice(0.8, 1.15)], seed * 7 + i * 5); }
};
/** A bough that climbs, blossoms or leaves to both its sides. */
function bough(g: Glaze, x: number, y0: number, y1: number, seed: number, bloom: boolean) {
  const dice = random(seed), n = Math.round((y1 - y0) / 0.15), at = (t: number): Spot => [x + Math.sin(t * 5 + seed) * 0.035, y0 + (y1 - y0) * t];
  g.line(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.024, SEA, 0.42, true);
  for (let i = 0; i <= n; i++) for (const e of [1, -1]) {
    const [a, b] = at((i + 0.5) / (n + 1));
    g.at(a, b, Math.PI / 2 - e * dice(0.6, 1), u => { u.line([[0, 0], [0.1, 0]], 0.012, SEA, 0.4); if (!bloom || i % 2) u.run(leaf(dice(0.1, 0.14), 0.06), [0, 0, 0.13, 0], [[0, TEAL, 0.4], [1, HAZE, 0.56]]); });
    if (bloom) { const [p, q] = [a + e * dice(0.07, 0.1), b + dice(0.05, 0.1)]; for (let k = 0; k < 5; k++) g.at(p, q, k * 1.2566 + dice(0, 1), u => u.run(c => c.ellipse(0.019, 0, 0.018, 0.014, 0, 0, 7), [0, 0, 0.036, 0], [[0, CREAM, 0.5], [1, MILK, 0.66]])); g.glow(disc(p, q, 0.01), [p, q, 0, 0.01], [[0, RUST, 0.5], [1, RUST, 0.45]]); }
  }
}
/** Hills with a stream of light on them. */
const hills = (g: Glaze, x0: number, x1: number, y: number, seed: number) => {
  const dice = random(seed), w = x1 - x0;
  for (const [a, r, css] of [[0.2, 0.42, TEAL], [0.78, 0.46, SLATE], [0.5, 0.5, SEA], [0.08, 0.26, INK], [0.94, 0.28, TEAL]] as const) { const [x, s] = [x0 + w * (a + dice(-0.04, 0.04)), w * r]; g.run(c => { c.moveTo(x - s, y); c.quadraticCurveTo(x - s * 0.45, y + s * 1.35, x + s * 0.06, y + s * 1.06); c.quadraticCurveTo(x + s * 0.7, y + s * 0.8, x + s, y); c.closePath(); }, [x - s * 0.5, y + s, x + s * 0.4, y], [[0, '#8fa3bd', 0.5], [0.45, css, 0.42], [1, DEEP, 0.24]]); for (const k of [-0.4, -0.1, 0.25]) g.line([[x + k * s, y + s * (0.86 - Math.abs(k) * 0.6)], [x + k * s * 1.3, y + s * 0.4], [x + k * s * 1.6, y]], 0.005, '#1b3646', 0.3, true); }
};
/** A dove that flies to the right. */
const dove = (g: Glaze, x: number, y: number, size: number, turn: number, over = 1) => g.at(x, y, turn, u => {
  const white: Stop[] = [[0, '#e2e2e8', 0.72], [0.7, MILK, 0.64], [1, HAZE, 0.45]];
  u.run(shape([[-0.5, 0.05], [-0.95, 0.16], [-0.98, -0.02], [-0.8, -0.16], [-0.4, -0.12]], true), [-0.4, 0, -1, 0], white);
  u.run(shape([[-0.15, 0.08], [-0.5, 0.5], [-0.58, 0.95], [-0.2, 0.78], [0.1, 0.45], [0.22, 0.12]], true), [0, 0, -0.45, 0.9], white);
  u.run(shape([[0.62, 0.13], [0.52, 0.27], [0.3, 0.24], [-0.1, 0.13], [-0.55, 0.05], [-0.3, -0.18], [0.15, -0.2], [0.42, -0.02], [0.56, 0.06]], true), [0.2, 0.2, 0, -0.2], white);
  u.run(shape([[0.05, 0.06], [-0.12, 0.42], [-0.02, 0.9], [0.24, 0.62], [0.34, 0.16]], true), [0.1, 0, 0.05, 0.85], white);
  for (const [a, b, p, q] of [[0.1, 0.25, 0.02, 0.72], [0.18, 0.25, 0.14, 0.62], [-0.2, 0.3, -0.44, 0.78], [-0.1, 0.3, -0.26, 0.68], [-0.6, 0.06, -0.9, 0.08]]) u.line([[a, b], [p, q]], 0.03, '#8489a8', 0.5);
  u.run(shape([[0.6, 0.18], [0.76, 0.12], [0.6, 0.1]]), [0.6, 0, 0.76, 0], [[0, RUST, 0.6], [1, RUST, 0.5]]).tint(disc(0.47, 0.17, 0.03), '#2a2630');
}, size, over);
const ribbon = (g: Glaze, x: number, y: number, w: number, high: number, text: string) => {
  const arc = (t: number): Spot => [x + t * w, y + 0.09 * w * (1 - 4 * t * t)], fold: Stop[] = [[0, MILK, 0.5], [0.35, '#8e96b6', 0.36], [0.65, MILK, 0.52], [1, HAZE, 0.38]];
  for (const e of [1, -1]) { g.run(shape([[x + e * w * 0.4, y - high * 0.55], [x + e * w * 0.56, y - high * 0.8], [x + e * w * 0.56, y + high * 0.1], [x + e * w * 0.4, y + high * 0.2]]), [x + e * w * 0.4, 0, x + e * w * 0.56, 0], fold); g.run(shape([[x + e * w * 0.55, y - high * 1.05], [x + e * w * 0.7, y - high * 0.95], [x + e * w * 0.7, y + high * 0.05], [x + e * w * 0.55, y - high * 0.05]]), [x + e * w * 0.55, 0, x + e * w * 0.7, 0], fold); }
  const top = Array.from({ length: 21 }, (_, i) => arc(i / 20 - 0.5));
  g.run(shape([...top.map(([a, b]): Spot => [a, b + high / 2]), ...[...top].reverse().map(([a, b]): Spot => [a, b - high / 2])]), [x, y + high, x, y - high], [[0, MILK, 0.62], [0.7, CREAM, 0.62], [1, HAZE, 0.58]]);
  const { c } = g;
  [...text].forEach((l, i) => { const t = (i - (text.length - 1) / 2) / (text.length + 0.3), [a, b] = arc(t); g.at(a, b, -0.72 * t * 1, () => { c.save(); c.scale(0.01, -0.01); c.font = `600 ${high * 78}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = (g as unknown as { high: boolean }).high ? grey(0.42) : '#54505e'; c.fillText(l, 0, 0); c.restore(); }); });
};
/** Leaves of a book that stand beside a niche, one behind another. */
const pages = (g: Glaze, x: number, y0: number, y1: number, e: number) => { for (let i = 0; i < 4; i++) { const a = x + e * i * 0.088, top = y1 - i * 0.045; g.run(shape([[a, y0 + i * 0.02], [a + e * 0.098, y0 + i * 0.02 + 0.035], [a + e * 0.098, top - 0.02], [a + e * 0.05, top + 0.03], [a, top]]), [a, 0, a + e * 0.098, 0], [[0, '#cfd1da', 0.56 - i * 0.07], [0.6, HAZE, 0.5 - i * 0.07], [1, BLUE, 0.4 - i * 0.07]]); for (let y = y0 + 0.3; y < top - 0.1; y += 0.42) g.line([[a, y], [a + e * 0.098, y + 0.02]], 0.005, '#6d6a78', 0.4 - i * 0.07); } };
/** A portal between two towers; a hall under a dome. */
const portal = (g: Glaze, x: number, y: number, s: number) => {
  for (const e of [1, -1]) { g.run(box(x + e * 0.5 * s - 0.08 * s, y, 0.16 * s, 1.05 * s), [x + e * 0.5 * s - 0.08 * s, 0, x + e * 0.5 * s + 0.08 * s, 0], [[0, HAZE, 0.5], [0.4, MILK, 0.66], [1, SKY, 0.48]]); g.run(box(x + e * 0.5 * s - 0.1 * s, y + 0.94 * s, 0.2 * s, 0.13 * s), [0, y + s, 0, y + 0.9 * s], [[0, MILK, 0.7], [1, HAZE, 0.6]]); }
  g.run(box(x - 0.43 * s, y, 0.86 * s, 0.86 * s), [x, y + 0.86 * s, x, y], [[0, MILK, 0.56], [1, CREAM, 0.56]]);
  for (let i = 0; i < 7; i++) g.line([[x + (i - 3) * 0.12 * s, y + 0.74 * s], [x + (i - 3) * 0.12 * s, y + 0.82 * s]], 0.008, '#7c80a0', 0.46);
  g.run(c => { c.moveTo(x - 0.27 * s, y); c.lineTo(x - 0.27 * s, y + 0.36 * s); c.quadraticCurveTo(x - 0.25 * s, y + 0.55 * s, x, y + 0.68 * s); c.quadraticCurveTo(x + 0.25 * s, y + 0.55 * s, x + 0.27 * s, y + 0.36 * s); c.lineTo(x + 0.27 * s, y); c.closePath(); }, [x, y + 0.66 * s, x, y], [[0, INK, 0.3], [1, SKY, 0.34]]);
};
const dome = (g: Glaze, x: number, y: number, s: number) => {
  g.run(box(x - 0.5 * s, y, s, 0.24 * s), [x - 0.5 * s, 0, x + 0.5 * s, 0], [[0, MILK, 0.56], [1, HAZE, 0.5]]);
  for (let i = 0; i < 6; i++) g.line([[x + (i - 2.5) * 0.15 * s, y + 0.04 * s], [x + (i - 2.5) * 0.15 * s, y + 0.19 * s]], 0.014, SLATE, 0.4);
  g.glow(c => { c.moveTo(x - 0.46 * s, y + 0.24 * s); c.bezierCurveTo(x - 0.44 * s, y + 0.62 * s, x + 0.44 * s, y + 0.62 * s, x + 0.46 * s, y + 0.24 * s); c.closePath(); }, [x - 0.1 * s, y + 0.45 * s, 0, 0.5 * s], [[0, MILK, 0.74], [0.6, '#a5b4cf', 0.62], [1, SKY, 0.44]]);
  for (const k of [-0.28, -0.1, 0.1, 0.28]) g.line([[x + k * s * 1.3, y + 0.25 * s], [x + k * s, y + 0.44 * s], [x + k * 0.2 * s, y + 0.525 * s]], 0.007, '#6f7ba3', 0.56, true);
};

/** What all panels have: the ground, the steps of the frame, the niche with its arch and its foot. */
function frame(g: Glaze, name: Name, tones: { sky: [string, string]; aside: [string, string]; niche: string[] }) {
  const { form } = PANELS[name], f = FORM[form], { half, top, niche, arch, band, foot, base } = f, seed = name.length * 7 + name.charCodeAt(1), wide = form === 'wide';
  ground(g, -half, LOW, half, top, tones.aside, seed);
  const across = wide ? SIDE.middle : half;
  ground(g, -across, f.steps, across, top, tones.sky, seed + 1);
  if (wide) for (const e of [1, -1]) ground(g, Math.min(e * SIDE.from, e * half), SIDE.shelf, Math.max(e * SIDE.from, e * half), SIDE.top, tones.sky, seed + 2);
  // The steps: strips of half-round tiles, every one deeper than the last.
  const strips = (x0: number, x1: number, high: number, low: number[], open: number[]) => { for (let k = 0; k < STRIP.count; k++) {
    const d = k * STRIP.wide, w = STRIP.wide, v = 0.62 - k * 0.11, round: Stop[] = [[0, '#33406f', v - 0.05], [0.3, '#a3b4cc', v + 0.05], [0.55, '#6c83a8', v + 0.06], [1, '#222f52', v - 0.06]];
    for (const [i, x] of [x0 + d, x1 - d - w].entries()) if (open[i]) { const foot_ = low[i] + d; g.run(box(x, foot_, w, high - d - foot_), i ? [x + w, 0, x, 0] : [x, 0, x + w, 0], round); for (let y = foot_ + 0.33; y < high - d; y += 0.33) g.line([[x, y], [x + w, y]], 0.005, JOINT, v - 0.1); }
    g.run(c => { c.moveTo(x0 + d, high - d); c.lineTo(x1 - d, high - d); c.lineTo(x1 - d - w, high - d - w); c.lineTo(x0 + d + w, high - d - w); c.closePath(); }, [0, high - d, 0, high - d - w], round);
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.34) g.line([[x, high - d], [x, high - d - w]], 0.005, JOINT, v - 0.1);
  } };
  if (wide) { strips(-SIDE.middle, SIDE.middle, top, [f.steps, f.steps], [1, 1]); strips(SIDE.from, half, SIDE.top, [f.steps, LOW], [1, 1]); strips(-half, -SIDE.from, SIDE.top, [LOW, f.steps], [1, 1]); } else strips(-half, half, top, [f.steps, f.steps], [1, 1]);
  // The band over the niche, pale outside and sea-green towards it.
  const low = arch - 0.12;
  g.glow(c => { c.moveTo(-band, low); c.lineTo(-band, arch); c.arc(0, arch, band, Math.PI, 0, true); c.lineTo(band, low); c.closePath(); }, [0, arch, niche, band], [[0, TEAL, 0.34], [0.3, SEA, 0.42], [0.62, '#aab6c6', 0.54], [1, '#d2d4da', 0.6]]);
  for (const e of [1, -1]) { g.run(box(Math.min(e * niche, e * band), low, band - niche, arch - low + 0.002), [e * niche, 0, e * band, 0], [[0, TEAL, 0.34], [0.3, SEA, 0.42], [0.62, '#aab6c6', 0.54], [1, '#d2d4da', 0.6]]); g.run(box(Math.min(e * (band + 0.005), e * (band + 0.15)), low + 0.09, 0.145, 0.2), [0, low + 0.29, 0, low + 0.09], [[0, INK, 0.42], [1, '#a9b0cb', 0.46]]); }
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; g.line([[Math.cos(a) * niche, arch + Math.sin(a) * niche], [Math.cos(a) * band, arch + Math.sin(a) * band]], 0.006, '#575762', 0.32); }
  // The niche: pale at its edge, deep blue behind the heads.
  const hole: Path = c => { c.moveTo(-niche, base); c.lineTo(-niche, arch); c.arc(0, arch, niche, Math.PI, 0, true); c.lineTo(niche, base); c.closePath(); }, [n0, n1, n2] = tones.niche;
  g.run(hole, [0, arch + niche, 0, foot], [[0, n0, 0.3], [0.5, n1, 0.3], [1, n2, 0.3]]);
  g.within(hole, () => {
    for (const e of [1, -1]) g.run(box(Math.min(e * niche, e * niche * 0.55), base, niche * 0.45, arch + niche - base), [e * niche, 0, e * niche * 0.55, 0], [[0, 'rgba(205,207,216,.95)', 0.36], [0.35, 'rgba(160,172,206,.55)', 0.31], [1, 'rgba(120,140,190,0)', 0.3]]);
    g.glow(c => { c.rect(-niche, arch - 0.1, niche * 2, niche + 0.2); }, [0, arch - 0.06, niche * 0.45, niche * 1.02], [[0, 'rgba(120,140,190,0)', 0.3], [0.6, 'rgba(160,172,206,.5)', 0.31], [1, 'rgba(208,210,218,.96)', 0.36]]);
    for (const y of [0.62, 1.12, 1.62, 2.1, 2.55]) if (y < arch + 0.05) g.line([[-niche, y], [niche, y]], 0.005, '#3f3e50', 0.24);
    for (const e of [1, -1]) g.line([[e * niche * 0.62, base], [e * niche * 0.62, arch + niche * 0.74]], 0.005, '#3f3e50', 0.24);
  });
  return f;
}
/** What lies under the feet, and the shelf beside it. */
function foot(g: Glaze, name: Name) {
  const { form } = PANELS[name], { half, niche, foot: top, base } = FORM[form];
  g.run(box(-niche, base, niche * 2, top - base), [0, top, 0, base], [[0, MILK, 0.62], [0.45, '#a8b2d4', 0.6], [1, '#4c5cb0', 0.56]]);
  for (const x of [-0.3, 0.04, 0.33]) g.line([[x, base], [x, top]], 0.005, '#5a5868', 0.5);
  if (form === 'narrow') for (const e of [1, -1]) g.run(box(Math.min(e * niche, e * half), 0.305, half - niche, 0.13), [0, 0.435, 0, 0.305], [[0, '#6f9aa8', 0.5], [0.3, TEAL, 0.5], [0.5, DEEP, 0.44], [1, INK, 0.4]]);
}
/** A field of the lower row: its ground, and pale posts at both its sides. */
function cell(g: Glaze, x0: number, x1: number, y1: number, css: [string, string], seed: number, posts = true) {
  ground(g, x0, LOW, x1, y1, css, seed, 0.5);
  if (posts) for (const [x, to] of [[x0, 1], [x1 - 0.035, -1]]) g.run(box(x, LOW, 0.035, y1 - LOW), [to > 0 ? x : x + 0.035, 0, to > 0 ? x + 0.035 : x, 0], [[0, '#c9cbd6', 0.5], [1, SKY, 0.36]]);
}

/** One panel, its figures laid in by `put` between what is behind them and what is before. */
function panel(g: Glaze, name: Name, put: () => void) {
  const { slabs, balls } = PANELS[name], NIGHT: [string, string] = ['#3c5f6c', '#31505b'], AIR: [string, string] = ['#5f6a83', '#505b74'], VIOLET: [string, string] = ['#5b6499', '#4a5388'];
  const city = () => { slabs.map((s, i) => [s, i] as const).sort(([p], [q]) => p[4] - q[4]).forEach(([s, i]) => slab(g, s, name.charCodeAt(0) * 9 + i * 17)); balls.filter(b => b[3]).forEach((b, i) => ball(g, b, i * 13 + 5)); }, beads = () => balls.filter(b => !b[3]).forEach((b, i) => ball(g, b, i * 29 + name.length));
  if (PANELS[name].form === 'wide') {
    const scroll = name === 'scroll', f = frame(g, name, { sky: AIR, aside: NIGHT, niche: scroll ? ['#5a68a8', '#5f6eac', '#7c88bb'] : ['#7a90b8', '#75a0a6', '#5f8a98'] });
    for (const e of [1, -1]) {
      const at = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], [x0, x1] = at(SIDE.field[0], SIDE.field[1]), [p0, p1] = at(SIDE.post[0], SIDE.post[1]), [q0, q1] = at(SIDE.field[1], SIDE.edge[0]), [r0, r1] = at(SIDE.edge[0], SIDE.edge[1]);
      pages(g, e * 0.57, f.foot + 0.06, 2.42, e);
      ground(g, x0, 0.285, x1, SIDE.tooth + 0.04, VIOLET, e + 12);
      for (const [a, b] of [[p0, p1], [q0, q1]]) { g.run(box(a, a === p0 ? 0.3 : LOW, b - a, 2.62 - (a === p0 ? 0.3 : LOW)), [e > 0 ? a : b, 0, e > 0 ? b : a, 0], [[0, '#c6c9d4', 0.5], [0.5, '#7fa3ad', 0.48], [1, TEAL, 0.4]]); for (let y = 0.5; y < 2.5; y += 0.4) g.line([[a, y], [b, y]], 0.005, '#4a4c58', 0.36); }
      // Under the top a shelf, over it a box of its own.
      const [b0, b1] = at(SIDE.from + 0.224, SIDE.edge[1]);
      if (scroll) { for (const [k, t] of [[0, -0.2], [1, 0.25], [2, -0.1]]) g.at(b0 + 0.2 + k * 0.27, 3.14 + (k % 2) * 0.08, t, u => u.run(shape([[-0.15, -0.08], [-0.08, 0.02], [0.02, -0.03], [0.14, 0.07], [0.14, 0.2], [0.02, 0.1], [-0.08, 0.15], [-0.15, 0.05]], true), [-0.15, 0, 0.15, 0], [[0, MILK, 0.62], [0.3, SKY, 0.4], [0.55, MILK, 0.64], [0.8, HAZE, 0.42], [1, MILK, 0.6]])); for (const [x, y] of [[0.08, 3.36], [0.16, 3.3], [0.72, 3.0], [0.8, 3.06], [0.88, 3.36], [0.78, 3.38]]) ball(g, [b0 + x, y, 0.036], Math.round(x * 100)); } else for (let k = 0; k < 4; k++) {
        // Long horns of copper, as they blow at every feast.
        const y = 2.98 + k * 0.125, [from, to] = e > 0 ? [b0 + 0.04, b1 - 0.06] : [b1 - 0.04, b0 + 0.06], w = e;
        g.run(shape([[from, y - 0.012], [to - w * 0.24, y + 0.02], [to, y - 0.02], [to, y + 0.125], [to - w * 0.24, y + 0.065], [from, y + 0.022]]), [0, y + 0.1, 0, y - 0.02], [[0, '#8c8590', 0.52], [0.4, '#c9c4c6', 0.68], [1, '#4b4756', 0.4]]);
        for (const t of [0.3, 0.55]) g.line([[from + (to - from) * t, y - 0.006], [from + (to - from) * t, y + 0.045]], 0.016, '#a49ea6', 0.64);
      }
      g.run(box(b0, 2.8, b1 - b0, 0.13), [0, 2.93, 0, 2.8], [[0, '#a7a4a8', 0.66], [0.5, '#6d7488', 0.58], [1, '#242d4e', 0.4]]);
      bough(g, e * 2.3, 0.55, 2.6, e + 7, !scroll);
      cloud(g, e * (scroll ? 1.84 : 1.5), 2.5, 0.085); cloud(g, e * 1.36, scroll ? 1.78 : 1.72, 0.08); cloud(g, e * 1.9, scroll ? 1.36 : 1.22, 0.085);
    }
    city();
    if (scroll) { portal(g, 1.84, 1.02, 0.42); portal(g, -1.42, 1.66, 0.4); dome(g, 1.36, 0.72, 0.42); dome(g, -1.8, 1.0, 0.46); } else { dome(g, -1.44, 1.06, 0.44); portal(g, 1.84, 0.98, 0.42); }
    beads();
    for (const e of [1, -1]) {
      const at = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], [x0, x1] = at(1.13, 2.155), [y0, y1] = at(0.545, 1.13), [z0, z1] = at(2.155, 2.446);
      g.run(shape([[e * 0.55, 0.4], [e * 1.1, 0.4], [e * 1.06, 0.17], [e * 0.55, 0.17]]), [0, 0.42, 0, 0.16], [[0, SEA, 0.5], [0.4, TEAL, 0.46], [1, DEEP, 0.3]]);
      g.run(box(x0, 0.2, x1 - x0, 0.1), [0, 0.3, 0, 0.2], [[0, '#8fa9b8', 0.56], [0.4, SLATE, 0.5], [1, INK, 0.34]]);
      cell(g, y0, y1, 0.16, VIOLET, e + 31);
      cell(g, x0, x1, 0.2, VIOLET, e + 33);
      cell(g, z0, z1, 0.3, NIGHT, e + 35, false);
      g.run(shape([[e * 2.17, 0.3], [e * 2.44, LOW], [e * 2.36, LOW], [e * 2.16, 0.12]]), [0, 0.3, 0, LOW], [[0, '#a8a7b0', 0.56], [1, '#4a5378', 0.4]]);
      bells(g, e * 0.84, LOW + 0.02, 7, 0.42, e + 41);
      g.within(box(x0 + 0.035, LOW, x1 - x0 - 0.07, 0.62), () => { hills(g, x0, x1, LOW, e + 43); cloud(g, e * 1.44, 0.07, 0.06); cloud(g, e * 1.94, -0.02, 0.05); bells(g, e * 1.64, LOW + 0.02, 5, 0.3, e + 47, [[0, RUST, 0.5], [1, '#8a6a58', 0.46]]); });
    }
    foot(g, name);
    cell(g, -0.545, 0.545, f.base, VIOLET, 51);
    g.within(box(-0.51, LOW, 1.02, f.base - LOW), () => { hills(g, -0.5, 0.5, LOW, 53); cloud(g, -0.22, 0.13, 0.065); cloud(g, 0.26, -0.02, 0.055); });
    put();
    if (scroll) { ribbon(g, 0, 2.98, 0.62, 0.15, 'ТОШКЕНТ'); for (const [x, y, r] of [[-0.05, 3.15, 0.042], [0.05, 3.17, 0.05], [-0.15, 2.84, 0.04], [0.12, 2.83, 0.042], [0.2, 2.79, 0.04]] as Ball[]) ball(g, [x, y, r], Math.round(y * 50)); } else for (const [x, y] of [[0.47, 1.98], [0.52, 1.84], [0.46, 1.7], [0.5, 1.5], [-0.36, 1.2], [-0.42, 1.08], [-0.33, 1.0]]) for (let k = 0; k < 5; k++) g.at(x, y, k * 1.2566, u => u.run(c => c.ellipse(0.022, 0, 0.021, 0.016, 0, 0, 7), [0, 0, 0.04, 0], [[0, SKY, 0.4], [1, MILK, 0.62]]));
    return;
  }
  const sea = name === 'globe' || name === 'orchard';
  const f = frame(g, name, { sky: AIR, aside: name === 'globe' ? ['#2f6072', '#264b5b'] : NIGHT, niche: sea ? ['#5f8c99', '#628aa1', '#7b8abb'] : ['#5d69aa', '#5f74a9', '#7b88c0'] });
  if (name === 'globe') for (const e of [1, -1]) for (let k = 0; k < 4; k++) {
    // Flags that lean out, each behind the one before it.
    const x = e * (0.66 + k * 0.125), y = 2.08 - k * 0.07;
    g.run(shape([[x - e * 0.05, 0.47 + k * 0.03], [x + e * 0.05, 0.47], [x + e * 0.065, y - 0.5], [x - e * 0.05, y - 0.55]]), [x - e * 0.06, 0, x + e * 0.06, 0], [[0, MILK, 0.56], [0.5, HAZE, 0.48], [1, BLUE, 0.36]]);
    g.run(shape([[x - e * 0.05, y], [x + e * 0.0, y - 0.13], [x + e * 0.055, y - 0.19], [x + e * 0.03, y - 0.4], [x + e * 0.075, y - 0.66], [x - e * 0.0, y - 0.58], [x - e * 0.055, y - 0.64], [x - e * 0.03, y - 0.36]], true), [x - e * 0.05, 0, x + e * 0.07, 0], [[0, '#d9cfcb', 0.66], [0.45, '#a9858a', 0.52], [1, '#cfc4c4', 0.62]]);
  }
  if (name === 'orchard') for (const e of [1, -1]) { bough(g, e * 0.86, 0.45, 2.3, e * 3 + 61, false); for (const [x, y] of [[0.72, 1.3], [1.02, 1.5], [0.74, 1.72], [1.04, 1.9], [0.8, 2.12], [0.98, 2.26], [0.7, 2.3], [1.06, 1.1]]) ball(g, [e * x, y + e * 0.04, 0.052], Math.round(x * 90 + y * 7)); }
  city();
  beads();
  if (name === 'wreath') for (const [x, y, s] of [[-0.86, 2.3, 0.075], [0.88, 2.24, 0.08], [0.9, 0.98, 0.06]]) cloud(g, x, y, s);
  if (name === 'doves') for (const e of [1, -1]) for (let i = 0; i < 6; i++) { const x = e * (0.64 + (i % 3) * 0.19 + (i > 2 ? 0.09 : 0)), h = (i > 2 ? 0.62 : 0.85) - (i % 2) * 0.09; g.at(x, 0.43, Math.PI / 2 - e * 0.05, u => { u.line([[0, 0], [h * 0.5, 0.012], [h * 0.8, 0]], 0.05, i % 2 ? SLATE : BLUE, 0.36, true); u.at(h * 0.55, 0, 0, v => { v.run(leaf(h * 0.5, 0.17, (i % 2 ? 1 : -1) * 0.03), [0, 0, h * 0.5, 0], [[0, BLUE, 0.4], [0.5, SEA, 0.52], [1, '#8fa3c8', 0.46]]); for (let k = 1; k < 6; k++) for (const s of [1, -1]) v.line([[h * 0.07 * k, 0], [h * (0.07 * k + 0.05), s * 0.05 * Math.sin((k / 6) * Math.PI)]], 0.005, INK, 0.34); }); }); }
  foot(g, name);
  const y = f.base;
  cell(g, -f.half, -f.niche, 0.305, VIOLET, 71, false);
  cell(g, f.niche, f.half, 0.305, VIOLET, 72, false);
  cell(g, -f.niche, f.niche, y, [TEAL, DEEP], 73);
  if (name === 'globe') { g.glow(c => { c.moveTo(-0.46, LOW); c.arc(0, LOW, 0.46, Math.PI, 0, true); c.closePath(); }, [-0.1, LOW + 0.24, 0, 0.56], [[0, '#7f8fd0', 0.66], [0.5, BLUE, 0.56], [1, '#b9c3dc', 0.4]]); for (const e of [1, -1]) g.at(e * 0.64, -0.3, e > 0 ? 0.75 : Math.PI - 0.75, u => { u.line([[0, 0], [0.5, 0]], 0.014, MILK, 0.5); for (let i = 0; i < 6; i++) for (const s of [1, -1]) u.at(0.07 + i * 0.075, 0, s * 0.75, v => v.run(leaf(0.1, 0.05), [0, 0, 0.1, 0], [[0, HAZE, 0.46], [1, MILK, 0.6]])); }, 1, e); }
  if (name === 'doves') { g.run(shape([[-0.4, LOW], [-0.13, y - 0.05], [0.13, y - 0.05], [0.4, LOW]]), [0, y, 0, LOW], [[0, INK, 0.6], [0.6, BLUE, 0.56], [1, '#aab4da', 0.5]]); for (const e of [1, -1]) { bells(g, e * 0.9, LOW + 0.02, 7, 0.55, e + 81); bells(g, e * 0.42, LOW + 0.02, 3, 0.44, e + 83); } }
  if (name === 'wreath') {
    for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; g.run(shape([[t * 0.28 - 0.014, y - 0.06], [t * 0.28 + 0.014, y - 0.06], [t * 0.95 + 0.045, LOW], [t * 0.95 - 0.045, LOW]]), [0, y, 0, LOW], [[0, '#27306a', 0.6], [1, '#c5c7d2', 0.5]]); }
    for (const e of [1, -1]) { g.line([[e * 0.86, LOW], [e * 0.86, -0.2], [e * 0.78, 0.0]], 0.03, CREAM, 0.44, true); g.line([[e * 0.86, -0.25], [e * 0.97, 0.02]], 0.026, CREAM, 0.44); for (let i = 0; i < 11; i++) ball(g, [e * 0.87 + Math.cos(i * 2.4) * 0.062 * Math.sqrt(i), 0.03 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i), 0.05], i * 7 + 3); }
  }
  if (name === 'orchard') { for (const e of [1, -1]) for (let i = 0; i < 9; i++) { const x = e * (0.62 + i * 0.065); g.line([[x, LOW], [x + e * 0.16, 0.28]], 0.022, i % 2 ? SLATE : INK, 0.3 + (i % 2) * 0.12); } for (let i = 0; i < 7; i++) g.line([[(i - 3) * 0.07, LOW], [(i - 3) * 0.09, -0.2], [(i - 3) * 0.115, -0.05]], 0.026, MILK, 0.5, true); for (let i = 0; i < 15; i++) ball(g, [((i % 8) - 3.5) * 0.105 + (i > 7 ? 0.05 : 0), -0.05 + (i > 7 ? 0.085 : 0) + Math.sin(i * 3) * 0.015, 0.055], i * 11 + 2); }
  put();
  if (name === 'wreath') {
    // The garland: leaves, blossoms and bolls on two boughs that cross, a dove over them.
    for (const e of [1, -1]) { const at = (t: number): Spot => [e * (0.02 + t * 0.56), 2.43 + Math.sin(t * 2.6) * 0.1 + t * t * 0.1]; g.line(Array.from({ length: 8 }, (_, i) => at(i / 7 - 0.12)), 0.03, CREAM, 0.6, true); for (let i = 0; i < 9; i++) { const [x, y2] = at(i / 8.5), a = e > 0 ? 0.4 : Math.PI - 0.4; if (i % 3 === 1) for (const s of [1, -1]) g.at(x, y2, a + s * 0.95, u => u.run(leaf(0.13, 0.075), [0, 0, 0.13, 0], [[0, '#8f93a2', 0.6], [1, MILK, 0.78]])); ball(g, [x, y2 + 0.04 * (i % 2 ? 1 : -1), 0.044], i * 5 + (e > 0 ? 1 : 4)); ball(g, [x + 0.03, y2 - 0.045 * (i % 2 ? 1 : -1), 0.034], i * 5 + 2); } }
    dove(g, 0.0, 2.68, 0.17, 0.25);
  }
  if (name === 'globe') {
    for (let i = -3; i <= 3; i++) if (i) g.run(box(i * 0.088 - 0.04, 2.46 + (i % 2) * 0.03, 0.08, 0.24 - Math.abs(i) * 0.03), [i * 0.088 - 0.04, 0, i * 0.088 + 0.04, 0], [[0, MILK, 0.56], [1, HAZE, 0.44]]);
    g.glow(disc(0, 2.64, 0.155), [-0.05, 2.7, 0, 0.19], [[0, '#e3e3e8', 0.86], [0.6, CREAM, 0.74], [1, '#8b90ac', 0.4]]);
    for (const line of [[[-0.1, 2.72], [-0.04, 2.7], [-0.06, 2.62], [-0.01, 2.56]], [[0.02, 2.76], [0.07, 2.7], [0.05, 2.64], [0.11, 2.6]], [[-0.13, 2.6], [-0.08, 2.57], [-0.07, 2.52]]] as Spot[][]) g.line(line, 0.008, '#7a6f6c', 0.6, true);
    for (const [x, y2] of [[-0.3, 2.44], [-0.38, 2.5], [0.3, 2.45], [0.39, 2.49], [0.2, 2.83], [0.28, 2.79], [-0.24, 2.8]]) ball(g, [x, y2, 0.036], Math.round(x * 100) + 50);
  }
  if (name === 'doves') { for (const [x, y2, s, t, o] of [[-0.33, 2.52, 0.19, 0.3, 1], [-0.03, 2.56, 0.18, 0.1, 1], [-0.02, 2.82, 0.18, 0.2, 1], [0.3, 2.68, 0.18, -0.1, 1], [0.28, 2.46, 0.17, 0.5, 1]]) dove(g, x, y2, s, t, o); dove(g, 0.72, 2.62, 0.19, Math.PI - 0.1, -1); for (const [x, y2] of [[-0.2, 2.7], [0.14, 2.62], [0.13, 2.43], [-0.18, 2.4], [0.44, 2.58], [0.02, 2.4], [0.7, 2.44]]) ball(g, [x, y2, 0.045], Math.round(x * 80) + 60); }
  if (name === 'orchard') g.line([[-0.44, 2.5], [-0.2, 2.56], [0, 2.52], [0.22, 2.56], [0.45, 2.48]], 0.02, RUST, 0.4, true);
}

const kept = new Map<Name, Clay>();
const clay = (name: Name) => { const size = Math.round(PANELS[name].clay[2] * 2 * SHEET.scale); return kept.get(name) ?? kept.set(name, model(name, size)).get(name)!; };
/** Draws the whole sheet; `lay` puts the figures of a panel where its square begins on it. */
function draw(c: Pen, high: boolean, lay: (name: Name, x: number, y: number) => void) {
  const { scale, size } = SHEET;
  c.fillStyle = high ? grey(0.16) : DEEP;
  c.fillRect(0, 0, ...size);
  for (const name of order) {
    const { half, top } = FORM[PANELS[name].form], [px, py] = corner(name), [cx, cy, r] = PANELS[name].clay;
    c.save();
    c.beginPath();
    c.rect(px, py, half * 2 * scale, (top - LOW) * scale);
    c.clip();
    c.translate(px + half * scale, py + top * scale);
    c.scale(scale, -scale);
    panel(new Glaze(c, high), name, () => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); lay(name, Math.round(px + (half + cx - r) * scale), Math.round(py + (top - cy - r) * scale)); c.restore(); });
    c.restore();
  }
}
/** The colours of all panels. */
export function panels() {
  const { canvas, c } = paper(...SHEET.size);
  draw(c, false, (name, x0, y0) => {
    const { h, size } = clay(name), tones = clay(name).colours(), sheet = c.getImageData(x0, y0, size, size), d = sheet.data, at = (i: number, j: number) => h[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))], low = PANELS[name].clay[1] - PANELS[name].clay[2], metre = (PANELS[name].clay[2] * 2) / size;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = j * size + i, v = h[k];
      // Where somebody stands close by, the glaze behind is darker.
      let over = 0;
      for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [6, 0], [-6, 0], [0, 6], [0, -6]]) { const q = at(i + a, j + b); if (q > -0.99) over += Math.max(0, Math.min(0.06, q - Math.max(v, -0.05))); }
      const dark = ease(0.03, 0.32, over);
      if (v <= -0.99) { for (let n = 0; n < 3; n++) d[k * 4 + n] *= 1 - 0.55 * dark; continue; }
      const s = (size * 0.25) as number, sx = ((at(i + 1, j) <= -0.99 ? v : at(i + 1, j)) - (at(i - 1, j) <= -0.99 ? v : at(i - 1, j))) * s, sy = ((at(i, j - 1) <= -0.99 ? v : at(i, j - 1)) - (at(i, j + 1) <= -0.99 ? v : at(i, j + 1))) * s, steep = Math.hypot(sx, sy);
      // White glaze, blue where it runs down and gathers, brown in the lines.
      const [x, y] = [i * metre, low + (size - j) * metre], cloud = 0.5 * noise(x * 5, y * 4) + 0.35 * noise(x * 13, y * 11) + 0.15 * noise(x * 60, y * 60), blue = Math.min(0.62, ease(1.2, 0.4, y) * 0.5 * cloud + ease(0.35, 1.8, steep) * 0.42 * (0.4 + cloud)), deep = (1 - 0.35 * dark) * (0.82 + 0.3 * cloud);
      for (let n = 0; n < 3; n++) d[k * 4 + n] = (tones[k * 4 + n] * (0.9 + 0.16 * cloud) * (1 - blue) + [116, 126, 186][n] * blue) * deep;
      d[k * 4 + 3] = 255;
    }
    c.putImageData(sheet, x0, y0);
  });
  return canvas;
}
/** Their slopes: of what is drawn from greys, of the figures straight from the clay, which is finer than any grey. */
export function panelReliefs(): Slopes {
  const { scale, size: [wide, high] } = SHEET, places: [Name, number, number][] = [], made = relief(c => draw(c, true, (name, x, y) => void places.push([name, x, y])), [wide, high], { depth: 0.075, span: wide / scale, soft: 1 }), { data } = made;
  for (const [name, x0, y0] of places) {
    const { h, size } = clay(name), flat = 0.0, at = (i: number, j: number) => { const v = h[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))]; return v <= -0.99 ? flat : v; }, mean = (i: number, j: number) => (at(i, j) * 2 + at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1)) / 6;
    kept.delete(name);
    for (let j = 1; j < size - 1; j++) for (let i = 1; i < size - 1; i++) {
      if (h[j * size + i] <= -0.99) continue;
      // Heights are in halves of the square, and so are its points.
      const sx = ((mean(i + 1, j) - mean(i - 1, j)) * size) / 4, sy = ((mean(i, j - 1) - mean(i, j + 1)) * size) / 4, long = Math.sqrt(1 + sx * sx + sy * sy), around = (at(i + 9, j) + at(i - 9, j) + at(i, j + 9) + at(i, j - 9) + at(i + 5, j + 5) + at(i - 5, j - 5) + at(i + 5, j - 5) + at(i - 5, j + 5)) / 8, k = ((high - 1 - (y0 + j)) * wide + x0 + i) * 4;
      data[k] = (-sx / long) * 127.5 + 127.5;
      data[k + 1] = (-sy / long) * 127.5 + 127.5;
      data[k + 2] = Math.max(0.3, Math.min(1, 1 + (at(i, j) - around) * 7)) * 255;
    }
  }
  return made;
}

// ---------- the relief over the stairs ----------

/** Three rounds one on another and the field behind them: their radii and how far each stands out; the middle over the platform; the field, half its width, from and to. The shield on top. */
export const SUN = { radii: [1.114, 1.944, 2.809], out: [0.36, 0.18, 0.095], field: 0.03, y: 4.907, half: 3.24, low: 3.66, high: 6.13, rim: 0.085, shield: { half: 0.55, top: 0.8, low: -0.81, out: 0.43 } };
/** A ray: where it points, from and to which radius, half its width, how high its ridge is, which one it is, and whether it runs out to a point or ends in two blunt tongues. */
export type Ray = [turn: number, from: number, to: number, half: number, ridge: number, seed: number, blunt: boolean];
/** At `t` of a ray's length: how far its ridge sways aside, and half its width, both in halves of its greatest width. */
export const sway = (seed: number, t: number) => Math.sin(t * 5.4 + seed * 2.1) * 0.34 * Math.min(1, t * 2.5);
export const broad = (t: number, blunt: boolean) => { const way = blunt ? [0.7, 0.84, 0.98, 0.9, 1, 0.84, 0.5] : [0.6, 0.74, 0.92, 1, 0.84, 0.44, 0], k = Math.min(5.999, t * 6), i = Math.floor(k); return way[i] + (way[i + 1] - way[i]) * (k - i); };
export const RAYS: Ray[][] = (() => {
  const dice = random(19), wave = (i: number) => [0.96, 0.8, 0.9, 0.72][i % 4];
  const fan = (ring: number, n: number, r0: number, r1: number, half: number, ridge: number, most = Math.PI / 2) => Array.from({ length: n }, (_, i): Ray => { const turn = -most + ((i + 0.5) / n) * most * 2, k = wave(i); return [turn + dice(-0.02, 0.02), r0, r0 + (r1 - r0) * k * dice(0.94, 1.02), half * (0.8 + k * 0.35), ridge, ring * 17 + i, ring > 1]; });
  return [[], fan(1, 23, 1.124, 1.9, 0.07, 0.045), fan(2, 13, 1.954, 2.76, 0.084, 0.036, 0.72), fan(3, 9, 2.819, 3.75, 0.084, 0.03, 0.48)];
})();
/** The sheet: the right half of the whole without the round in the middle, and under it that round twice, for the two ends. */
export const ROUND = { scale: 330, size: [1456, 1552] as [number, number], middle: 728, under: 822 };
/** Where a place lies on it: `which` -1 for the field, 0 and 1 for the two rounds; (x, y) from the middle of the relief. */
export function onRound(which: number, x: number, y: number): [number, number] {
  const { scale, size, middle, under } = ROUND;
  return which < 0 ? [(2 + Math.abs(x) * scale) / size[0], 1 - (2 + (SUN.high - SUN.y - y) * scale) / size[1]] : [(which * middle + (x / SUN.radii[0] + 1) * middle * 0.498 + 1.5) / size[0], 1 - (under + (1 - y / SUN.radii[0]) * middle * 0.498 + 1.5) / size[1]];
}
const GOLD = '#968766', HONEY = '#73664a', STONE = '#8d857c';
/** A ribbon of gilt that sways and runs out to a point, or to two. */
function ray(g: Glaze, [turn, from, to, half, , seed, blunt]: Ray) {
  const long = to - from, side = (k: number): Spot[] => Array.from({ length: 13 }, (_, i) => [(i / 12) * long * (blunt && i === 12 ? (k > 0 ? 1 : 0.95) : 1), (sway(seed, i / 12) + k * broad(i / 12, blunt)) * half]), path = shape([...side(1), ...(blunt ? [[long * 0.9, sway(seed, 0.95) * half] as Spot] : []), ...side(-1).reverse()]);
  g.at(Math.cos(turn) * from, Math.sin(turn) * from, turn, u => {
    u.run(path, [0, half, 0, -half], [[0, '#8b7b55', 0.34], [0.4, '#b9a574', 0.5], [0.5, '#cbb888', 0.56], [0.58, '#9a8859', 0.48], [1, '#77683f', 0.32]]);
    for (const [k, css, v] of [[0.5, '#8f7e54', 0.45], [0, '#d3c294', 0.58], [-0.5, '#7b6b43', 0.44]] as const) u.line(Array.from({ length: 8 }, (_, i) => { const t_ = i / 7.3; return [t_ * long, (sway(seed, t_) + k * broad(t_, blunt)) * half]; }), 0.008, css, v, true);
    // Towards its end the gilt is worn down to the stone.
    const worn = u.c.createLinearGradient(long * 0.45, 0, long, 0);
    worn.addColorStop(0, 'rgba(150,140,126,0)');
    worn.addColorStop(1, 'rgba(150,140,126,.62)');
    u.tint(path, worn);
  });
}
/** Rough stone mass, painted grey, with the strokes of the trowel. */
function mass(g: Glaze, path: Path, [x0, y0, x1, y1]: number[], css: [string, string], v: number, seed: number) {
  const dice = random(seed);
  g.run(path, [x0, y1, x1, y0], [[0, css[0], v], [1, css[1], v]]);
  g.within(path, () => { for (let i = 0; i < 2600; i++) { const [x, y, a, l] = [dice(x0, x1), dice(y0, y1), dice(-0.5, 0.5), dice(0.02, 0.09)]; g.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], dice(0.004, 0.014), dice() > 0.5 ? 'rgba(206,198,186,.13)' : 'rgba(70,64,58,.11)', v + dice(-0.008, 0.008)); } });
}
/** The band along the edge of a round. Those of the three great rounds are built, so that they have no height on the sheet. */
const edge = (r: number, wide = SUN.rim, pale = false): [Path, number[], Stop[]] => { const v = wide === SUN.rim ? [0.3, 0.3, 0.3, 0.3] : [0.5, 0.66, 0.68, 0.56]; return [c => { c.arc(0, 0, r, 0, Math.PI * 2); c.moveTo(r - wide, 0); c.arc(0, 0, r - wide, 0, Math.PI * 2, true); }, [0, 0, r - wide, r], [[0, HONEY, v[0]], [0.2, pale ? '#b3a794' : GOLD, v[1]], [0.75, pale ? '#c4b8a3' : '#a0906b', v[2]], [1, '#85754f', v[3]]]]; };
/** The stone along the rim of a round is rubbed pale. */
const rubbed = (g: Glaze, r: number) => { const inside = r - SUN.rim, pale = g.c.createRadialGradient(0, 0, inside - 0.2, 0, 0, inside); pale.addColorStop(0, 'rgba(226,210,196,0)'); pale.addColorStop(1, 'rgba(226,210,196,.5)'); g.tint(disc(0, 0, inside), pale); };
/** The round in the middle: a shield with the name; on it a sun over the city and what the city is proud of. Nothing of the arms of any state. */
function heart(g: Glaze, which: number) {
  mass(g, disc(0, 0, 1.114), [-1.1, -1.1, 1.1, 1.1], ['#7c7a7e', '#656264'], 0.3, 5 + which);
  g.glow(...edge(1.114));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, long = [0.47, 0.44, 0.49][i % 3];
    g.at(Math.cos(a) * 0.48, Math.sin(a) * 0.48, a, u => { for (const s of [1, -1]) u.run(shape([[0, 0], [0, s * 0.03], [long, s * 0.098], [long * 0.8, 0]]), [0, s * 0.09, 0, 0], [[0, s > 0 ? '#b3a37c' : '#766a4c', 0.36], [1, s > 0 ? '#94845a' : '#a08f64', 0.56]]); });
  }
  const { half: w, top, low } = SUN.shield, outline = (k: number): Path => c => { const [a, t, b] = [w - k, top - k, low + k], lip = b + 0.085; c.moveTo(-a, t); c.lineTo(a, t); c.lineTo(a, lip + 0.14); c.quadraticCurveTo(a, lip, a - 0.14, lip); c.quadraticCurveTo(0.12, lip, 0, b); c.quadraticCurveTo(-0.12, lip, 0.14 - a, lip); c.quadraticCurveTo(-a, lip, -a, lip + 0.14); c.closePath(); };
  g.run(outline(0), [-w, top, w, low], [[0, '#c4a662', 0.72], [0.5, '#a3864e', 0.7], [1, '#8d7242', 0.66]]);
  g.run(outline(0.05), [0, top, 0, low], [[0, '#2b2724', 0.5], [1, '#2b2724', 0.5]]);
  const field: Path = c => { const a = w - 0.085, t = top - 0.285, b = low + 0.1, lip = b + 0.075; c.moveTo(-a, t - 0.02); c.quadraticCurveTo(-a * 0.6, t + 0.035, -0.2, t + 0.01); c.quadraticCurveTo(-0.06, t, 0, t - 0.03); c.quadraticCurveTo(0.06, t, 0.2, t + 0.01); c.quadraticCurveTo(a * 0.6, t + 0.035, a, t - 0.02); c.lineTo(a, lip + 0.1); c.quadraticCurveTo(a, lip, a - 0.1, lip); c.quadraticCurveTo(0.11, lip, 0, b); c.quadraticCurveTo(-0.11, lip, 0.1 - a, lip); c.quadraticCurveTo(-a, lip, -a, lip + 0.1); c.closePath(); };
  g.run(field, [0, top, 0, low], [[0, '#a8926e', 0.6], [0.42, '#a48a76', 0.6], [0.62, '#97706a', 0.6], [1, '#a98c86', 0.6]]);
  g.within(field, () => {
    const sun = 0.1;
    for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13) * Math.PI; g.at(0, sun, a, u => { for (const s of [1, -1]) u.run(shape([[0.24, s * 0.012], [0.62, s * 0.05], [0.58, 0]]), [0, s * 0.05, 0, 0], [[0, s > 0 ? '#c5a765' : '#80693d', 0.56], [1, '#b0935a', 0.74]]); }); }
    // The city: houses of many heights, a portal, a dome; a canal runs before them.
    const dice = random(61);
    for (let i = 0; i < 12; i++) { const x = -0.46 + i * 0.078, h = (i > 3 && i < 8 ? 0.16 : 0.24) * dice(0.75, 1.25); g.run(box(x, -0.2, 0.07, h + 0.02), [x, 0, x + 0.07, 0], [[0, '#c3b9ac', 0.72 + (i % 2) * 0.06], [0.7, '#9b9187', 0.7 + (i % 2) * 0.06], [1, '#6f6760', 0.62]]); for (let y = -0.16; y < h - 0.22; y += 0.035) g.line([[x + 0.012, y], [x + 0.056, y]], 0.006, '#7c746c', 0.62); }
    for (const e of [1, -1]) g.run(box(e * 0.33 - 0.022, -0.2, 0.044, 0.36), [e * 0.33 - 0.022, 0, e * 0.33 + 0.022, 0], [[0, '#8d857a', 0.74], [0.4, '#cfc6b8', 0.86], [1, '#7b736b', 0.7]]);
    for (const [k, css] of [[0, '#5b6f86'], [1, '#6a7c8f'], [2, '#53677e']] as const) g.run(c => { const y = -0.2 - k * 0.055; c.moveTo(-0.5, y); for (let i = 0; i <= 20; i++) c.lineTo(-0.5 + i * 0.05, y + Math.sin(i * 1.05 + k) * 0.01); c.lineTo(0.5, y - 0.07); c.lineTo(-0.5, y - 0.07); c.closePath(); }, [0, -0.2 - k * 0.055, 0, -0.27 - k * 0.055], [[0, '#a3b3c4', 0.72], [0.3, css, 0.66], [1, css, 0.6]]);
    // A carnation, as craftsmen of this city have always drawn it, and its leaves.
    g.line([[0, -0.62], [0.01, -0.5], [0, -0.43]], 0.022, '#5d6b4a', 0.72, true);
    for (const e of [1, -1]) { g.at(0, -0.6, e > 0 ? 0.5 : Math.PI - 0.5, u => u.run(leaf(0.3, 0.07, e * 0.05), [0, 0, 0.3, 0], [[0, '#56634a', 0.66], [1, '#8b9778', 0.78]])); g.at(0, -0.53, e > 0 ? 0.95 : Math.PI - 0.95, u => u.run(leaf(0.17, 0.045), [0, 0, 0.17, 0], [[0, '#56634a', 0.66], [1, '#8b9778', 0.78]])); }
    for (let i = 0; i < 7; i++) g.at(0, -0.46, Math.PI / 2 + (i - 3) * 0.36, u => { const long = 0.19 - Math.abs(i - 3) * 0.012; u.run(c => { c.moveTo(0, 0); c.lineTo(long * 0.82, 0.038); for (let k = 0; k < 4; k++) { c.lineTo(long * (k % 2 ? 0.88 : 1), 0.038 - (k + 0.5) * 0.019); } c.lineTo(long * 0.82, -0.038); c.closePath(); }, [0, 0, long, 0], [[0, '#6b3430', 0.68], [0.6, '#96504a', 0.82], [1, '#b57d75', 0.9]]); });
    g.run(shape([[-0.035, -0.48], [0.035, -0.48], [0.045, -0.41], [-0.045, -0.41]]), [0, -0.41, 0, -0.48], [[0, '#7d8a66', 0.88], [1, '#4f5b40', 0.78]]);
    for (const e of [1, -1]) for (let i = 0; i < 2; i++) g.at(e * (0.24 + i * 0.13), -0.56 + i * 0.04, 0, u => { u.line([[0, -0.1], [0, 0]], 0.012, '#5d6b4a', 0.7); for (const a of [0, 2.094, 4.189]) u.glow(disc(Math.cos(a + Math.PI / 2) * 0.03, 0.02 + Math.sin(a + Math.PI / 2) * 0.03, 0.033), [Math.cos(a + Math.PI / 2) * 0.03, 0.03 + Math.sin(a + Math.PI / 2) * 0.03, 0, 0.036], [[0, '#e6e2da', 0.9], [1, '#9c948a', 0.68]]); });
    // The sun, and in it an open boll of cotton, at the other end a dove.
    mass(g, disc(0, sun, 0.27), [-0.27, sun - 0.27, 0.27, sun + 0.27], ['#a89f93', '#857d73'], 0.7, 9);
    g.at(0, sun, 0, u => u.glow(...edge(0.285, 0.04)));
    if (which) dove(g, -0.02, sun - 0.07, 0.23, 0.12); else {
      for (const a of [0, 1, 2, 3, 4]) g.at(0, sun - 0.05, -Math.PI / 2 + (a - 2) * 0.62, u => u.run(leaf(0.19, 0.08), [0, 0, 0.19, 0], [[0, '#6f5a31', 0.76], [1, '#a9853f', 0.86]]));
      for (const [x, y, r] of [[0, 0.1, 0.088], [-0.095, 0.0, 0.088], [0.095, 0.0, 0.088], [0, 0.0, 0.075]]) g.glow(disc(x, sun + y, r), [x - r * 0.25, sun + y + r * 0.3, 0, r * 1.15], [[0, '#eeeae2', 1], [0.6, '#cfc8bd', 0.94], [1, '#877d72', 0.74]]);
    }
  });
}
function wholeRound(c: Pen, high: boolean) {
  const { scale, size, middle, under } = ROUND, part = (x: number, y: number, w: number, h: number, ox: number, oy: number, s: number, paint: (g: Glaze) => void) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(ox, oy); c.scale(s, -s); paint(new Glaze(c, high)); c.restore(); };
  c.fillStyle = high ? grey(0.3) : STONE;
  c.fillRect(0, 0, ...size);
  part(0, 0, size[0], under, 2, 2 + (SUN.high - SUN.y) * scale, scale, g => {
    const [, r2, r3] = SUN.radii, all = [-0.1, -1.25, 4.4, 1.25];
    mass(g, box(-0.1, -1.3, 4.6, 2.6), all, ['#958b82', '#7f766e'], 0.26, 31);
    RAYS[3].forEach(r => ray(g, r));
    mass(g, disc(0, 0, r3), all, ['#9a9087', '#847b73'], 0.28, 33);
    rubbed(g, r3);
    RAYS[2].forEach(r => ray(g, r));
    g.glow(...edge(r3, SUN.rim, true));
    mass(g, disc(0, 0, r2), all, ['#9d938a', '#877e76'], 0.28, 35);
    rubbed(g, r2);
    RAYS[1].forEach(r => ray(g, r));
    g.glow(...edge(r2, SUN.rim, true));
  });
  for (const which of [0, 1]) part(which * middle, under, middle, size[1] - under, which * middle + middle * 0.498 + 1.5, under + middle * 0.498 + 1.5, (middle * 0.498) / SUN.radii[0], g => heart(g, which));
}
export function round() {
  const { canvas, c } = paper(...ROUND.size);
  wholeRound(c, false);
  return canvas;
}
export const roundRelief = () => relief(c => wholeRound(c, true), ROUND.size, { depth: 0.085, span: ROUND.size[0] / ROUND.scale, soft: 1 });
