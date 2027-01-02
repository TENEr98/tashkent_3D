import { curve } from '../../../engine/metro/clay.ts';
import { paper, type Pen, relief, ribbon, scroll, type Slopes } from '../../../engine/metro/relief.ts';

// Hamid Olimjon: the ceramics of its eight arches and of the panels at its ends. Places, sizes, materials and colours are those of M. Usmanov and
// I. Shermukhamedov, the drawing is our own. An arch is laid flat: `s` metres along the vault from its top, `d` metres along the hall from the middle
// of the arch. It is the same on both sides of both lines, so only a quarter is written down here. Measured from six photographs, see the station.

/** A place on a flat drawing: metres along its axis, and aside from it. */
export type Spot = [along: number, aside: number];

// ---------- the outline of an arch ----------

/** The middle of the rosette; where the two ribbons that edge the arch cross before it and behind it; the foot of the arch. */
export const [ROSE, CROSS, AGAIN, FOOT] = [3.07, 2.33, 3.81, 12];
const mirrored = (line: Spot[]) => [...line].reverse().map(([s, d]): Spot => [2 * ROSE - s, d]);
const PETALS: Spot[][] = [
  [[CROSS, 0.17], [2.42, 0.27], [2.52, 0.355], [2.6, 0.4], [2.66, 0.41]],
  [[2.66, 0.41], [2.7, 0.51], [2.78, 0.625], [2.87, 0.72], [2.97, 0.81], [ROSE, 0.89]],
];
/** The outer edge of the relief, as curves that meet in corners: the shield with its medallion, a rosette, the long field down to the plinth. */
export const LIP: Spot[][] = [
  [[0, 1.94], [0.1, 1.82], [0.2, 1.745], [0.3, 1.68], [0.4, 1.605], [0.5, 1.525], [0.58, 1.43], [0.655, 1.31]],
  [[0.655, 1.31], [0.72, 1.305], [0.8, 1.28], [0.88, 1.225], [0.95, 1.145], [0.995, 1.05]],
  [[0.995, 1.05], [0.955, 1], [0.927, 0.93], [0.927, 0.865], [0.955, 0.8], [1.01, 0.75], [1.08, 0.73], [1.15, 0.745], [1.22, 0.79], [1.295, 0.87]],
  [[1.295, 0.87], [1.37, 0.82], [1.45, 0.755], [1.52, 0.69], [1.58, 0.61], [1.615, 0.53]],
  [[1.615, 0.53], [1.7, 0.56], [1.78, 0.555], [1.88, 0.525], [1.98, 0.47], [2.08, 0.4], [2.18, 0.315], [CROSS, 0.17]],
  ...PETALS, ...[...PETALS].reverse().map(mirrored),
  [[AGAIN, 0.17], [3.9, 0.27], [4, 0.395], [4.1, 0.52], [4.2, 0.635], [4.3, 0.73], [4.4, 0.795], [4.48, 0.82]],
  [[4.48, 0.82], [4.52, 0.91], [4.6, 1.01], [4.7, 1.1], [4.8, 1.165], [4.9, 1.2], [4.98, 1.21]],
  [[4.98, 1.21], [5.03, 1.31], [5.1, 1.4], [5.2, 1.47], [5.32, 1.515], [5.5, 1.535], [6.2, 1.54], [7, 1.54], [7.6, 1.53], [8.2, 1.51], [8.8, 1.485], [9.4, 1.46], [10, 1.44], [11, 1.43], [FOOT, 1.425]],
  [[FOOT, 1.425], [FOOT, 0]],
];
/** How close to one another points of a smooth line need to be: closer where it bends. */
function sampled(line: Spot[], fine: number) {
  if (line.length < 3) return line;
  const p = curve(line, false, 6) as Spot[], out = [p[0]];
  let turned = 0, gone = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    turned += Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    gone += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (turned > fine || gone > 0.55) { out.push(b); turned = gone = 0; }
  }
  return [...out, p.at(-1)!];
}
/** Curves one after another as one line without doubled corners. */
export const joined = (curves: Spot[][], fine = 0.2) => curves.flatMap((line, i) => sampled(line, fine).slice(i ? 1 : 0));
/** How far a place lies from a line. */
const away = ([x, y]: Spot, line: Spot[]) => Math.min(...line.slice(1).map((b, i) => { const a = line[i], [dx, dy] = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }));
/** The same line so much to its right, its corners kept sharp. A line that begins or ends on an axis of the drawing goes on beyond it as in a mirror. */
export function inset(line: Spot[], by: number): Spot[] {
  const way = (a: Spot, b: Spot): Spot => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const past = (end: Spot, next: Spot): Spot | null => (end[0] === 0 ? [-next[0], next[1]] : end[1] === 0 ? [next[0], -next[1]] : null);
  const moved = line.map((here, i): Spot => {
    const [a, b] = [line[i - 1] ?? past(here, line[i + 1]), line[i + 1] ?? past(here, line[i - 1])], v = b ? way(here, b) : way(a!, here), u = a ? way(a, here) : v, n: Spot = [-(u[1] + v[1]), u[0] + v[0]], l = Math.hypot(...n) || 1;
    const long = by / Math.max(0.45, (-u[1] * n[0] + u[0] * n[1]) / l);
    return [here[0] - (n[0] / l) * long, here[1] - (n[1] / l) * long];
  });
  // Beside a sharp corner it would run past that and back again: such places fall together in the corner.
  const good = moved.map(q => away(q, line) > Math.abs(by) * 0.97);
  return moved.map((q, i) => { if (good[i]) return q; for (let k = 1; k < line.length; k++) for (const j of [i - k, i + k]) if (good[j]) return moved[j]; return q; });
}
/** Half the width of the ribbon of green glaze between two beads, from the edge to its middle. */
export const RIBBON = 0.077;
/** The middle line of the ribbon that runs over the crossings: aside to one side round the shield, to the other round the rosette, and back again. */
export function strand(): Spot[] {
  const parts = [LIP.slice(0, 5), LIP.slice(5, 9), LIP.slice(9)].map((curves, i) => inset(joined(curves, 0.3), RIBBON).filter(([s, d]) => d > 0.1 || s > 11).map(([s, d]): Spot => [s, i === 1 ? -d : d]));
  // At the crossings it goes straight on.
  return [...parts[0], [CROSS, 0], ...parts[1], [AGAIN, 0], ...parts[2].slice(0, -1), [FOOT - RIBBON, 0]];
}

/** The frame of the niche with the bouquet, half of it: a pointed arch with sides that come closer, or a head of five lobes with straight ones. Its ridge; where it meets the frame of the foot. */
export const HEADS: Record<'pointed' | 'lobed', Spot[][]> = {
  pointed: [
    [[5.26, 0], [5.5, 0.4], [5.72, 0.75]], [[5.72, 0.75], [5.82, 0.9], [5.94, 0.985], [6.1, 1.015], [6.5, 1], [7, 0.965], [7.6, 0.91], [8.2, 0.85], [8.6, 0.81], [8.94, 0.785]],
    [[8.94, 0.785], [9.24, 1], [9.56, 1.225]],
  ],
  lobed: [
    [[5.2, 0], [5.215, 0.1], [5.26, 0.2], [5.34, 0.28], [5.42, 0.32]], [[5.42, 0.32], [5.44, 0.46], [5.5, 0.6], [5.6, 0.71], [5.74, 0.765], [5.96, 0.78]],
    [[5.96, 0.78], [6.1, 0.81], [6.22, 0.88], [6.31, 0.97], [6.36, 1.055]], [[6.36, 1.055], [6.8, 1.06], [7.4, 1.065], [8, 1.07], [8.6, 1.07], [9.14, 1.07]], [[9.14, 1.07], [9.24, 1.085], [9.33, 1.14], [9.4, 1.225]],
  ],
};
/** Ridge of the plain frame round the foot, and its lower end. */
export const SILL = { aside: 1.225, foot: 11.79 };
/** The medallion of the shield from its rim to its heart: how far from the middle, how far out. */
export const MEDAL: [r: number, out: number][] = [[0.78, -0.012], [0.755, 0.012], [0.725, -0.004], [0.63, -0.04], [0.535, -0.028], [0.505, 0.006], [0.475, 0.008]];

// ---------- pieces of glaze ----------

