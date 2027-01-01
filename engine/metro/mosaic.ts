import type { Tone } from './clay.ts';
import { paper, type Pen, type Slopes } from './relief.ts';

// Mosaics: a drawing laid out of pieces of glaze or smalt. It is a list of fields, and every field gets pieces of its own, so that none of
// them reaches over an edge, as masters cut them. Two pages come of it: the colours, and how each piece leans with the mortar between them.
// What the light does with them is up to the material. Works in a thread of its own, without three.js.

export type Spot = [x: number, y: number];
export interface Field {
  /** Draws it in any one colour: metres, y up. What comes later lies over what was there. */
  draw: (c: Pen) => void;
  /** Colours of its pieces, each piece takes one of them; or the colour by where a piece lies. */
  tones: Tone[] | ((x: number, y: number) => Tone);
  /** Size of a piece, metres, for broken tile that lies anyhow; or the middle of every piece where they are laid in order. */
  pieces: number | Spot[];
  /** Pieces lie in level rows: their joints up and down and across are straight. So many times more counts a way up than one aside. */
  level?: number;
  /** Width of the dark line along its edges, metres. */
  line?: number;
  /** A number from 0 to 1 that the material finds in the blue of the second page: for a field that it colours anew. */
  mark?: number;
}
/** More of a field that was drawn before, over what came between: a ribbon that runs under one and over another. */
export interface Again { draw: Field['draw']; of: Field }
export interface Laying {
  /** Corners of the sheet, metres, and points to a metre. */
  low: Spot; high: Spot; dense: number;
  /** Width of the joint between two pieces, and the colour of the mortar. */
  gap?: number; mortar?: Tone;
  /** How much pieces differ in brightness, and how far they lean: 1 is usual. */
  vary?: number; lean?: number;
}

/** Numbers by chance, always the same ones. */
export const chance = (seed: number) => (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Middles of pieces along a line, as they are laid in a ribbon: each about `long`, `rows` of them side by side across `wide`. */
export function along(line: Spot[], long: number, { rows = 1, wide = 0, seed = 7 }: { rows?: number; wide?: number; seed?: number } = {}): Spot[] {
  const dice = chance(seed * 7919 + 1), runs = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1])), all = runs.reduce((a, b) => a + b, 0), spots: Spot[] = [];
  for (let row = 0; row < rows; row++) for (let at = long * dice(0.1, 0.9); at < all; at += long * dice(0.62, 1.38)) {
    let [i, left] = [0, at];
    while (i < runs.length - 1 && left > runs[i]) left -= runs[i++];
    const [[x0, y0], [x1, y1]] = [line[i], line[i + 1]], t = left / (runs[i] || 1), aside = rows > 1 ? ((row + 0.5) / rows - 0.5) * wide : 0, [dx, dy] = [(x1 - x0) / (runs[i] || 1), (y1 - y0) / (runs[i] || 1)];
    spots.push([x0 + (x1 - x0) * t - dy * aside, y0 + (y1 - y0) * t + dx * aside]);
  }
  return spots;
}
/** A ribbon along a line. */
export const ribbon = (line: Spot[], wide: number, tones: Field['tones'], { long = 0.034, line: edge = 0.011, seed = line.length, mark = 0 } = {}): Field => ({
  draw: c => { c.lineWidth = wide; c.lineJoin = 'miter'; c.beginPath(); line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, tones, pieces: along(line, long, { seed }), line: edge, mark,
});
/** A field within an outline. */
export const patch = (outline: Spot[], tones: Field['tones'], pieces: Field['pieces'] = 0.024, more: Partial<Field> = {}): Field => ({ draw: c => { c.beginPath(); outline.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }, tones, pieces, line: 0.011, ...more });
/** A soft line through a few places. */
export const bend = (places: Spot[], n = 8): Spot[] => places.slice(1).flatMap((p2, i): Spot[] => {
  const [p0, p1, p3] = [places[Math.max(0, i - 1)], places[i], places[Math.min(places.length - 1, i + 2)]];
  return Array.from({ length: n + (i ? 0 : 1) }, (_, k) => { const t = (k + (i ? 1 : 0)) / n; return [0, 1].map(a => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3)) as Spot; });
});
/** Part of a circle or an oval, in degrees. */
export const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, n = Math.max(3, Math.ceil(Math.abs(to - from) / 9))): Spot[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });

