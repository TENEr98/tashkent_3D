import { Clay, type Lump, type Tone } from './clay.ts';
import type { Slopes } from './relief.ts';

// A wall of clay longer than it is high, with figures that stand far out of it. The same heights serve twice: a few of them for the shape,
// so that it has real depth, all of them for the slopes that light plays on. Without three.js, for it also works in a thread of its own.

export type Spot = [x: number, y: number];

/** Places from `-long` to `long` along it and from -1 to 1 up; heights in the same measure. All that Clay can model works here as well. */
export class Frieze extends Clay {
  readonly long: number;
  readonly wide: number;
  readonly high: number;
  readonly board: Float32Array;
  /** `high`: points from its foot to its top. */
  constructor(high: number, long: number) {
    super(1);
    [this.long, this.high, this.wide] = [long, high, Math.round(high * long)];
    this.board = new Float32Array(this.wide * high).fill(-1);
  }
  private x = (i: number) => ((i + 0.5) / this.wide * 2 - 1) * this.long;
  private y = (j: number) => 1 - ((j + 0.5) / this.high) * 2;
  /** Columns and lines of points that a box covers. */
  private span([x0, y0, x1, y1]: [number, number, number, number]) {
    const { wide, high, long } = this, i = (x: number) => ((x / long + 1) / 2) * wide - 0.5, j = (y: number) => ((1 - y) / 2) * high - 0.5;
    return [Math.max(0, Math.floor(i(x0))), Math.min(wide - 1, Math.ceil(i(x1))), Math.max(0, Math.floor(j(y1))), Math.min(high - 1, Math.ceil(j(y0)))];
  }
  /** Makes every place as high as `height` says, whatever was there; NaN leaves it. */
  shape(height: (x: number, y: number, was: number) => number, box: [number, number, number, number] = [-this.long, -1, this.long, 1]) {
    const { board, wide } = this, [i0, i1, j0, j1] = this.span(box);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * wide + i, v = height(this.x(i), this.y(j), board[k]); if (!Number.isNaN(v)) board[k] = v; }
    return this;
  }
  override add(box: [number, number, number, number], height: (x: number, y: number) => number, { blend = 0.04 }: Lump = {}) {
    return this.shape((x, y, was) => {
      const v = height(x, y);
      if (Number.isNaN(v)) return v;
      const near = blend ? Math.max(0, blend - Math.abs(was - v)) / blend : 0;
      return Math.max(was, v) + (near * near * blend) / 4;
    }, box);
  }
  /** Here it cuts wherever it is drawn: the ground is clay as well. */
  override cut(points: Spot[], wide: number, deep: number, _tone?: Tone) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), m = wide * 3, last = points.length - 1;
    return this.shape((x, y, was) => {
      let best = Infinity, at = 0;
      for (let i = 1; i <= last; i++) {
        const [ax, ay] = points[i - 1], ex = points[i][0] - ax, ey = points[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), away = Math.hypot(x - ax - ex * t, y - ay - ey * t);
        if (away < best) { best = away; at = (i - 1 + t) / last; }
      }
      return best > m ? NaN : was - deep * Math.exp(-((best / wide) ** 2)) * Math.sin(Math.PI * (0.12 + at * 0.76));
    }, [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m]);
  }
  /** Clay that is fired has one colour. */
  override tint() { return this; }
  /** Cloth, paper, a wing: what lies within a soft closed line, swollen towards its middle from a rim `edge` wide. `slope`: how much higher it gets along x and y from its first place on. */
  sheet(line: Spot[], z: number, swell: number, { edge = swell * 1.8, slope = [0, 0], blend = 0, hard = false }: { edge?: number; slope?: Spot; blend?: number; /** Corners stay corners. */ hard?: boolean } = {}) {
    const p = hard ? line : soft(line, true, 5), n = p.length, xs = Float64Array.from(p, q => q[0]), ys = Float64Array.from(p, q => q[1]), [[x0, y0]] = line;
    return this.add([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => {
      let inside = false, near = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = xs[j], ay = ys[j], by = ys[i], ex = xs[i] - ax, ey = by - ay, dx = x - ax, dy = y - ay, t = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey || 1))), ox = dx - ex * t, oy = dy - ey * t, d = ox * ox + oy * oy;
        if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
        near += 1 / (d * d + 1e-14);
      }
      // All of the rim counts and not only its nearest place: no ridges run along the middle, as on a roof.
      return inside ? z + (x - x0) * slope[0] + (y - y0) * slope[1] + swell * Math.sqrt(1 - (1 - Math.min(1, (1.25 * near ** -0.25) / edge)) ** 2) : NaN;
    }, { blend });
  }
  /** Goes over all of it with a wet hand: what is sharper than `r` becomes round. */
  soften(r: number) {
    const { board, wide, high } = this, n = Math.round((r * high) / 2);
    if (n < 1) return this;
    const line = new Float32Array(Math.max(wide, high));
    for (const [many, long, step, next] of [[high, wide, 1, wide], [wide, high, wide, 1]]) for (let q = 0; q < many; q++) {
      const from = q * next, at = (i: number) => board[from + Math.max(0, Math.min(long - 1, i)) * step];
      let sum = 0;
      for (let i = -n; i <= n; i++) sum += at(i);
      for (let i = 0; i < long; i++) { line[i] = sum / (n * 2 + 1); sum += at(i + n + 1) - at(i - n); }
      for (let i = 0; i < long; i++) board[from + i * step] = line[i];
    }
    return this;
  }
  /** How high it is at a place, an even measure of what lies within `round` points. */
  height(x: number, y: number, round = 0) {
    const { board, wide, high, long } = this, i = Math.round(((x / long + 1) / 2) * wide - 0.5), j = Math.round(((1 - y) / 2) * high - 0.5);
    let sum = 0;
    for (let b = -round; b <= round; b++) for (let a = -round; a <= round; a++) sum += board[Math.max(0, Math.min(high - 1, j + b)) * wide + Math.max(0, Math.min(wide - 1, i + a))];
    return sum / (round * 2 + 1) ** 2;
  }
  /** The slopes of all of it, as relief() gives them: red and green the way it looks, blue how open it is to the light, alpha how high from `low` to `top`. */
  slopes(low: number, top: number): Slopes {
    const { board, wide, high } = this, out = new Uint8Array(wide * high * 4), at = (i: number, j: number) => board[Math.max(0, Math.min(high - 1, j)) * wide + Math.max(0, Math.min(wide - 1, i))], steep = high / 4;
    // Two measures of what lies round about: folds and cracks, and whole figures.
    const around = [3, 14].map(r => { const q = Math.max(1, Math.round((r * high) / 800)); return [[q, 0], [-q, 0], [0, q], [0, -q], [q * 0.7, q * 0.7], [-q * 0.7, q * 0.7], [q * 0.7, -q * 0.7], [-q * 0.7, -q * 0.7]].map(p => p.map(Math.round)); });
    for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
      const v = at(i, j), sx = (at(i + 1, j) - at(i - 1, j)) * steep, sy = (at(i, j - 1) - at(i, j + 1)) * steep, l = Math.sqrt(1 + sx * sx + sy * sy);
      let open = 1;
      around.forEach((ring, k) => { let over = 0; for (const [a, b] of ring) over += Math.max(0, Math.min(k ? 0.12 : 0.03, at(i + a, j + b) - v)); open -= over * (k ? 0.75 : 2.2); });
      // The first line of a texture is its lowest.
      out.set([(-sx / l) * 127.5 + 127.5, (-sy / l) * 127.5 + 127.5, Math.max(0.1, open) * 255, Math.max(0, Math.min(1, (v - low) / (top - low))) * 255], ((high - 1 - j) * wide + i) * 4);
    }
    return { data: out, width: wide, height: high };
  }
}

/** A soft line through places, or a closed one. */
export function soft(p: Spot[], closed = false, n = 6): Spot[] {
  const at = (i: number) => p[closed ? (i + p.length) % p.length : Math.max(0, Math.min(p.length - 1, i))];
  return Array.from({ length: (p.length - (closed ? 0 : 1)) * n + (closed ? 0 : 1) }, (_, k) => {
    const i = Math.floor(k / n), t = (k % n) / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)) as Spot;
  });
}