/** Colours of glaze as they look in white light. */
export const TONES = { mint: '#8fd0bb', sea: '#4db39b', teal: '#2b9480', pine: '#1b6f5b', night: '#0e4f45', leaf: '#3c9a63', grass: '#2f9447', blue: '#1c1aa6', sky: '#2f49cf', lilac: '#7f8fe0', slate: '#456f8c', clay: '#ad9c75' };
/** One piece: its outline, its glaze, half its width, and the line along its middle from the root to the tip; a round one has its middle and its radius. `flat`: a small one that is only drawn. */
export interface Piece { kind: 'leaf' | 'petal' | 'band' | 'disc' | 'curl' | 'star'; tone: keyof typeof TONES; w: number; line: Spot[]; flat?: true }
const p = (kind: Piece['kind'], tone: Piece['tone'], w: number, ...line: Spot[]): Piece => ({ kind, tone, w: kind === 'curl' || kind === 'star' ? w : w * 1.2, line });
const f = (kind: Piece['kind'], tone: Piece['tone'], w: number, ...line: Spot[]): Piece => ({ kind, tone, w, line, flat: true });
const WIDTH: Record<'leaf' | 'petal' | 'band', (t: number) => number> = {
  leaf: t => Math.sin(Math.PI * Math.min(1, t ** 0.66)) ** 0.9, petal: t => Math.sin(Math.PI * Math.min(1, t ** 1.4)) ** 0.72,
  band: t => Math.min(1, (t / 0.16) ** 0.6) * Math.min(1, ((1 - t) / 0.38) ** 0.75),
};
/** The middle line of a long piece in so many steps: places, which way is aside, half the width there. */
export function spine({ kind, w, line }: Piece, n: number) {
  const c = line.length > 2 ? curve(line, false, 8) : line, at = (t: number): Spot => { const q = Math.max(0, Math.min(1, t)) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(q)), k = q - i; return [c[i][0] + (c[i + 1][0] - c[i][0]) * k, c[i][1] + (c[i + 1][1] - c[i][1]) * k]; };
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, [a, b] = [at(t - 0.03), at(t + 0.03)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { at: at(t), side: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as Spot, r: w * Math.max(i === n ? 0 : 0.04, WIDTH[kind as 'leaf'](t)) }; });
}