/** Draws the fields and lays them out. */
export function lay(drawn: (Field | Again)[], how: Laying): { colours: HTMLCanvasElement | OffscreenCanvas; slopes: Slopes } {
  const { low, high, dense } = how, [w, h] = [Math.round((high[0] - low[0]) * dense), Math.round((high[1] - low[1]) * dense)], { c } = paper(w, h), which = new Uint8Array(w * h), fields = drawn.filter((f): f is Field => !('of' in f));
  c.setTransform(dense, 0, 0, -dense, -low[0] * dense, high[1] * dense);
  // Its number in two parts and a third one that follows from them: where two fields blend at an edge the three do not fit together. All of them
  // are far enough apart that a canvas may round them.
  const code = (i: number) => [(i & 63) * 4 + 2, (i >> 6) * 64 + 32, ((i * 37 + 11) & 63) * 4 + 2];
  for (const f of drawn) { c.fillStyle = c.strokeStyle = `rgb(${code(fields.indexOf('of' in f ? f.of : f)).join()})`; f.draw(c); }
  const seen = c.getImageData(0, 0, w, h).data;
  for (let i = 0; i < which.length; i++) {
    const [r, g, b] = [0, 1, 2].map(k => seen[i * 4 + k]), n = (r >> 2) + (g >> 6) * 64, fits = code(n).every((v, k) => Math.abs(v - [r, g, b][k]) < 2);
    which[i] = fits && n < fields.length ? n + 1 : 0;
  }
  const { colours, slopes } = pieces(which, w, h, fields, how), sheet = paper(w, h), picture = sheet.c.createImageData(w, h);
  picture.data.set(colours);
  sheet.c.putImageData(picture, 0, 0);
  return { colours: sheet.canvas, slopes };
}

/**
 * Colours and slopes are two pages of a book, one sheet is laid for both of them. A page that went to the hall is gone from this thread: who
 * comes to the station again gets a sheet laid anew.
 */
export function pages(make: () => ReturnType<typeof lay>) {
  let left: Partial<ReturnType<typeof lay>> = {};
  return <K extends 'colours' | 'slopes'>(page: K): ReturnType<typeof lay>[K] => {
    if (!left[page]) left = { ...make() };
    const given = left[page]!;
    delete left[page];
    return given;
  };
}

