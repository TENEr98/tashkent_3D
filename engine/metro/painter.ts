// Pictures for walls, painted in code: a board with mist on it, lines, stars and letters. Figures come from clay.ts and are lit on it.
// Places are from -1 to 1, y up.

import { BLUE, CHALK, Clay, noise, type Tone } from './clay.ts';

/** One round picture of \`size\` points. \`ground\`: colour of the board. */
export class Painting {
  readonly canvas: HTMLCanvasElement;
  readonly c: CanvasRenderingContext2D;
  readonly size: number;
  private seed: number;
  constructor(size: number, seed: number) {
    [this.size, this.seed] = [size, seed * 7919 + 17];
    this.canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    this.c = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }
  dice = (a = 0, b = 1) => a + (b - a) * ((this.seed = (this.seed * 16807) % 2147483647) / 2147483647);
  x = (x: number) => ((x + 1) / 2) * this.size;
  y = (y: number) => ((1 - y) / 2) * this.size;

  /** Somebody modelled in clay, lit and covered with strokes. */
  figure(make: (clay: Clay) => unknown, how?: Parameters<Clay['paint']>[1]) {
    const clay = new Clay(this.size);
    make(clay);
    clay.paint(this.c, how);
    return this;
  }
  /** The board: uneven brown, darker at the rim, mist of \`tone\` around a place. */
  board([r, g, b]: Tone, mist: { at: [number, number]; r: number; tone: Tone; thick?: number }[] = []) {
    const { size, c } = this, picture = c.createImageData(size, size), d = picture.data;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const [x, y] = [(i / size) * 2 - 1, 1 - (j / size) * 2], far = Math.hypot(x, y), cloud = noise(x * 3 + 9, y * 3) * 0.6 + noise(x * 9, y * 9 + 4) * 0.3 + noise(x * 40, y * 40) * 0.1, k = (j * size + i) * 4;
      let colour = [r, g, b].map(v => v * (0.68 + cloud * 0.62) * (1 - 0.35 * far ** 3));
      for (const { at, r: wide, tone, thick = 0.5 } of mist) {
        const [dx, dy] = [x - at[0], y - at[1]], away = Math.hypot(dx, dy) / wide, turn = Math.atan2(dy, dx), swirl = noise(away * 14 + turn * 1.6, away * 3 + 5), part = Math.max(0, 1 - away) ** 1.3 * thick * (0.35 + swirl);
        colour = colour.map((v, n) => v + (tone[n] - v) * Math.min(1, part));
      }
      for (let n = 0; n < 3; n++) d[k + n] = colour[n];
      d[k + 3] = 255;
    }
    c.putImageData(picture, 0, 0);
    return this;
  }

  /** A stroke through points, thin at its ends. */
  stroke(points: [number, number][], wide: number, [r, g, b]: Tone = CHALK, alpha = 0.8) {
    const { c } = this, n = points.length - 1, at = (t: number) => { const s = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(s), f = s - i, p = (k: number) => points[Math.max(0, Math.min(n, k))], [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f ** 3)); };
    c.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
    c.lineCap = 'round';
    const steps = Math.max(6, n * 7);
    for (let i = 0; i < steps; i++) {
      const [a, b_] = [at(i / steps), at((i + 1) / steps)];
      c.lineWidth = Math.max(0.5, (wide * this.size * (0.25 + 0.75 * Math.sin((Math.PI * (i + 0.5)) / steps))) / 2);
      c.beginPath();
      c.moveTo(this.x(a[0]), this.y(a[1]));
      c.lineTo(this.x(b_[0]), this.y(b_[1]));
      c.stroke();
    }
    return this;
  }
  /** Part of an oval, in degrees. */
  arc(x: number, y: number, rx: number, ry: number, from: number, to: number, wide: number, tone?: Tone, alpha?: number, turn = 0) {
    const n = Math.max(4, Math.ceil(Math.abs(to - from) / 18)), [c, s] = [Math.cos(turn), Math.sin(turn)];
    return this.stroke(Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180, [p, q] = [Math.cos(a) * rx, Math.sin(a) * ry]; return [x + p * c - q * s, y + p * s + q * c] as [number, number]; }), wide, tone, alpha);
  }
  /** Many thin strokes that wind about a place, as galaxies and smoke do. */
  swirl(x: number, y: number, r: number, tone: Tone = BLUE, many = 26, alpha = 0.28, turns = 0.8) {
    for (let i = 0; i < many; i++) {
      const a = this.dice(0, 360), q = r * Math.sqrt(this.dice(0.05, 1));
      this.stroke(Array.from({ length: 7 }, (_, k) => { const t = k / 6, b = ((a + t * 360 * turns * this.dice(0.3, 0.5)) * Math.PI) / 180, w = q * (1 - t * 0.35); return [x + Math.cos(b) * w, y + Math.sin(b) * w * 0.86] as [number, number]; }), this.dice(0.003, 0.012), tone, alpha * this.dice(0.5, 1.3));
    }
    return this;
  }
  stars(many: number, tone: Tone = CHALK) {
    const { c } = this;
    for (let i = 0; i < many; i++) {
      const [a, q, s] = [this.dice(0, 7), Math.sqrt(this.dice()) * 0.95, this.dice(0.4, 1.7)];
      c.fillStyle = `rgba(${tone.join()},${this.dice(0.25, 0.95)})`;
      c.beginPath();
      c.arc(this.x(Math.cos(a) * q), this.y(Math.sin(a) * q), (s * this.size) / 512, 0, 7);
      c.fill();
    }
    return this;
  }
  /** A glass helmet: its ring and the lights on the glass. */
  helmet(x: number, y: number, r: number) {
    this.arc(x, y, r, r * 1.02, 0, 360, 0.022, CHALK, 0.85).arc(x, y, r * 1.06, r * 1.08, 20, 340, 0.01, BLUE, 0.7);
    for (let i = 0; i < 9; i++) this.arc(x, y, r * (0.96 - i * 0.022), r * (0.98 - i * 0.022), 105 + i * 5, 168 - i * 4, 0.007, CHALK, 0.5 - i * 0.04);
    for (let i = 0; i < 5; i++) this.arc(x, y, r * (0.95 - i * 0.025), r * (0.97 - i * 0.025), -50 + i * 6, -8 - i * 5, 0.006, BLUE, 0.5 - i * 0.06);
    return this;
  }
  /** Letters along the rim, in gold, from \`from\` degrees on against the clock as they are read; \`up\`: their heads to the middle or away from it. */
  legend(text: string, from: number, { r = 0.87, high = 0.085, tone = [186, 148, 88] as Tone, out = true }: { r?: number; high?: number; tone?: Tone; out?: boolean } = {}) {
    const { c } = this;
    c.save();
    c.font = `600 ${high * this.size * 0.62}px Georgia, "Times New Roman", serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = `rgba(${tone.join()},0.92)`;
    let a = (from * Math.PI) / 180;
    for (const letter of text) {
      const wide = (c.measureText(letter).width / this.size) * 2 + 0.012, half = wide / 2 / r, way = out ? -1 : 1;
      a += way * half;
      c.save();
      c.translate(this.x(Math.cos(a) * r), this.y(Math.sin(a) * r));
      c.rotate(out ? Math.PI / 2 - a : -Math.PI / 2 - a);
      c.fillText(letter, 0, 0);
      c.restore();
      a += way * half;
    }
    c.restore();
    return this;
  }
}
