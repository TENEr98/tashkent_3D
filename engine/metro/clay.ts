// Figures for the walls of stations, modelled in code as a low relief: a board of heights to which balls, limbs, heads and hands are added
// like clay, each flowing into what is there already. The same board can be painted over with strokes, as a picture, or cast in bronze.
// Places are from -1 to 1, y up; heights in the same measure.

import type { Pen } from './relief.ts';

export type Tone = [r: number, g: number, b: number];
export interface Lump { tone?: Tone; /** How softly it flows into what it lies on: 0 cut off sharply. */ blend?: number; /** How thickly the paint lies there, 0 to 1. */ thick?: number }
export const CHALK: Tone = [232, 236, 232], BLUE: Tone = [112, 158, 192], OCHRE: Tone = [204, 168, 116], DEEP: Tone = [78, 94, 116], SKIN: Tone = [232, 216, 198];

const wave = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth spots, 0 to 1. */
export const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)], [a, b] = [x - i, y - j], [u, v] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)];
  return (wave(i, j) * (1 - u) + wave(i + 1, j) * u) * (1 - v) + (wave(i, j + 1) * (1 - u) + wave(i + 1, j + 1) * u) * v;
};
const bump = (x: number, y: number, sx: number, sy: number) => Math.exp(-(x * x) / (2 * sx * sx) - (y * y) / (2 * sy * sy));
export const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Away from a line through points, and how far along it, 0 to 1. Asked millions of times for a picture: always the same pair, take it apart at once. */
const pair: [number, number] = [0, 0];
function beside(points: [number, number][], x: number, y: number) {
  let best = Infinity, at = 0;
  const last = points.length - 1;
  for (let i = 1; i <= last; i++) {
    const a = points[i - 1], b = points[i], ax = a[0], ay = a[1], ex = b[0] - ax, ey = b[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), away = Math.hypot(x - ax - ex * t, y - ay - ey * t);
    if (away < best) { best = away; at = (i - 1 + t) / last; }
  }
  pair[0] = best;
  pair[1] = at;
  return pair;
}

/** A soft line through places, or a closed one; `n` pieces between two of them. */
export function curve(p: [number, number][], closed = false, n = 6): [number, number][] {
  const at = (i: number) => p[closed ? (i + p.length) % p.length : Math.max(0, Math.min(p.length - 1, i))];
  return Array.from({ length: (p.length - (closed ? 0 : 1)) * n + (closed ? 0 : 1) }, (_, k) => { const i = Math.floor(k / n), t = (k % n) / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)) as [number, number]; });
}

export interface Head { /** Turned to a side, radians; leaning, radians. */ way?: number; lean?: number; /** Width against height, 1 is usual. */ wide?: number; smile?: number; stern?: number; /** 0 young, 1 old. */ age?: number; eyes?: 'open' | 'shut' }