/** What stands in the niches. */
export const BOUQUETS: Record<'pomegranates' | 'rain' | 'tree', { pieces: Piece[]; /** How wide the clay under them is at every height. */ bed: Spot[] }> = {
  // Fruits and tulips below, a blue bell on either side of the waist, a fern, and a tulip between wings on top.
  pomegranates: {
    bed: [],
    pieces: [
      f('leaf', 'sea', 0.075, [5.7, 0], [5.54, 0]), f('curl', 'night', 0.05, [5.75, 0.055]), f('disc', 'sea', 0.046, [5.775, 0.165]), f('disc', 'sea', 0.046, [5.865, 0.11]), f('disc', 'sea', 0.046, [5.905, 0]),
      p('petal', 'blue', 0.056, [6.25, 0.13], [6.09, 0.15], [5.94, 0.2]), p('petal', 'blue', 0.05, [6.24, 0.035], [6.1, 0.07], [5.94, 0.075]), f('leaf', 'teal', 0.034, [6.25, 0], [6.1, 0]),
      p('leaf', 'pine', 0.058, [6.27, 0.42], [6.16, 0.62], [6.06, 0.83]), p('leaf', 'mint', 0.055, [6.28, 0.45], [6.27, 0.68], [6.14, 0.84]), p('leaf', 'sea', 0.05, [6.28, 0.44], [6.34, 0.58], [6.41, 0.66]), p('leaf', 'teal', 0.055, [6.26, 0.41], [6.15, 0.52], [6.03, 0.5]),
      p('petal', 'sea', 0.06, [6.28, 0.21], [6.18, 0.33], [6.06, 0.36]), f('leaf', 'pine', 0.03, [6.29, 0.42], [6.3, 0.3]), f('band', 'blue', 0.022, [6.4, 0.13], [6.31, 0.11], [6.28, 0.04]),
      p('band', 'sea', 0.05, [6.62, 0.31], [6.5, 0.34], [6.44, 0.42], [6.48, 0.5]), f('curl', 'mint', 0.05, [6.51, 0.45]), f('star', 'teal', 0.05, [6.375, 0.22]), f('star', 'teal', 0.045, [6.6, 0.23]),
      p('petal', 'leaf', 0.095, [6.87, 0.06], [6.64, 0.1], [6.43, 0.14]), p('leaf', 'leaf', 0.095, [7, 0.06], [6.84, 0.15], [6.75, 0.32], [6.83, 0.46]), f('leaf', 'sea', 0.03, [6.98, 0.1], [6.93, 0.21]),
      p('leaf', 'night', 0.046, [7.12, 0.41], [6.99, 0.44], [6.88, 0.53]), p('leaf', 'pine', 0.05, [7.14, 0.47], [7.04, 0.56], [7.04, 0.63]), p('petal', 'sea', 0.046, [7.16, 0.33], [7.08, 0.28], [7.01, 0.31]),
      p('leaf', 'teal', 0.07, [7.42, 0.35], [7.31, 0.5], [7.28, 0.68]), p('leaf', 'sea', 0.045, [7.42, 0.35], [7.4, 0.5], [7.48, 0.5]), p('leaf', 'night', 0.036, [7.56, 0.4], [7.52, 0.52], [7.54, 0.65]),
      p('petal', 'teal', 0.06, [7.35, 0.06], [7.18, 0.11], [7.04, 0.1]), f('leaf', 'pine', 0.03, [7.32, 0.1], [7.22, 0.21]), f('star', 'sea', 0.065, [7.58, 0.12]), f('leaf', 'mint', 0.04, [7.74, 0.03], [7.62, 0.02]),
      p('band', 'blue', 0.07, [7.89, 0.2], [7.81, 0.38], [7.76, 0.5], [7.67, 0.54]), p('leaf', 'blue', 0.032, [7.87, 0.38], [7.93, 0.55], [8.02, 0.68]), p('band', 'blue', 0.034, [7.9, 0.37], [7.97, 0.22], [8.1, 0.08]),
      p('band', 'sea', 0.042, [8.02, 0.22], [7.94, 0.36], [7.98, 0.5], [8.07, 0.52]), f('curl', 'sea', 0.052, [8.055, 0.47]), f('disc', 'teal', 0.045, [8.05, 0.36]), p('petal', 'pine', 0.045, [8.31, 0.07], [8.2, 0.2], [8.16, 0.33]),
      ...[[8.21, 0.36, 8.23, 0.55, 8.14, 0.72], [8.34, 0.3, 8.4, 0.5, 8.35, 0.67], [8.5, 0.3, 8.54, 0.48, 8.5, 0.64], [8.66, 0.28, 8.71, 0.42, 8.67, 0.56], [8.81, 0.22, 8.86, 0.36, 8.82, 0.49]].map(([a, b, c, d, e, g], i) => p('band', i % 2 ? 'teal' : 'pine', 0.044 - i * 0.003, [a, b], [c, d], [e, g])),
      f('leaf', 'blue', 0.026, [8.43, 0.04], [8.34, 0.16]), f('leaf', 'blue', 0.026, [8.53, 0.04], [8.44, 0.16]), f('leaf', 'blue', 0.026, [8.63, 0.04], [8.54, 0.15]), f('curl', 'sea', 0.06, [8.83, 0.085]), f('curl', 'sea', 0.045, [8.93, 0.05]),
      p('band', 'blue', 0.056, [9.06, 0.32], [8.97, 0.48], [8.99, 0.62], [9.09, 0.67], [9.2, 0.62]), p('leaf', 'blue', 0.042, [9.1, 0.47], [9.3, 0.5], [9.55, 0.51]), p('leaf', 'blue', 0.085, [9.28, 0.78], [9.48, 0.83], [9.64, 0.98]), p('leaf', 'blue', 0.055, [9.38, 0.62], [9.54, 0.7], [9.66, 0.8]), p('petal', 'blue', 0.036, [9.66, 0.78], [9.73, 0.85], [9.74, 0.93]), f('star', 'blue', 0.065, [9.69, 0.61]), f('leaf', 'blue', 0.03, [9.24, 0.68], [9.34, 0.76]),
      p('band', 'blue', 0.036, [9.35, 0.04], [9.22, 0.13], [9.13, 0.25], [9.19, 0.32]), f('curl', 'blue', 0.034, [9.2, 0.28]), f('leaf', 'mint', 0.03, [9.1, 0.12], [9.05, 0.27]), f('leaf', 'mint', 0.03, [9.4, 0.08], [9.29, 0.21]), f('star', 'mint', 0.07, [9.45, 0.36]), p('leaf', 'sea', 0.05, [9.6, 0.05], [9.48, 0.16], [9.35, 0.21]),
      p('petal', 'sea', 0.068, [9.88, 0.06], [9.75, 0.3], [9.57, 0.33]), p('petal', 'mint', 0.066, [9.92, 0.11], [9.88, 0.34], [9.73, 0.46]), p('petal', 'sea', 0.07, [9.96, 0.13], [10.07, 0.34], [10.02, 0.53]), p('petal', 'mint', 0.05, [9.89, 0.02], [10.01, 0.07], [10.14, 0.1]),
      p('band', 'mint', 0.046, [10.2, 0.77], [10.16, 0.88], [10.26, 0.97]), f('curl', 'mint', 0.045, [10.26, 0.93]), p('leaf', 'mint', 0.055, [10.3, 0.42], [10.27, 0.65], [10.36, 0.84]), p('leaf', 'sea', 0.042, [10.28, 0.44], [10.2, 0.58], [10.13, 0.7]), p('leaf', 'mint', 0.036, [10.27, 0.42], [10.4, 0.47], [10.53, 0.49]),
      f('leaf', 'sky', 0.034, [10.34, 0.05], [10.19, 0.11]), f('leaf', 'sky', 0.034, [10.34, 0.06], [10.24, 0.19]), f('leaf', 'sky', 0.034, [10.36, 0.06], [10.33, 0.23]), f('leaf', 'sky', 0.034, [10.38, 0.05], [10.42, 0.21]), f('disc', 'sea', 0.06, [10.36, 0]),
      ...[10.47, 10.59, 10.71].map(s => f('petal', 'sea', 0.045, [s + 0.1, 0.02], [s, 0.05], [s - 0.02, 0.12])), f('petal', 'mint', 0.03, [10.7, 0.16], [10.58, 0.28]), f('petal', 'mint', 0.027, [10.7, 0.18], [10.68, 0.3]),
      p('band', 'sea', 0.06, [10.9, 0.93], [10.72, 1], [10.54, 0.93], [10.44, 0.74], [10.49, 0.54], [10.66, 0.44], [10.86, 0.47]), p('band', 'teal', 0.05, [10.86, 0.84], [10.7, 0.88], [10.56, 0.76]), p('star', 'slate', 0.065, [10.61, 0.6]), p('star', 'slate', 0.065, [10.71, 0.66]), p('star', 'slate', 0.065, [10.81, 0.73]),
      p('leaf', 'mint', 0.066, [11.22, 0.83], [11.06, 0.94], [10.92, 1.07]), p('leaf', 'sea', 0.055, [11.2, 0.82], [11.05, 0.85], [10.91, 0.82]), p('leaf', 'teal', 0.045, [11.2, 0.84], [11.1, 0.74], [11, 0.72]), f('leaf', 'sea', 0.036, [11.27, 0.88], [11.18, 1.06]),
      p('band', 'mint', 0.072, [11.58, 0.45], [11.45, 0.68], [11.34, 1.01]), p('petal', 'sea', 0.062, [11.5, 0.46], [11.3, 0.6], [11.13, 0.73]), p('petal', 'sea', 0.055, [11.6, 0.48], [11.62, 0.68], [11.69, 0.87]), p('band', 'sea', 0.042, [11.56, 0.8], [11.46, 0.92], [11.55, 1.02]), f('curl', 'sea', 0.05, [11.56, 0.96]),
      p('band', 'blue', 0.042, [11.45, 0.46], [11.32, 0.56], [11.18, 0.57], [11.15, 0.48]), f('curl', 'teal', 0.06, [11.25, 0.4]), f('star', 'mint', 0.05, [11.42, 0.35]), f('disc', 'blue', 0.042, [11.52, 0.42]), f('disc', 'blue', 0.048, [11.66, 0.43]),
      p('petal', 'sea', 0.078, [11.41, 0.04], [11.12, 0.09], [10.86, 0.25]), p('petal', 'sea', 0.066, [11.41, 0.08], [11.26, 0.22], [11.09, 0.38]), f('star', 'pine', 0.065, [10.94, 0.37]), f('leaf', 'clay', 0.02, [11.38, 0], [10.95, 0]),
      p('petal', 'blue', 0.095, [11.76, 0.05], [11.62, 0.17], [11.57, 0.35]), p('leaf', 'blue', 0.05, [11.73, 0.07], [11.56, 0.13], [11.41, 0.11]), p('leaf', 'blue', 0.05, [11.7, 0.12], [11.73, 0.27], [11.79, 0.32]), f('disc', 'sea', 0.05, [11.56, 0]), f('star', 'slate', 0.05, [11.7, 1.02]),
    ],
  },
  // Long leaves fall like rain on both sides of blue waves; over them a fern, a ring with a bud in it, a bush of narrow leaves.
  rain: {
    bed: [],
    pieces: [
      f('star', 'leaf', 0.09, [5.74, 0]), f('curl', 'sky', 0.075, [5.89, 0.03]), f('disc', 'blue', 0.045, [6.06, 0.08]), f('disc', 'blue', 0.04, [6.17, 0.1]), f('disc', 'blue', 0.045, [6.53, 0.04]), f('star', 'leaf', 0.05, [6.68, 0]),
      p('band', 'pine', 0.055, [6, 0.18], [6.3, 0.23], [6.6, 0.17], [6.86, 0.22]), p('band', 'teal', 0.05, [6.14, 0.42], [6.45, 0.36], [6.7, 0.35], [6.88, 0.41]), p('band', 'sea', 0.05, [6.28, 0.53], [6.58, 0.49], [6.82, 0.46], [6.99, 0.53]), f('leaf', 'pine', 0.04, [6.02, 0.28], [6.15, 0.33]), p('leaf', 'pine', 0.042, [5.98, 0.47], [6.1, 0.54], [6.25, 0.56]), p('leaf', 'teal', 0.042, [6.14, 0.61], [6.26, 0.66], [6.42, 0.64]),
      p('band', 'teal', 0.055, [6.99, 0.03], [7.05, 0.18], [7.2, 0.25], [7.36, 0.19], [7.44, 0.04]), f('curl', 'mint', 0.07, [7.27, 0.08]), f('disc', 'blue', 0.05, [7.1, 0]),
      p('petal', 'mint', 0.055, [7.6, 0.61], [7.5, 0.45], [7.54, 0.28], [7.7, 0.2]), p('band', 'sea', 0.04, [7.64, 0.24], [7.61, 0.38], [7.71, 0.43]), f('curl', 'sea', 0.06, [7.72, 0.33]), f('curl', 'leaf', 0.037, [7.84, 0.28]), p('band', 'pine', 0.056, [7.82, 0.5], [8.05, 0.54], [8.32, 0.65]), p('leaf', 'sea', 0.036, [7.68, 0.5], [7.86, 0.6], [8.06, 0.63]), f('leaf', 'teal', 0.036, [7.73, 0.55], [7.78, 0.64]),
      p('petal', 'sea', 0.052, [8.36, 0.1], [8.13, 0.23], [7.9, 0.2]), p('petal', 'teal', 0.05, [8.32, 0.04], [8.1, 0.11], [7.84, 0.05]), f('curl', 'sea', 0.045, [8.36, 0.07]), f('leaf', 'pine', 0.032, [8.18, 0.32], [8.4, 0.45]),
      p('band', 'mint', 0.047, [8.53, 0.06], [8.56, 0.3], [8.45, 0.55]), p('band', 'sea', 0.047, [8.69, 0.07], [8.73, 0.32], [8.59, 0.58]), p('band', 'sea', 0.046, [8.84, 0.1], [8.87, 0.34], [8.73, 0.59]), p('band', 'teal', 0.036, [8.93, 0.27], [8.97, 0.45], [8.9, 0.56]), f('curl', 'sea', 0.05, [8.9, 0.55]),
      p('leaf', 'leaf', 0.055, [8.93, 0.18], [9.08, 0.33], [9.04, 0.51]), p('leaf', 'leaf', 0.044, [8.98, 0.17], [9.12, 0.25], [9.15, 0.41]), p('band', 'blue', 0.038, [8.97, 0.03], [8.99, 0.14], [9.1, 0.14], [9.13, 0.04]), f('disc', 'sea', 0.045, [9.02, 0]), p('band', 'grass', 0.048, [9.14, 0.67], [9.03, 0.75], [8.95, 0.68]), f('leaf', 'teal', 0.036, [9.22, 0.5], [9.31, 0.69]),
      p('band', 'sky', 0.06, [9.25, 0.04], [9.45, 0.06], [9.6, 0.19], [9.72, 0.35], [9.88, 0.42]), p('band', 'blue', 0.048, [9.62, 0.03], [9.76, 0.2], [9.88, 0.34], [10.06, 0.37]), p('band', 'blue', 0.042, [9.98, 0.33], [9.86, 0.26], [9.84, 0.12]), f('curl', 'blue', 0.055, [9.92, 0.14]), p('band', 'sea', 0.07, [9.62, 0.33], [9.76, 0.46], [10.1, 0.47], [10.4, 0.55]),
      p('band', 'mint', 0.045, [9.4, 0.42], [9.5, 0.32], [9.42, 0.2]), f('curl', 'sea', 0.05, [9.5, 0.43]), f('leaf', 'sea', 0.042, [9.22, 0.24], [9.36, 0.28]),
      p('leaf', 'leaf', 0.055, [9.42, 0.79], [9.6, 0.82], [9.77, 0.99]), p('leaf', 'leaf', 0.048, [9.5, 0.77], [9.74, 0.82], [9.91, 1.01]), p('leaf', 'leaf', 0.05, [9.58, 0.75], [9.84, 0.76], [10.06, 0.67]), p('leaf', 'teal', 0.036, [9.6, 0.72], [9.72, 0.66], [9.79, 0.61]), p('leaf', 'leaf', 0.038, [9.7, 0.82], [9.85, 0.88], [9.99, 0.86]), f('disc', 'grass', 0.034, [9.52, 1]), f('curl', 'teal', 0.055, [9.45, 0.61]),
      p('band', 'sky', 0.056, [9.99, 0.03], [10.16, 0.1], [10.32, 0.28], [10.46, 0.41], [10.6, 0.45]), p('band', 'blue', 0.05, [10.32, 0.04], [10.42, 0.25], [10.56, 0.4], [10.78, 0.37]), p('curl', 'lilac', 0.145, [10.71, 0.2]), f('leaf', 'blue', 0.036, [10.5, 0.08], [10.48, 0.18], [10.56, 0.29]), f('disc', 'pine', 0.04, [10.52, 0]),
      p('band', 'sky', 0.046, [10.9, 0.29], [10.92, 0.16], [11.1, 0.1]), f('leaf', 'sky', 0.028, [10.99, 0.28], [11.05, 0.17]), f('leaf', 'sky', 0.024, [11.09, 0.28], [11.14, 0.19]), p('band', 'mint', 0.06, [11.18, 0.28], [11.1, 0.4], [11.28, 0.45], [11.43, 0.57]), f('curl', 'sky', 0.034, [10.85, 0.46]), f('curl', 'sky', 0.034, [10.93, 0.5]), f('curl', 'sky', 0.034, [11.03, 0.5]),
      p('band', 'sea', 0.066, [10.7, 0.49], [10.88, 0.61], [11.2, 0.62], [11.44, 0.66]), p('band', 'mint', 0.074, [10.22, 0.61], [10.36, 0.74], [10.7, 0.76], [11, 0.81]), p('band', 'sea', 0.07, [10.56, 0.88], [10.72, 1], [11.05, 1], [11.34, 1.05]), p('leaf', 'teal', 0.045, [11.14, 0.92], [11.34, 0.92], [11.44, 0.79]), p('leaf', 'pine', 0.038, [10.24, 0.83], [10.38, 0.92], [10.52, 0.88]), f('leaf', 'pine', 0.032, [10.24, 0.96], [10.46, 1.02]), p('leaf', 'teal', 0.038, [10.35, 0.67], [10.5, 0.6], [10.58, 0.52]), p('curl', 'grass', 0.05, [11.05, 0.87]), p('curl', 'grass', 0.055, [11.19, 0.84]),
      p('petal', 'sky', 0.095, [11.65, 0.05], [11.5, 0.15], [11.32, 0.2]), f('petal', 'blue', 0.045, [11.63, 0], [11.34, 0]), p('curl', 'blue', 0.105, [11.68, 0.38]), p('curl', 'sky', 0.14, [11.68, 0.68]), f('leaf', 'teal', 0.04, [11.76, 0.9], [11.67, 0.96]), f('disc', 'sky', 0.05, [11.71, 0]), f('leaf', 'mint', 0.034, [11.72, 0.08], [11.62, 0.25]), f('leaf', 'mint', 0.034, [11.74, 0.1], [11.81, 0.24]),
    ],
  },
  // A blue tree on a blue shell between green bushes, blue bells over it.
  tree: {
    bed: [],
    pieces: [
      f('leaf', 'sea', 0.08, [5.78, 0], [5.58, 0]), f('disc', 'sky', 0.05, [5.86, 0.06]), p('petal', 'teal', 0.06, [6.24, 0.06], [6.08, 0.14], [5.92, 0.18]), p('leaf', 'pine', 0.056, [6.34, 0.16], [6.2, 0.36], [6.1, 0.52]), p('leaf', 'sea', 0.052, [6.42, 0.18], [6.44, 0.38], [6.36, 0.56]), p('petal', 'leaf', 0.08, [6.8, 0.06], [6.58, 0.12], [6.42, 0.08]), p('leaf', 'teal', 0.052, [6.82, 0.14], [6.7, 0.32], [6.74, 0.46]),
      p('leaf', 'pine', 0.06, [7.32, 0.2], [7.2, 0.4], [7.1, 0.5]), p('leaf', 'sea', 0.06, [7.36, 0.2], [7.38, 0.44], [7.32, 0.62]), p('petal', 'teal', 0.064, [7.34, 0.05], [7.16, 0.12], [6.98, 0.12]), p('leaf', 'teal', 0.05, [7.4, 0.2], [7.56, 0.4], [7.6, 0.6]), f('disc', 'sky', 0.055, [7.44, 0]),
      ...[7.78, 7.96, 8.14, 8.32, 8.5].map((s, i) => p('band', i % 2 ? 'sea' : 'pine', 0.046, [s, 0.1], [s + 0.07, 0.34], [s + 0.14, 0.52 + Math.sin(i * 0.9) * 0.14])), f('curl', 'sea', 0.06, [7.72, 0.08]),
      p('petal', 'sky', 0.085, [9.2, 0.06], [8.96, 0.16], [8.72, 0.12]), p('petal', 'blue', 0.08, [9.24, 0.14], [9.06, 0.36], [8.84, 0.42]), p('leaf', 'teal', 0.06, [9.24, 0.3], [9.14, 0.56], [9.02, 0.76]), p('band', 'blue', 0.07, [9.3, 0.06], [9.44, 0.26], [9.4, 0.46]), p('petal', 'blue', 0.07, [9.44, 0.04], [9.66, 0.14], [9.84, 0.34]), f('leaf', 'sky', 0.04, [9.5, 0], [9.78, 0]),
      p('leaf', 'leaf', 0.06, [9.36, 0.62], [9.52, 0.8], [9.52, 0.98]), p('leaf', 'sea', 0.06, [9.4, 0.6], [9.64, 0.74], [9.78, 0.98]), p('leaf', 'leaf', 0.05, [9.42, 0.56], [9.66, 0.6], [9.9, 0.74]), p('petal', 'sky', 0.05, [10.16, 0.04], [10.04, 0.1], [9.92, 0.16]),
      p('leaf', 'sea', 0.066, [10.5, 0.66], [10.32, 0.84], [10.12, 0.9]), p('leaf', 'mint', 0.06, [10.52, 0.68], [10.46, 0.9], [10.34, 1.04]), p('leaf', 'teal', 0.06, [10.54, 0.66], [10.66, 0.84], [10.64, 1.02]), p('leaf', 'sea', 0.05, [10.48, 0.62], [10.3, 0.6], [10.12, 0.64]), p('leaf', 'leaf', 0.05, [10.56, 0.62], [10.72, 0.64], [10.84, 0.78]),
      f('disc', 'lilac', 0.065, [10.02, 0]), p('leaf', 'mint', 0.044, [10.34, 0.05], [10.2, 0.17], [10.02, 0.16]), p('leaf', 'sea', 0.05, [10.44, 0.16], [10.3, 0.32], [10.08, 0.38]), f('curl', 'sea', 0.06, [9.96, 0.34]), f('star', 'mint', 0.075, [10.34, 0.5]), f('leaf', 'teal', 0.045, [10.66, 0.36], [10.52, 0.5], [10.56, 0.62]), f('disc', 'sky', 0.05, [9.9, 0.56]), p('leaf', 'blue', 0.07, [11.2, 0.03], [10.82, 0.07], [10.42, 0.03]), p('petal', 'blue', 0.085, [11.18, 0.08], [10.9, 0.24], [10.64, 0.26]), p('petal', 'blue', 0.085, [11.18, 0.14], [11, 0.4], [10.84, 0.48]), p('petal', 'sky', 0.075, [11.16, 0.2], [11.14, 0.48], [11.04, 0.62]),
      p('petal', 'blue', 0.14, [11.78, 0.06], [11.6, 0.2], [11.34, 0.18]), p('petal', 'sky', 0.1, [11.8, 0.16], [11.72, 0.38], [11.52, 0.5]), f('leaf', 'mint', 0.02, [11.72, 0], [11.36, 0]), p('leaf', 'mint', 0.07, [11.7, 0.62], [11.5, 0.66], [11.26, 0.64]), p('leaf', 'sea', 0.066, [11.7, 0.66], [11.5, 0.84], [11.3, 0.9]), p('leaf', 'teal', 0.06, [11.72, 0.7], [11.66, 0.9], [11.5, 1.04]), p('leaf', 'leaf', 0.05, [11.2, 0.72], [11.06, 0.86], [11.08, 1]), f('star', 'slate', 0.05, [11.74, 0.94]),
    ],
  },
};