/** The same with a plan that is there already: for every point the number of its field from 1 on, 0 on an edge. The first line is the top one. */
export function pieces(which: Uint8Array, w: number, h: number, fields: Pick<Field, 'tones' | 'pieces' | 'line' | 'mark' | 'level'>[], { low, high, dense, gap = 0.003, mortar = [38, 40, 32], vary = 1, lean = 1 }: Laying) {
  const dice = chance(20771), all = w * h;
  // How far it is to the nearest other field, points: once down and once up over the sheet.
  const far = new Float32Array(all).fill(1e6);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (!which[i] || (x + 1 < w && which[i + 1] !== which[i]) || (y + 1 < h && which[i + w] !== which[i]) || (x && which[i - 1] !== which[i]) || (y && which[i - w] !== which[i])) far[i] = 0.5;
  const step = (i: number, j: number, d: number) => { if (far[j] + d < far[i]) far[i] = far[j] + d; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (x) step(i, i - 1, 1); if (y) { step(i, i - w, 1); if (x) step(i, i - w - 1, 1.38); if (x + 1 < w) step(i, i - w + 1, 1.38); } }
  for (let y = h - 1, i = all - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) { if (x + 1 < w) step(i, i + 1, 1); if (y + 1 < h) { step(i, i + w, 1); if (x + 1 < w) step(i, i + w + 1, 1.38); if (x) step(i, i + w - 1, 1.38); } }

  // The middle of every piece, in boxes, so that the nearest ones are found quickly. A tile that was broken has one or two straight cracks
  // through it, and every part of it a shade and a lean of its own.
  const BOX = Math.round(0.05 * dense), [bw, bh] = [Math.ceil(w / BOX), Math.ceil(h / BOX)], boxes: number[][] = Array.from({ length: bw * bh }, () => []);
  const [sx, sy, of, turn, off, turn2, off2, tint, ax, ay]: number[][] = Array.from({ length: 10 }, () => []);
  const put = (x: number, y: number, n: number, broken: number) => {
    const [px, py] = [(x - low[0]) * dense, (high[1] - y) * dense], { tones } = fields[n], a = dice(0, 6.283);
    boxes[Math.max(0, Math.min(bh - 1, Math.floor(py / BOX))) * bw + Math.max(0, Math.min(bw - 1, Math.floor(px / BOX)))].push(sx.length);
    sx.push(px); sy.push(py); of.push(n + 1);
    turn.push(a); off.push(dice() < broken ? dice(-0.2, 0.2) * 0.03 * dense : NaN);
    turn2.push(a + dice(0.9, 2.2)); off2.push(dice() < broken * 0.8 ? dice(-0.25, 0.25) * 0.03 * dense : NaN);
    for (let part = 0; part < 4; part++) {
      const tone = typeof tones === 'function' ? tones(x, y) : tones[Math.floor(dice() * tones.length)], light = 1 + (dice() - 0.5) * 0.3 * vary, way = dice(0, 6.283), steep = Math.sqrt(dice()) * 0.11 * lean;
      tint.push(tone[0] * light, tone[1] * light, tone[2] * light);
      ax.push(Math.cos(way) * steep); ay.push(Math.sin(way) * steep);
    }
  };
  fields.forEach(({ pieces: size }, n) => {
    if (typeof size !== 'number') { for (const [x, y] of size) put(x, y, n, 0.12); return; }
    // Tiles half as large again as their pieces.
    const tile = size * 1.55;
    for (let y = low[1] - tile; y < high[1] + tile; y += tile) for (let x = low[0] - tile; x < high[0] + tile; x += tile) {
      const [p, q] = [x + dice(0.08, 0.92) * tile, y + dice(0.08, 0.92) * tile], i = Math.floor((high[1] - q) * dense) * w + Math.floor((p - low[0]) * dense);
      if (p > low[0] && p < high[0] && q > low[1] && q < high[1] && which[i] === n + 1) put(p, q, n, 1);
    }
  });
  // A field so small that no tile fell into it is one piece.
  const filled = new Set(of), lone = new Map<number, number[]>();
  for (let i = 0; i < all; i++) if (which[i] && !filled.has(which[i]) && typeof fields[which[i] - 1].pieces === 'number') { const sum = lone.get(which[i]) ?? lone.set(which[i], [0, 0, 0]).get(which[i])!; sum[0] += i % w; sum[1] += Math.floor(i / w); sum[2]++; }
  for (const [n, [x, y, many]] of lone) put(low[0] + x / many / dense, high[1] - y / many / dense, n - 1, 0);

  const colours = new Uint8ClampedArray(all * 4), slopes = new Uint8Array(all * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const n = which[i], [bx, by] = [Math.floor(x / BOX), Math.floor(y / BOX)], steep = n ? fields[n - 1].level ?? 1 : 1;
    let [one, two, d1, d2] = [-1, -1, 1e9, 1e9];
    if (n) for (let q = Math.max(0, by - 1); q <= Math.min(bh - 1, by + 1); q++) for (let p = Math.max(0, bx - 1); p <= Math.min(bw - 1, bx + 1); p++) for (const k of boxes[q * bw + p]) {
      if (of[k] !== n) continue;
      const d = (sx[k] - x) ** 2 + ((sy[k] - y) * steep) ** 2;
      if (d < d1) [two, d2, one, d1] = [one, d1, k, d]; else if (d < d2) [two, d2] = [k, d];
    }
    // The joint lies half-way between the two nearest tiles, or it is a crack; mortar covers it, and the edge of the field. (jx, jy) leads to it.
    let [joint, jx, jy, part] = [1e3, 0, 0, 0];
    if (two >= 0) {
      const [dx, dy] = [sx[two] - sx[one], (sy[two] - sy[one]) * steep], apart = Math.hypot(dx, dy) || 1, across = Math.hypot(dx, dy * steep) || 1;
      // Where a way up counts more, the joint is nearer than it seems.
      joint = (d2 - d1) / (2 * across);
      [jx, jy] = [dx / apart, dy / apart];
    }
    for (const [a, o, bit] of one < 0 ? [] : [[turn[one], off[one], 1], [turn2[one], off2[one], 2]]) {
      // The second crack goes only as far as the first one.
      if (Number.isNaN(o) || (bit === 2 && !(part & 1) && !Number.isNaN(off[one]))) continue;
      const [cx, cy] = [Math.cos(a), Math.sin(a)], side = (x - sx[one]) * cx + (y - sy[one]) * cy - o;
      if (side > 0) part |= bit;
      if (Math.abs(side) < joint) [joint, jx, jy] = [Math.abs(side), side > 0 ? -cx : cx, side > 0 ? -cy : cy];
    }
    const line = n ? ((fields[n - 1].line ?? 0.011) * dense) / 2 : 0, k = one * 4 + part, dust = 0.82 + 0.36 * dice(), o = ((h - 1 - y) * w + x) * 4;
    const open = one < 0 ? 0 : Math.max(0, Math.min(1, joint - (gap * dense) / 2 + 0.5)) * Math.max(0, Math.min(1, far[i] - line + 0.5));
    for (let m = 0; m < 3; m++) colours[i * 4 + m] = mortar[m] * dust * (1 - open) + (one < 0 ? 0 : tint[k * 3 + m] * (0.96 + 0.08 * dust)) * open;
    colours[i * 4 + 3] = 255;
    // Broken edges fall off towards the joint.
    const fall = Math.max(0, 1 - (joint - (gap * dense) / 2) / (0.0026 * dense)) * 0.45;
    slopes[o] = (one < 0 ? 0 : (ax[k] + jx * fall) * open) * 127.5 + 127.5;
    slopes[o + 1] = (one < 0 ? 0 : (ay[k] - jy * fall) * open) * 127.5 + 127.5;
    slopes[o + 2] = n ? (fields[n - 1].mark ?? 0) * 255 : 0;
    slopes[o + 3] = open * 255;
  }
  return { colours, slopes: { data: slopes, width: w, height: h } satisfies Slopes };
}