export class Clay {
  readonly size: number;
  readonly h: Float32Array;
  private tones: Float32Array;
  constructor(size: number) {
    this.size = size;
    this.h = new Float32Array(size * size).fill(-1);
    this.tones = new Float32Array(size * size * 4);
  }
  /** Its colours, four numbers a point, the last how thick the paint lies: for those who glaze it in a way of their own. */
  colours() { return this.tones; }
  /** Adds whatever \`height\` says for a place, NaN where there is nothing, within a box. */
  add([x0, y0, x1, y1]: [number, number, number, number], height: (x: number, y: number) => number, { tone = CHALK, blend = 0.04, thick = 1 }: Lump = {}) {
    const { size, h, tones } = this, [i0, i1] = [Math.max(0, Math.floor(((x0 + 1) / 2) * size)), Math.min(size - 1, Math.ceil(((x1 + 1) / 2) * size))], [j0, j1] = [Math.max(0, Math.floor(((1 - y1) / 2) * size)), Math.min(size - 1, Math.ceil(((1 - y0) / 2) * size))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const v = height((i / size) * 2 - 1, 1 - (j / size) * 2);
      if (Number.isNaN(v)) continue;
      const k = j * size + i, was = h[k], near = blend ? Math.max(0, blend - Math.abs(was - v)) / blend : 0;
      h[k] = Math.max(was, v) + (near * near * blend) / 4;
      const part = blend ? Math.max(0, Math.min(1, 0.5 + (v - was) / (2 * blend))) : v > was ? 1 : 0;
      for (let n = 0; n < 4; n++) tones[k * 4 + n] += ((n < 3 ? tone[n] : thick) - tones[k * 4 + n]) * part;
    }
    return this;
  }
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = Math.min(rx, ry), turn = 0, lump?: Lump) {
    const [c, s, r] = [Math.cos(turn), Math.sin(turn), Math.max(rx, ry) * 1.1];
    return this.add([x - r, y - r, x + r, y + r], (px, py) => { const [dx, dy] = [px - x, py - y], q = ((dx * c + dy * s) / rx) ** 2 + ((-dx * s + dy * c) / ry) ** 2; return q > 1.15 ? NaN : q < 1 ? z + Math.sqrt(1 - q) * rz : z - (q - 1) * rz * 2; }, lump);
  }
  /** A limb through points \`[x, y, z, radius]\`. \`folds\`: how many around it from end to end. */
  limb(points: [number, number, number, number][], { folds = 0, deep = 0.12, ...lump }: Lump & { folds?: number; deep?: number } = {}) {
    const line = points.map(([x, y]) => [x, y] as [number, number]), most = Math.max(...points.map(p => p[3])) * 1.2, xs = line.map(p => p[0]), ys = line.map(p => p[1]), n = points.length - 1;
    return this.add([Math.min(...xs) - most, Math.min(...ys) - most, Math.max(...xs) + most, Math.max(...ys) + most], (x, y) => {
      const [away, at] = beside(line, x, y), i = Math.min(n - 1, Math.floor(at * n)), t = at * n - i, mix = (k: number) => points[i][k] + (points[i + 1][k] - points[i][k]) * t;
      const r = mix(3) * (folds ? 1 + deep * (Math.abs(Math.sin(at * folds * Math.PI + noise(x * 9, y * 9) * 0.9)) - 0.6) : 1), q = (away / r) ** 2;
      return q > 1.15 ? NaN : mix(2) + (q < 1 ? Math.sqrt(1 - q) : -(q - 1) * 2) * r;
    }, lump);
  }
  /** Cloth, hair, a wing: what lies within a soft closed line, rising from `z` at the line by `high` within `edge` of it. */
  swell(line: [number, number][], z: number, high: number, { edge = high * 1.8, ...lump }: Lump & { edge?: number } = {}) {
    const p = curve(line, true, 5), n = p.length, xs = Float64Array.from(p, q => q[0]), ys = Float64Array.from(p, q => q[1]), far = edge * edge;
    return this.add([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => {
      let inside = false, near = far;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = xs[j], ay = ys[j], by = ys[i], ex = xs[i] - ax, ey = by - ay, dx = x - ax, dy = y - ay, t = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey || 1))), ox = dx - ex * t, oy = dy - ey * t, d = ox * ox + oy * oy;
        if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
        if (d < near) near = d;
      }
      return inside ? z + high * Math.sqrt(1 - (1 - Math.sqrt(near) / edge) ** 2) : NaN;
    }, { blend: 0, ...lump });
  }
  /** Presses a line into the clay, or with a depth below zero raises one. */
  cut(points: [number, number][], wide: number, deep: number, tone?: Tone) {
    const { size, h, tones } = this, xs = points.map(p => p[0]), ys = points.map(p => p[1]), m = wide * 3;
    for (let j = Math.max(0, Math.floor(((1 - Math.max(...ys) - m) / 2) * size)); j < Math.min(size, ((1 - Math.min(...ys) + m) / 2) * size); j++) for (let i = Math.max(0, Math.floor(((Math.min(...xs) - m + 1) / 2) * size)); i < Math.min(size, ((Math.max(...xs) + m + 1) / 2) * size); i++) {
      const [away, at] = beside(points, (i / size) * 2 - 1, 1 - (j / size) * 2), v = Math.exp(-((away / wide) ** 2)) * Math.sin(Math.PI * (0.12 + at * 0.76)), k = j * size + i;
      if (h[k] <= -0.99) continue;
      h[k] -= deep * v;
      if (tone) for (let n = 0; n < 3; n++) tones[k * 4 + n] += (tone[n] - tones[k * 4 + n]) * v;
    }
    return this;
  }
  /** A head \`s\` high from its middle to the top; its middle is between the eyes and the nose. */
  head(x: number, y: number, z: number, s: number, { way = 0, lean = 0, wide = 1, smile = 0.2, stern = 0, age = 0.3, eyes = 'open', ...lump }: Head & Lump = {}) {
    const [c, q] = [Math.cos(lean), Math.sin(lean)], r = s * 1.3;
    this.add([x - r, y - r, x + r, y + r], (px, py) => {
      const [a, b] = [((px - x) * c + (py - y) * q) / s, (-(px - x) * q + (py - y) * c) / s];
      // Skull and jaw in one outline: broad over the ears, narrow at the chin.
      const jaw = ease(0.1, -0.95, b), half = (0.74 - 0.3 * jaw ** 1.6 - 0.05 * bump(0, b - 0.25, 1, 0.16)) * wide, v = (b - 0.05) / (b > 0.05 ? 0.93 : 1.0), u = a / half, e = u * u * (1 - 0.1 * v * v) + v * v;
      if (e > 1.12) return NaN;
      if (e > 1) return z - (e - 1) * s * 1.5;
      const dome = Math.sqrt(1 - e);
      // Places on the head turn with it: what is at its side comes round to us.
      const round = Math.asin(Math.max(-1, Math.min(1, u / Math.sqrt(Math.max(0.05, 1 - v * v * 0.9))))) - way;
      if (Math.abs(round) > 1.75) return z + dome * s * 0.8;
      const f = Math.sin(round) * 0.74, front = Math.cos(round), side = Math.abs(f), m = Math.max(0, front);
      let h = dome * 0.8;
      // Brows, the hollows of the eyes, the balls in them with their lids.
      h += m * (0.07 * bump(side - 0.27, b - 0.3 + side * 0.06 - stern * 0.04 * (0.3 - side), 0.15, 0.05) + 0.03 * bump(f, b - 0.3, 0.07, 0.07) * (1 + stern * 1.5));
      h -= m * 0.13 * bump(side - 0.27, b - 0.12, 0.135, 0.085);
      h += m * (0.085 * bump(side - 0.275, b - 0.1, 0.085, 0.06) + (eyes === 'shut' ? 0.03 : 0.045) * bump(side - 0.275, b - 0.165 + (side - 0.275) ** 2 * 1.6, 0.11, 0.018) + 0.025 * bump(side - 0.275, b - 0.035 - (side - 0.275) ** 2 * 1.2, 0.1, 0.02));
      h -= m * (0.02 + 0.03 * age) * bump(side - 0.27, b + 0.045, 0.11, 0.022);
      // The nose: a ridge that grows to its tip, two wings, and the shade under it.
      const along = ease(0.24, -0.16, b), ridge = ease(-0.25, -0.17, b) * ease(0.36, 0.2, b);
      h += m * ridge * (0.05 + 0.2 * along) * Math.exp(-((f / (0.055 + 0.05 * along)) ** 2)) + m * (0.07 * bump(f, b + 0.155, 0.065, 0.055) + 0.06 * bump(side - 0.1, b + 0.175, 0.038, 0.04));
      h -= m * 0.05 * bump(f, b + 0.27, 0.12, 0.03);
      // Cheekbones, the folds beside the mouth, lips, the chin.
      h += m * (0.065 * bump(side - 0.42, b + 0.02, 0.13, 0.1) + 0.05 * smile * bump(side - 0.34, b + 0.16, 0.1, 0.09) + 0.05 * bump(f, b + 0.42, 0.24, 0.13));
      h -= m * (0.022 + 0.045 * age + 0.03 * smile) * Math.exp(-(((side - 0.16 - (-0.18 - b) * 0.42) / 0.022) ** 2)) * ease(-0.5, -0.42, b) * ease(-0.14, -0.22, b);
      const lips = b + 0.43 - smile * 0.5 * (side ** 2 * 1.6 - 0.02) + side * side * 0.2;
      h += m * (0.045 * bump(f, lips - 0.036, 0.13, 0.022) - 0.015 * bump(f, lips - 0.05, 0.02, 0.02) + 0.06 * bump(f, lips + 0.045, 0.105, 0.028) - 0.055 * bump(f, lips, 0.15 + smile * 0.03, 0.011));
      h -= m * 0.035 * bump(f, b + 0.56, 0.13, 0.03);
      h += m * 0.075 * bump(f, b + 0.69, 0.12, 0.085);
      // An ear, where the head is seen from its side, and furrows of the forehead.
      h += 0.1 * bump(Math.abs(round) - 1.35, b + 0.02, 0.1, 0.13) - 0.06 * bump(Math.abs(round) - 1.33, b + 0.02, 0.045, 0.07);
      h -= m * age * 0.014 * (bump(0, b - 0.47 - f * f * 0.12, 1, 0.012) + bump(0, b - 0.56 - f * f * 0.14, 1, 0.012)) * ease(0.5, 0.25, side);
      return z + h * s;
    }, { tone: SKIN, blend: s * 0.05, ...lump });
    if (eyes === 'shut') return this;
    // Pupils are bored, as sculptors do, and dark.
    for (const e of [-1, 1]) {
      const turn = Math.asin((e * 0.275) / 0.74) + way;
      if (Math.abs(turn) > 1.1) continue;
      const [a, b] = [Math.sin(turn) * 0.74 * wide * 0.96, 0.105], [cx, cy] = [x + (a * c - b * q) * s, y + (a * q + b * c) * s], eye = s * 0.044;
      this.add([cx - eye * 3, cy - eye * 3, cx + eye * 3, cy + eye * 3], () => NaN);
      this.tint(cx, cy, s * 0.088, s * 0.046, [236, 236, 230], 0.55).tint(cx + Math.sin(way) * eye * 0.4, cy, eye, eye * 1.05, [30, 26, 28], 1).tint(cx - eye * 0.4, cy + eye * 0.45, eye * 0.33, eye * 0.33, [250, 250, 250], 1);
    }
    return this;
  }
  /** Paints a place without changing its shape. */
  tint(x: number, y: number, rx: number, ry: number, tone: Tone, part = 1) {
    const { size, tones } = this;
    for (let j = Math.max(0, Math.floor(((1 - y - ry) / 2) * size)); j <= Math.min(size - 1, ((1 - y + ry) / 2) * size); j++) for (let i = Math.max(0, Math.floor(((x - rx + 1) / 2) * size)); i <= Math.min(size - 1, ((x + rx + 1) / 2) * size); i++) {
      const q = (((i / size) * 2 - 1 - x) / rx) ** 2 + ((1 - (j / size) * 2 - y) / ry) ** 2, t = ease(1.15, 0.75, q) * part, k = (j * size + i) * 4;
      for (let n = 0; n < 3; n++) tones[k + n] += (tone[n] - tones[k + n]) * t;
      tones[k + 3] += (1.25 - tones[k + 3]) * t * (tone[0] < 60 ? 0 : 1);
    }
    return this;
  }
  /** Strands from a root to an end over what is there: hair, a beard, fur. \`from\` and \`to\` give places for 0 to 1. */
  strands(many: number, from: (t: number, r: number) => [number, number], via: (t: number, r: number) => [number, number], to: (t: number, r: number) => [number, number], z: number, thick: number, lump: Lump = {}) {
    for (let i = 0; i < many; i++) {
      const [t, r] = [(i + 0.5) / many, wave(i * 1.7, many)], [a, b, c] = [from(t, r), via(t, r), to(t, r)], path = Array.from({ length: 6 }, (_, k): [number, number, number, number] => { const s = k / 5, p = (1 - s) ** 2, q = 2 * s * (1 - s), w = s * s; return [a[0] * p + b[0] * q + c[0] * w, a[1] * p + b[1] * q + c[1] * w, z + (wave(i, 3) - 0.5) * thick * 1.6 - s * thick * 0.5, thick * (0.45 + 0.75 * Math.sin(Math.PI * (0.18 + s * 0.74)))]; });
      this.limb(path, { blend: thick * 0.5, ...lump });
    }
    return this;
  }
  /** A hand from its wrist: \`turn\` where the fingers point, \`thumb\` 1 or -1 on which side, \`bent\` 0 to 1. */
  hand(x: number, y: number, z: number, s: number, turn: number, thumb = 1, bent = 0.15, lump: Lump = {}) {
    const [c, q] = [Math.cos(turn), Math.sin(turn)], at = (a: number, b: number, h: number, r: number): [number, number, number, number] => [x + (a * thumb * q + b * c) * s, y + (-a * thumb * c + b * q) * s, z + h * s, r * s], own = { tone: SKIN, blend: s * 0.1, ...lump };
    this.limb([at(-0.02, 0, 0, 0.27), at(0, 0.34, 0.03, 0.36), at(0, 0.62, 0.05, 0.35)], own);
    for (const [a, long, out] of [[-0.3, 0.52, -0.16], [-0.1, 0.66, -0.05], [0.1, 0.72, 0.05], [0.29, 0.62, 0.15]]) {
      const k = 1 - bent * 0.5, up = bent * 0.34;
      this.limb([at(a * 0.92, 0.6, 0.1, 0.12), at(a + out * 0.4, 0.8 + long * 0.3 * k, 0.17 + up * 0.6, 0.108), at(a + out * 0.8, 0.8 + long * 0.66 * k, 0.15 + up, 0.095), at(a + out * 1.05, 0.8 + long * k, 0.06 + up * 0.8, 0.075)], { ...own, blend: s * 0.05 });
      this.cut([at(a + out * 0.4 - 0.08, 0.8 + long * 0.33 * k, 0, 0), at(a + out * 0.4 + 0.08, 0.8 + long * 0.33 * k, 0, 0)].map(([p, r]) => [p, r]), s * 0.02, s * 0.03);
    }
    return this.limb([at(0.2, 0.12, 0.08, 0.17), at(0.5, 0.36, 0.18, 0.13), at(0.66, 0.62, 0.2, 0.105), at(0.72, 0.84, 0.16, 0.08)], { ...own, blend: s * 0.08 });
  }

  /** Lit from a side and covered with strokes that follow its shape, over whatever is on the canvas already. */
  paint(c: Pen, { light = [-0.5, 0.62, 0.6], shade = [34, 23, 20] as Tone, rim = 0.5 }: { light?: [number, number, number]; shade?: Tone; rim?: number } = {}) {
    const { size, h, tones } = this, picture = c.getImageData(0, 0, size, size), d = picture.data, l = Math.hypot(...light), [lx, ly, lz] = light.map(v => v / l), at = (i: number, j: number, other: number) => { const v = h[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))]; return v <= -0.99 ? other : v; };
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = j * size + i, v = h[k];
      if (v <= -0.99) continue;
      const sx = ((at(i + 1, j, v) - at(i - 1, j, v)) * size) / 4, sy = ((at(i, j - 1, v) - at(i, j + 1, v)) * size) / 4, n = Math.hypot(sx, sy, 1), [nx, ny, nz] = [-sx / n, -sy / n, 1 / n];
      // Hollows are darker: higher ground round about takes the light away.
      let over = 0;
      for (const [a, b] of [[7, 0], [-7, 0], [0, 7], [0, -7], [5, 5], [-5, 5], [5, -5], [-5, -5]]) over += Math.max(0, Math.min(0.06, at(i + Math.round((a * size) / 512), j + Math.round((b * size) / 512), v) - v));
      const [x, y] = [(i / size) * 2 - 1, 1 - (j / size) * 2], turn = Math.atan2(sy, sx), line = v * 52 + noise(x * 5, y * 5) * 4, strokes = 0.66 * noise(line, turn * 1.4 + x * 2) + 0.34 * noise(x * 90 + y * 30, y * 90 - x * 30);
      const lit = Math.max(0, nx * lx + ny * ly + nz * lz) ** 1.35, edge = Math.min(1, (1 - nz) ** 2 * 1.5) * rim, q = k * 4, paint = Math.min(1.25, (lit * (0.74 + 0.72 * strokes) + 0.07 + edge * (0.3 + 0.7 * strokes) * 0.75) * tones[q + 3] * (1 - Math.min(0.75, over * 3.2)));
      for (let m = 0; m < 3; m++) d[q + m] = shade[m] + (tones[q + m] - shade[m]) * paint;
    }
    c.putImageData(picture, 0, 0);
    return this;
  }
}