/** How wide something is at a height. */
export const wideAt = (bed: Spot[], s: number) => { const i = bed.findIndex(q => q[0] >= s), [a, b] = [bed[Math.max(0, i - 1)], bed[Math.max(0, i)]]; return i < 0 ? 0 : a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0] || 1); };
/** A line with as few points as keep it within `slack` of itself. */
const plain = (line: Spot[], slack: number): Spot[] => { const [a, b] = [line[0], line.at(-1)!], far = line.map(q => away(q, [a, b])), most = Math.max(...far), i = far.indexOf(most); return most < slack ? [a, b] : [...plain(line.slice(0, i + 1), slack).slice(0, -1), ...plain(line.slice(i), slack)]; };
/** Half the width of a piece in a bouquet whose leaves lie so many times closer; round ones hardly grow. */
const wider = (q: Piece, by: number) => q.w * (['disc', 'curl', 'star'].includes(q.kind) ? 1.1 : by);
// Clay goes round the pieces of a bouquet, two fingers wider than they are; narrow gaps between them are filled with it, in round hollows.
for (const [name, b] of Object.entries(BOUQUETS)) {
  // Their leaves lie close to one another, and the lowest ones end over the frame.
  const full = { pomegranates: 1.12, rain: 1.3, tree: 1.42 }[name]!;
  for (const q of b.pieces) Object.assign(q, { w: wider(q, full), line: q.line.map(([s, d]): Spot => [s > 10.9 ? 10.9 + (s - 10.9) * 0.82 : s, d]) });
  const gap = 0.11, step = 0.025, dots = b.pieces.flatMap(q => (['disc', 'curl', 'star'].includes(q.kind) ? [{ at: q.line[0], r: q.w }] : spine(q, 10))).map(({ at: [x, y], r }) => [x, y, r + 0.035 + gap]), from = Math.min(...dots.map(([x, , r]) => x - r)), n = Math.ceil((11.7 + gap - from) / step);
  const wide = Array.from({ length: n + 1 }, (_, i) => Math.max(0, ...dots.map(([x, y, r]) => (Math.abs(from + i * step - x) < r ? y + Math.sqrt(r * r - (from + i * step - x) ** 2) : 0)))), k = Math.floor(gap / step);
  const line = wide.map((_, i): Spot => [from + i * step, Math.min(1.1, ...Array.from({ length: k * 2 + 1 }, (_, j) => (wide[i + j - k] ?? 0) - Math.sqrt(gap * gap - ((j - k) * step) ** 2)))]).filter(([s, w]) => w > 0 && s < 11.7);
  b.bed = plain([[line[0][0], 0], ...line], 0.02);
}

/** What is drawn on the fields of an arch, and hardly stands out of them. */
const GREENS: { top: Piece[]; pointed: Piece[]; lobed: Piece[] } = {
  top: [
    // Two palmettes that grow out of the medallion, along the arch and across it.
    f('disc', 'teal', 0.045, [0.89, 0.04]), ...[[0.94, 0.05, 1.03, 0.17, 1.02, 0.25], [1.01, 0.05, 1.12, 0.17, 1.11, 0.25], [1.08, 0.05, 1.21, 0.15, 1.21, 0.24], [1.15, 0.04, 1.3, 0.12, 1.31, 0.2]].map(([a, b, c, d, e, g]) => f('band', 'pine', 0.032, [a, b], [c, d], [e, g])), f('petal', 'teal', 0.045, [1.2, 0.03], [1.42, 0.07], [1.56, 0.17]), f('leaf', 'pine', 0.045, [1.5, 0.1], [1.66, 0.16], [1.84, 0.1]), f('leaf', 'pine', 0.03, [1.52, 0.03], [1.7, 0.03]), f('star', 'teal', 0.055, [2, 0.035]),
    f('disc', 'teal', 0.045, [0.04, 0.89]), ...[[0.05, 0.95, 0.18, 1.02, 0.26, 1], [0.05, 1.03, 0.18, 1.12, 0.27, 1.1], [0.05, 1.11, 0.16, 1.22, 0.25, 1.22], [0.04, 1.19, 0.12, 1.32, 0.2, 1.34]].map(([a, b, c, d, e, g]) => f('band', 'pine', 0.033, [a, b], [c, d], [e, g])), f('leaf', 'teal', 0.045, [0.02, 1.2], [0.05, 1.42], [0.09, 1.56]),
    f('star', 'pine', 0.05, [0.36, 1.02]), f('star', 'pine', 0.045, [0.56, 0.92]), f('star', 'teal', 0.055, [0.63, 0.6]), f('star', 'pine', 0.045, [0.9, 0.38]), f('star', 'teal', 0.055, [1.05, 0.32]), f('star', 'teal', 0.05, [0.34, 1.16]),
    // The medallion and the rosette.
    ...[0.12, 0.5, 0.9, 1.3].map(a => f('star', 'pine', 0.05, [Math.cos(a) * 0.36, Math.sin(a) * 0.36])), ...Array.from({ length: 5 }, (_, i) => { const a = ((i - 0.5) / 4) * Math.PI + Math.PI / 8; return f('petal', 'pine', 0.045, [ROSE + Math.cos(a) * 0.16, Math.sin(a) * 0.16], [ROSE + Math.cos(a) * 0.28, Math.sin(a) * 0.28]); }),
    // The fan behind the second crossing.
    f('leaf', 'pine', 0.06, [4.62, 0.05], [4.36, 0.1], [4.1, 0.08]), f('leaf', 'pine', 0.065, [4.62, 0.08], [4.44, 0.3], [4.22, 0.36]), f('leaf', 'teal', 0.055, [4.66, 0.12], [4.62, 0.36], [4.44, 0.5]), f('leaf', 'teal', 0.05, [4.72, 0.05], [4.74, 0.28], [4.66, 0.42]),
  ],
  pointed: [
    f('petal', 'leaf', 0.08, [4.82, 0.04], [4.76, 0.22], [4.62, 0.34]), f('leaf', 'teal', 0.05, [4.82, 0.12], [4.78, 0.3], [4.66, 0.42]), f('leaf', 'teal', 0.045, [4.99, 0.12], [4.93, 0.2], [4.95, 0.3]), f('petal', 'leaf', 0.065, [5.12, 0.05], [5.06, 0.16], [5.04, 0.27]), f('disc', 'teal', 0.03, [4.99, 0]),
    ...([[5.07, 0.69], [5.2, 0.66], [5.13, 0.54], [5.37, 0.96], [5.75, 1.14], [6.12, 1.22], [6.5, 1.19], [6.85, 1.19], [7.22, 1.18], [7.58, 1.15], [7.95, 1.14], [8.32, 1.1], [8.68, 1.08], [9.02, 1.16]] as Spot[]).map(at => f('star', 'pine', 0.06, at)),
  ],
  lobed: [
    f('petal', 'pine', 0.07, [4.9, 0.06], [4.84, 0.24], [4.68, 0.34]), f('leaf', 'teal', 0.05, [5.02, 0.12], [4.98, 0.28], [5.06, 0.4]), f('leaf', 'teal', 0.05, [5.06, 0.04], [5.0, 0.12], [4.9, 0.1]),
    ...([[4.94, 1.08], [5.12, 0.94], [5.28, 1.14], [5.34, 0.72], [5.42, 1.36], [5.7, 1], [6.05, 1.24], [6.5, 1.27]] as Spot[]).map(at => f('disc', 'teal', 0.05, at)), ...[6.8, 7.14, 7.48, 7.82, 8.16, 8.5, 8.84, 9.12].map((s, i) => f('disc', 'teal', 0.045, [s, i % 2 ? 1.27 : 1.18])),
  ],
};

// ---------- the ends of the hall ----------

const turnedOver = (pieces: Piece[]) => pieces.map(q => ({ ...q, w: wider(q, 1.2), line: q.line.map(([z, y]): Spot => [y, z]) }));
/** The great flower over the stairs: up, and aside from the middle. Edges of the clay under it: aside, lower and upper. */
export const FLOWER = {
  bed: [[0, 3.5, 5.88], [0.1, 3.5, 5.84], [0.2, 3.5, 5.74], [0.28, 3.5, 5.52], [0.5, 3.53, 5.46], [0.72, 3.62, 5.34], [0.86, 3.7, 5.2], [1, 3.62, 5.28], [1.2, 3.6, 5.25], [1.38, 3.64, 5], [1.44, 3.94, 4.6], [1.6, 3.86, 4.45], [1.74, 3.6, 4.46], [1.9, 3.55, 4.72], [2.1, 3.6, 4.76], [2.3, 3.68, 4.72], [2.45, 3.76, 4.54], [2.56, 3.94, 4.5], [2.72, 3.9, 4.64], [2.84, 4.1, 4.56], [3.02, 4.2, 4.54], [3.2, 4.18, 4.47], [3.34, 4.24, 4.36]] as [number, number, number][],
  pieces: turnedOver([
    p('leaf', 'sky', 0.075, [0, 5.5], [0, 5.8]), p('petal', 'sky', 0.055, [0.03, 5.52], [0.1, 5.6], [0.2, 5.6]), f('disc', 'lilac', 0.055, [0, 5.42]), p('petal', 'sky', 0.11, [0.1, 4.92], [0.15, 5.18], [0.32, 5.4]), p('petal', 'lilac', 0.1, [0.26, 4.92], [0.36, 5.16], [0.54, 5.34]), p('petal', 'sky', 0.09, [0, 4.94], [0, 5.3]),
    p('petal', 'sea', 0.1, [0.42, 4.9], [0.54, 5.14], [0.74, 5.26]), p('petal', 'mint', 0.085, [0.56, 4.9], [0.74, 5.06], [0.84, 4.98]), p('band', 'sea', 0.085, [0.84, 4.84], [0.92, 5.06], [1.06, 5.2]), f('curl', 'mint', 0.08, [1.02, 5.1]), p('leaf', 'sky', 0.05, [1.16, 4.98], [1.27, 5.14]), p('leaf', 'sky', 0.05, [1.18, 4.93], [1.36, 5.02]), p('leaf', 'sky', 0.05, [1.17, 4.87], [1.36, 4.88]),
    p('band', 'mint', 0.12, [0.72, 4.24], [0.92, 4.5], [0.98, 4.8], [1.2, 4.62]), p('band', 'sea', 0.11, [0.36, 4.06], [0.62, 4.3], [0.7, 4.62], [0.52, 4.82]), p('petal', 'mint', 0.11, [0.62, 3.76], [0.74, 4.06], [0.58, 4.42]), p('petal', 'teal', 0.07, [1.18, 4.62], [1.34, 4.54], [1.42, 4.32]), p('petal', 'sea', 0.085, [0.9, 4.02], [1.08, 3.86], [1.28, 3.74]), f('curl', 'sea', 0.07, [1.24, 3.76]), p('leaf', 'sky', 0.06, [0.88, 4.14], [1.16, 4.26]), p('curl', 'blue', 0.09, [1.08, 4.18]),
    p('curl', 'lilac', 0.14, [0.32, 3.68]), f('disc', 'sea', 0.1, [0, 3.64]), p('leaf', 'sky', 0.06, [0.04, 3.76], [0.14, 3.94], [0.34, 3.98]), p('leaf', 'sky', 0.055, [0.3, 3.84], [0.48, 3.86], [0.66, 3.68]), f('leaf', 'sky', 0.05, [0, 3.76], [0, 4]), f('disc', 'lilac', 0.06, [0, 4.1]), p('petal', 'sea', 0.08, [0.05, 4.2], [0.1, 4.5], [0.06, 4.84]), p('petal', 'teal', 0.08, [0.12, 4.18], [0.27, 4.42], [0.24, 4.78]), p('leaf', 'mint', 0.05, [0.2, 4.1], [0.38, 4.26], [0.42, 4.5]), f('disc', 'sky', 0.05, [0.4, 4.66]),
    p('band', 'mint', 0.11, [2, 4.16], [1.84, 4.32], [1.6, 4.3], [1.42, 4.06]), p('leaf', 'teal', 0.1, [2.12, 4.2], [2.42, 4.12], [2.72, 4]), p('petal', 'mint', 0.1, [2.1, 4.28], [2.26, 4.48], [2.2, 4.66]), p('petal', 'sea', 0.085, [2.05, 4.28], [1.94, 4.46], [2, 4.66]), f('curl', 'mint', 0.07, [1.98, 4.5]), p('petal', 'sea', 0.1, [2.08, 4.12], [2.06, 3.86], [1.82, 3.64]), p('petal', 'mint', 0.08, [1.98, 4.1], [1.86, 3.96], [1.68, 3.86]), p('petal', 'teal', 0.07, [2.16, 4.1], [2.34, 3.92], [2.44, 3.82]), f('disc', 'sky', 0.055, [2.08, 4.2]),
    p('leaf', 'blue', 0.05, [2.46, 4.34], [2.64, 4.24]), f('disc', 'sky', 0.045, [2.6, 4.38]), p('star', 'leaf', 0.085, [2.72, 4.48]), p('leaf', 'blue', 0.06, [2.8, 4.28], [3.06, 4.38]), p('star', 'leaf', 0.085, [3.21, 4.3]), f('leaf', 'sea', 0.045, [2.86, 4.42], [2.98, 4.5]),
  ]),
};
/** The lily on a pillar beside the stairs: up, and aside from the axis of the pillar; half its width at every height. */
export const LILY = {
  bed: [[1.98, 0.28], [2.3, 0.28], [2.88, 0.28], [2.98, 0.2], [3.06, 0.3], [3.16, 0.43], [3.3, 0.53], [3.4, 0.56], [3.5, 0.47], [3.62, 0.43], [3.76, 0.3], [3.88, 0.19], [3.97, 0.09], [4.06, 0]] as Spot[],
  pieces: turnedOver([
    p('star', 'leaf', 0.1, [0, 3.9]), p('petal', 'leaf', 0.075, [0.06, 3.06], [0.1, 3.36], [0.22, 3.76]), p('petal', 'leaf', 0.075, [0.14, 3.06], [0.27, 3.3], [0.4, 3.6]), p('petal', 'leaf', 0.055, [0.24, 3.1], [0.41, 3.24], [0.53, 3.42]), p('leaf', 'teal', 0.075, [0, 3.08], [0, 3.7]),
    p('petal', 'sea', 0.085, [0.05, 2.28], [0.13, 2.54], [0.19, 2.88]), p('leaf', 'leaf', 0.05, [0, 2.76], [0.07, 2.95]), f('disc', 'sky', 0.06, [0, 2.62]), p('leaf', 'sea', 0.05, [0.04, 2.2], [0.14, 2.06], [0.22, 2.16]), f('petal', 'sea', 0.05, [0, 2.06], [0, 2.44]),
  ]),
};

// ---------- the sheet ----------

/** Parts of the sheet, metres: where on it, and which piece of a flat drawing lies there. */
export const PARTS = {
  top: { at: [0, 0], along: [0, 4.6], aside: [0, 1.96] }, pointed: { at: [0, 1.98], along: [3.8, 12.02], aside: [0, 1.45] }, lobed: { at: [0, 3.45], along: [3.8, 12.02], aside: [0, 1.45] }, tree: { at: [0, 4.92], along: [5.4, 12.02], aside: [0, 1.15] },
  flower: { at: [8.24, 0], along: [3.44, 5.94], aside: [0, 3.42] }, lily: { at: [8.24, 3.46], along: [1.9, 4.12], aside: [0, 0.62] },
} as const;
export type Part = keyof typeof PARTS;
export const SHEET = { wide: 10.76, high: 6.1, scale: 284 };
/** Where a place of a drawing lies on the sheet, as textures count. */
export function onSheet(part: Part, along: number, aside: number): [u: number, v: number] {
  const { at, along: [a0, a1], aside: [b0, b1] } = PARTS[part], a = Math.max(a0 + 0.006, Math.min(a1 - 0.006, along)), b = Math.max(b0 + 0.003, Math.min(b1 - 0.006, Math.abs(aside)));
  return [(at[0] + a - a0) / SHEET.wide, 1 - (at[1] + b1 - b) / SHEET.high];
}

const grey = (v: number) => { const g = Math.round(255 * Math.max(0, Math.min(1, v))); return `rgb(${g},${g},${g})`; };
const random = (seed: number) => { let now = seed * 7919 + 13; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };
const mix = (a: string, b: string, t: number) => { const [x, y] = [a, b].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };

/** Draws all of the sheet twice: as greys that say how high it stands, and as colours, where clay is left open. */
function draw(c: Pen, high: boolean) {
  const { scale } = SHEET;
  const within = (part: Part, job: () => void) => {
    const { at, along, aside } = PARTS[part];
    c.save();
    c.beginPath();
    c.rect(at[0] * scale, at[1] * scale, (along[1] - along[0]) * scale, (aside[1] - aside[0]) * scale);
    c.clip();
    // From here on in metres, aside grows upwards.
    c.translate((at[0] - along[0]) * scale, (at[1] + aside[1]) * scale);
    c.scale(scale, -scale);
    job();
    c.restore();
  };
  const path = (points: Spot[]) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  const fill = (points: Spot[], css: string, height: number) => { path(points); c.closePath(); c.fillStyle = high ? grey(height) : css; c.fill(); };
  const line = (points: Spot[], wide: number, css: string, height: number) => { path(points); c.lineWidth = wide; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = high ? grey(height) : css; c.stroke(); };
  const round = (x: number, y: number, r: number, css: string, height: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = high ? grey(height) : css; c.fill(); };
  const outline = (q: Piece, grow: number, n = 18): Spot[] => { const list = spine(q, n).map(({ at: [x, y], side: [a, b], r }, i) => ({ x, y, a, b, r: r * (grow < 0 ? 1 + grow : 1) + (grow > 0 ? grow * Math.min(1, 0.5 + Math.min(i, n - i)) : 0) })); return [...list.map(({ x, y, a, b, r }): Spot => [x + a * r, y + b * r]), ...list.reverse().map(({ x, y, a, b, r }): Spot => [x - a * r, y - b * r])]; };
  const RIM = '#8d8068', SHADE = '#2e2519';
  let count = 1;
  /** A piece of glaze in its bed of clay; `bold` stands high already, its edges are not drawn as steps again. */
  const piece = (q: Piece, bold: boolean) => {
    const dice = random(count++), bare = q.tone === 'clay', own = TONES[q.tone], tone = mix(own, dice() > 0.5 ? (bare ? '#7a6a49' : '#0b3a3a') : bare ? '#ddd2b2' : '#bfe6d8', dice(0, 0.2)), dark = bare ? '#82724f' : mix(own, '#04140f', 0.42), light = bare ? '#d6caa6' : mix(own, '#f0fff8', 0.3), up = bold ? 0.62 : 0.8, [x, y] = q.line[0], r = q.w;
    if (q.kind === 'disc' || q.kind === 'curl' || q.kind === 'star') {
      if (q.kind !== 'star') { round(x, y, r + 0.013, SHADE, bold ? 0.5 : 0.3); round(x, y, r + 0.008, RIM, bold ? 0.56 : 0.5); }
      if (q.kind === 'star') {
        // Four small leaves from one middle.
        for (let i = 0; i < 4; i++) { const a = dice(-0.2, 0.2) + (i * Math.PI) / 2 + 0.4, at = (t: number, e: number): Spot => [x + Math.cos(a) * r * t * 1.15 - Math.sin(a) * e * r, y + Math.sin(a) * r * t * 1.15 + Math.cos(a) * e * r]; fill([at(-0.1, 0.3), at(0.5, 0.62), at(1.22, 0), at(0.5, -0.62), at(-0.1, -0.3)], SHADE, bold ? 0.5 : 0.3); fill([at(0, 0.12), at(0.5, 0.42), at(1.08, 0), at(0.5, -0.42), at(0, -0.12)], i % 2 ? tone : light, up + 0.12); line([at(0.1, 0), at(0.9, 0)], r * 0.07, dark, up - 0.08); }
        return;
      }
      round(x, y, r, tone, up + 0.08);
      if (q.kind === 'disc') { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line([[x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25], [x + Math.cos(a) * r, y + Math.sin(a) * r]], r * 0.09, dark, up - 0.14); } round(x, y, r * 0.24, light, up + 0.16); return; }
      // A snail: the groove winds in to the middle.
      const turn = y > 0.3 ? 1 : -1, wind: Spot[] = Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = turn * t * 11 + 1.2, k = r * (1 - t * 0.84); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
      round(x - r * 0.1, y + r * 0.12, r * 0.72, light, up + 0.16);
      line(wind, r * 0.12, dark, up - 0.18);
      return;
    }
    fill(outline(q, bare ? 0.009 : 0.017), bare ? '#64553a' : SHADE, bold ? 0.5 : bare ? 0.2 : 0.12);
    if (!bare) fill(outline(q, 0.01), RIM, bold ? 0.56 : 0.5);
    fill(outline(q, 0), tone, up);
    fill(outline(q, -0.34), mix(own, '#ffffff', dice(0.05, 0.16)), up + 0.1);
    fill(outline(q, -0.7), light, up + 0.16);
    const s = spine(q, 16), run = (e: number, from: number, until: number) => s.slice(from, until).map(v => { const k = e * (0.35 + 0.65 * Math.min(1, v.r / q.w)); return [v.at[0] + v.side[0] * v.r * k, v.at[1] + v.side[1] * v.r * k] as Spot; });
    // Channels run along a leaf from its root to its tip; a long one is cut across in scales.
    if (q.kind === 'band') for (let i = 3; i < 15; i += 2) { const a = s[i], b = s[i - 1]; line([[a.at[0] + a.side[0] * a.r * 0.9, a.at[1] + a.side[1] * a.r * 0.9], [b.at[0], b.at[1]], [a.at[0] - a.side[0] * a.r * 0.35, a.at[1] - a.side[1] * a.r * 0.35]], q.w * 0.06, mix(TONES[q.tone], '#04140f', 0.34), up + 0.02); }
    for (const e of q.kind === 'band' ? [-0.45] : q.w > 0.06 ? [-0.62, -0.2, 0.2, 0.62] : [-0.45, 0.1, 0.55]) line(run(e, 1, q.kind === 'band' ? 15 : 14), q.w * 0.075, dark, up - 0.05);
    // Glaze has cracked here and there and shows its white body.
    if (!high && dice() > 0.45) { const i = Math.round(dice(4, 12)), a = s[i]; line([[a.at[0] + a.side[0] * a.r, a.at[1] + a.side[1] * a.r], [a.at[0] + a.side[0] * a.r * 0.2 + dice(-0.01, 0.01), a.at[1] + a.side[1] * a.r * 0.2 + dice(-0.01, 0.01)], [a.at[0] - a.side[0] * a.r, a.at[1] - a.side[1] * a.r]], 0.0035, 'rgba(225,240,232,.5)', 0); }
  };
  /** Sprays of fluted leaves in clay all over a field: each of them curls about its own middle. */
  const carved = (edge: Spot[], size: number, seed: number) => {
    const dice = random(Math.round(seed * 31) + 5), [x0, x1, y0, y1] = [Math.min(...edge.map(q => q[0])), Math.max(...edge.map(q => q[0])), Math.min(...edge.map(q => q[1])), Math.max(...edge.map(q => q[1]))];
    c.save();
    path(edge);
    c.closePath();
    c.clip();
    c.fillStyle = high ? grey(0.42) : '#b3a57e';
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let row = 0, y = y0 - size * 0.1; y < y1 + size; y += size * 0.72, row++) for (let x = x0 - size * (row % 2 ? 0.1 : 0.6); x < x1 + size; x += size * 0.92) {
      const [cx, cy, turn, hand] = [x + dice(-0.1, 0.1) * size, y + dice(-0.1, 0.1) * size, dice(0, 6.28), (row + Math.round(x / size)) % 2 ? 1 : -1];
      // Leaves set out from a bow round the middle and bend back at their tips.
      for (let i = 0; i < 7; i++) {
        const a = turn + (i / 7) * 5.6 * hand, long = size * (0.34 + 0.16 * Math.sin(i * 2.1)), from = size * 0.17, way = a + hand * 0.75, at = (t: number, off: number): Spot => [cx + Math.cos(a) * from + Math.cos(way + off) * long * t, cy + Math.sin(a) * from + Math.sin(way + off) * long * t];
        piece({ kind: i % 3 === 1 ? 'petal' : 'leaf', tone: 'clay', w: size * (0.085 + 0.02 * (i % 2)), line: [at(0, 0), at(0.55, hand * 0.12), at(1, hand * 0.62)] }, false);
      }
      // The stem they grow from comes in from the next spray and winds up in the middle.
      const stem = Array.from({ length: 30 }, (_, i): Spot => { const t = i / 29, a = turn - hand * (1 - t) * 1.2 + hand * t * 7.2, r = size * (0.56 * (1 - t) ** 1.5 + 0.02); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
      line(stem, size * 0.085, '#70603f', 0.2);
      line(stem, size * 0.06, '#c4b48c', 0.84);
      line(stem, size * 0.022, '#dbcfae', 0.96);
      round(cx, cy, size * 0.05, '#dbcfae', 1);
    }
    c.restore();
  };
  /** A stem that swings from edge to edge of a band, a curl in every bow. */
  const garland = (from: number, until: number, mid: (s: number) => number, wide: (s: number) => number, pitch: number) => {
    if (!high) return;
    for (let s = from, i = 0; s < until; s += pitch, i++) {
      const e = i % 2 ? 1 : -1, w = wide(s), k = 100, put = (list: [number, number, number][], h: number) => { c.save(); c.scale(1 / k, 1 / k); ribbon(c, list.map(([a, b, r]): [number, number, number] => [a * k, b * k, r * k]), h); c.restore(); };
      put(curve([[s, mid(s) - e * w * 0.8], [s + pitch * 0.3, mid(s) - e * w * 0.55], [s + pitch * 0.62, mid(s) + e * w * 0.35], [s + pitch, mid(s + pitch) + e * w * 0.8]], false, 6).map(([a, b], j, l) => [a, b, 0.034 - Math.abs(j / l.length - 0.5) * 0.03]), 0.97);
      for (const g of [1, -1]) put(scroll(s + pitch * 0.5, mid(s), g > 0 ? 0.5 * e : Math.PI + 0.5 * e, w * 0.95, g * e, 0.3, 1.1), 0.88);
      put([[s + pitch * 0.18, mid(s) + e * w * 0.62, 0.024], [s + pitch * 0.2, mid(s) + e * w * 0.6, 0.02]], 1);
      put([[s + pitch * 0.82, mid(s) - e * w * 0.66, 0.02], [s + pitch * 0.84, mid(s) - e * w * 0.64, 0.016]], 1);
    }
  };

  const edge = (curves: Spot[][], by: number) => inset(joined(curves, 0.08), by), field = RIBBON * 2 + 0.05;
  const bead = (points: Spot[], wide: number, height: number) => { if (!high) return; line(points, wide, '', height * 0.72); line(points, wide * 0.55, '', height); };
  // Two thin mouldings go round every field inside of the ribbon.
  const moulded = (curves: Spot[][]) => { for (const by of [RIBBON * 2 + 0.014, RIBBON * 2 + 0.036]) bead(edge(curves, by), 0.019, 0.9); };
  const shield = (): Spot[] => [[0, 0], ...edge(LIP.slice(0, 5), field).filter(([, d]) => d > 0)];
  within('top', () => {
    if (high) { c.fillStyle = grey(0.42); c.fillRect(0, 0, 4.6, 1.96); }
    carved([...shield(), [2.2, 0]], 0.4, 3);
    moulded(LIP.slice(0, 5));
    // The medallion: a carpet of small leaves round a boss.
    round(0, 0, 0.8, '#a3926a', 0.35);
    round(0, 0, 0.475, '#a3926a', 0.3);
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI * 0.5, e = i % 2 ? 1 : -1; for (const t of [-0.5, 0, 0.5]) piece({ kind: 'leaf', tone: 'clay', w: 0.026, line: [[Math.cos(a) * 0.22, Math.sin(a) * 0.22], [Math.cos(a + t * 0.16) * 0.34, Math.sin(a + t * 0.16) * 0.34], [Math.cos(a + t * 0.42 + e * 0.04) * 0.44, Math.sin(a + t * 0.42 + e * 0.04) * 0.44]] }, false); }
    bead(Array.from({ length: 25 }, (_, i): Spot => { const a = (i / 24) * Math.PI * 0.5; return [Math.cos(a) * 0.47, Math.sin(a) * 0.47]; }), 0.022, 0.95);
    bead(Array.from({ length: 25 }, (_, i): Spot => { const a = (i / 24) * Math.PI * 0.5; return [Math.cos(a) * 0.2, Math.sin(a) * 0.2]; }), 0.03, 0.95);
    // The rosette: four carved leaves about a ring.
    const rose = LIP.slice(5, 9);
    fill(edge(rose, field).filter(([, d]) => d > 0), '#a3926a', 0.3);
    moulded(rose);
    for (const [a, long] of [[0, 0.56], [Math.PI / 2, 0.64], [Math.PI, 0.56]]) for (const t of [-1, 1, -0.64, 0.64, -0.3, 0.3, 0]) {
      // A leaf with seven lobes, the middle one over the others.
      const at = (x: number, y: number): Spot => [ROSE + Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y], tip = long * (1 - Math.abs(t) * 0.42), side = t * long * 0.5;
      piece({ kind: 'leaf', tone: 'clay', w: 0.05 - Math.abs(t) * 0.012, line: [at(0.17, t * 0.07), at(0.17 + (tip - 0.17) * 0.55, side * 0.55), at(tip, side)] }, false);
    }
    round(ROSE, 0, 0.17, '', 0.6);
    for (const q of GREENS.top) piece(q, false);
  });
  for (const head of ['pointed', 'lobed'] as const) within(head, () => {
    const outer = edge(LIP.slice(9, 12), field).filter(([, d]) => d > 0), inner = inset(joined(HEADS[head], 0.08), -0.05);
    if (high) { c.fillStyle = grey(0.42); c.fillRect(3.8, 0, 8.3, 1.5); }
    const until = head === 'pointed' ? 6.12 : 6.44, top = outer.filter(([s]) => s < until), low = inner.filter(([s]) => s < until);
    carved([[AGAIN + 0.12, 0], ...top, ...[...low].reverse()], 0.42, head === 'pointed' ? 5 : 8);
    // Beside the niche: a garland.
    const ridge = (s: number) => { const i = Math.max(1, inner.findIndex(q => q[0] >= s)), [a, b] = [inner[i - 1], inner[i]]; return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0] || 1); }, rim = (s: number) => { const i = Math.max(1, outer.findIndex(q => q[0] >= s)), [a, b] = [outer[i - 1], outer[i]]; return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0] || 1); };
    garland(until - 0.06, head === 'pointed' ? 8.92 : 9.1, s => (ridge(Math.min(8.9, s)) + rim(s)) / 2, s => (rim(s) - ridge(Math.min(8.9, s))) / 2 - 0.012, head === 'pointed' ? 0.182 : 0.17);
    moulded(LIP.slice(9, 12));
    for (const q of [...GREENS.top.slice(-4), ...GREENS[head]]) piece(q, false);
    hollow([...inset(joined(HEADS[head], 0.08), 0.03), [12.02, 1.19], [12.02, 0]]);
    bouquet(head === 'pointed' ? 'pomegranates' : 'rain');
  });
  within('tree', () => { hollow([[5.4, 0], [5.4, 1.2], [12.02, 1.2], [12.02, 0]]); bouquet('tree'); });
  /** The ground of a niche: white plaster gone grey, at the foot of it clay. */
  function hollow(points: Spot[]) {
    const tone = c.createLinearGradient(8.5, 0, 9.5, 0);
    for (const [t, css] of [[0, '#b9bbb0'], [1, '#98947a']] as const) tone.addColorStop(t, high ? grey(0.3) : css);
    path(points);
    c.closePath();
    c.fillStyle = tone;
    c.fill();
    if (!high) line(points.slice(0, -1), 0.07, 'rgba(60,48,30,.35)', 0);
  }
  /** The bed of a bouquet with all that lies on it. */
  function bouquet(name: keyof typeof BOUQUETS) {
    const { bed, pieces } = BOUQUETS[name];
    const edge = [...bed, [bed.at(-1)![0], 0]] as Spot[];
    bedded(edge, pieces, bed[0][0]);
  }
  function bedded(points: Spot[], pieces: Piece[], from: number, tone = '#aaa389', bare = 0.74, side = '#857d64') {
    // The side of the clay in its own shadow.
    line(points, 0.09, side, 0.4);
    // Between the pieces of glaze there are leaves of bare clay, flatter than they are.
    carved(points, 0.26, from * 10);
    line(points, 0.012, tone, 0.5);
    c.globalAlpha = high ? bare - 0.15 : bare;
    fill(points, tone, 0.5);
    c.globalAlpha = 1;
    for (const q of pieces) piece(q, !q.flat);
  }
  within('flower', () => { const { bed, pieces } = FLOWER; bedded([...bed.map(([z, , y]): Spot => [y, z]), ...[...bed].reverse().map(([z, y]): Spot => [y, z])], pieces, 3.5, '#cfc5b3', 0.97, '#a89e8a'); });
  within('lily', () => { const { bed, pieces } = LILY; bedded([...bed, [1.98, 0]], pieces, 1.98, '#b9ae98', 0.95, '#988e78'); });
}

const size: [number, number] = [Math.round(SHEET.wide * SHEET.scale), Math.round(SHEET.high * SHEET.scale)];
/** How the clay and the glaze of the arches stand out. */
export const ceramicRelief = (): Slopes => relief(c => draw(c, true), size, { depth: 0.03, span: SHEET.wide });
/** Their colours: clay is dark in its hollows and worn pale on its ridges. */
export function ceramics() {
  const heights = paper(...size), { canvas, c } = paper(...size), sheet = paper(...size);
  heights.c.fillStyle = '#000';
  heights.c.fillRect(0, 0, ...size);
  draw(heights.c, true);
  const from = heights.c.getImageData(0, 0, ...size), stops = [[0, 86, 73, 50], [0.24, 150, 133, 98], [0.55, 178, 162, 124], [0.85, 206, 192, 156], [1, 224, 213, 183]];
  const ramp = Array.from({ length: 256 }, (_, i) => { const v = i / 255, k = Math.max(1, stops.findIndex(s => s[0] >= v)), [a, b] = [stops[k - 1], stops[k]], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(n => a[n] + (b[n] - a[n]) * t); });
  for (let i = 0; i < from.data.length; i += 4) { const [r, g, b] = ramp[from.data[i]]; from.data[i] = r; from.data[i + 1] = g; from.data[i + 2] = b; from.data[i + 3] = 255; }
  c.putImageData(from, 0, 0);
  draw(sheet.c, false);
  c.drawImage(sheet.canvas as OffscreenCanvas, 0, 0);
  return canvas as OffscreenCanvas;
}
