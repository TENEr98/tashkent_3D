// Carving, casting and modelling: drawn as heights, black deep and white high, and turned into slopes that light plays on.
// Only numbers come out of here: it works in a thread of its own, without three.js.

/** What one draws on, in a window or in a thread without one. */
export type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A sheet to draw on. */
export function paper(wide: number, high: number): { canvas: HTMLCanvasElement | OffscreenCanvas; c: Pen } {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(wide, high) : Object.assign(document.createElement('canvas'), { width: wide, height: high });
  return { canvas, c: canvas.getContext('2d', { willReadFrequently: true }) as Pen };
}
/** A picture as numbers, four a point, the lowest line first. */
export interface Slopes { data: Uint8Array<ArrayBuffer>; width: number; height: number }
type Draw = (c: Pen, wide: number, high: number) => void;
/**
 * A picture of slopes: red and green lean along uv, blue says how open the place is to light, alpha how high it is. `depth`: metres from
 * black to white, `span`: metres that the picture takes across. Goes on without a seam where the drawing does.
 */
export function relief(draw: Draw, [wide, high]: [number, number], { depth, span, soft = 1 }: { depth: number; span: number; soft?: number }): Slopes {
  const { c } = paper(wide, high);
  c.fillStyle = '#000';
  c.fillRect(0, 0, wide, high);
  draw(c, wide, high);
  const from = c.getImageData(0, 0, wide, high).data, h = Float32Array.from({ length: wide * high }, (_, i) => from[i * 4] / 255);
  const at = (v: Float32Array, x: number, y: number) => v[((y + high) % high) * wide + ((x + wide) % wide)];
  /** Blurs along x and then along y. */
  const blur = (v: Float32Array, r: number) => {
    if (r < 1) return v;
    let now = v;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const next = new Float32Array(v.length);
      // A window slides along the line: what comes in is added, what goes out is taken away.
      for (let line = 0; line < (dx ? high : wide); line++) {
        let sum = 0;
        for (let k = -r; k < r; k++) sum += at(now, dx ? k : line, dx ? line : k);
        for (let i = 0; i < (dx ? wide : high); i++) {
          sum += at(now, dx ? i + r : line, dx ? line : i + r);
          next[dx ? line * wide + i : i * wide + line] = sum / (r * 2 + 1);
          sum -= at(now, dx ? i - r : line, dx ? line : i - r);
        }
      }
      now = next;
    }
    return now;
  };
  const smooth = blur(h, soft), around = blur(smooth, Math.max(2, Math.round(wide / 48))), steep = (depth * wide) / span / 2, out = new Uint8Array(wide * high * 4);
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
    const i = y * wide + x, sx = (at(smooth, x + 1, y) - at(smooth, x - 1, y)) * steep, sy = (at(smooth, x, y - 1) - at(smooth, x, y + 1)) * steep, long = Math.sqrt(1 + sx * sx + sy * sy);
    out[i * 4] = (-sx / long) * 127.5 + 127.5;
    out[i * 4 + 1] = (-sy / long) * 127.5 + 127.5;
    out[i * 4 + 2] = Math.max(0, Math.min(1, 1 + (smooth[i] - around[i]) * 2.2)) * 255;
    out[i * 4 + 3] = smooth[i] * 255;
  }
  // The first line of a picture is its top, the first line of a texture its bottom.
  const turned = new Uint8Array(out.length);
  for (let y = 0; y < high; y++) turned.set(out.subarray(y * wide * 4, (y + 1) * wide * 4), (high - 1 - y) * wide * 4);
  return { data: turned, width: wide, height: high };
}

/** A ribbon along points `[x, y, half its width]`, highest in the middle, as if squeezed out of a tube. */
export function ribbon(c: Pen, path: [number, number, number][], height = 1) {
  c.globalCompositeOperation = 'lighten';
  path.slice(1).forEach(([x1, y1, r1], i) => {
    const [x0, y0, r0] = path[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(0.7, Math.min(r0, r1) * 0.3)));
    for (let k = 0; k <= n; k++) {
      const t = k / n, [x, y, r] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.max(0.6, r0 + (r1 - r0) * t)], g = c.createRadialGradient(x, y, 0, x, y, r);
      for (const [s, v] of [[0, 1], [0.45, 0.88], [0.75, 0.55], [1, 0]]) { const grey = Math.round(255 * v * height); g.addColorStop(s, `rgb(${grey},${grey},${grey})`); }
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  c.globalCompositeOperation = 'source-over';
}
/** A scroll that winds itself up: from (x, y) heading `turn`, `size` across, thicker at its beginning. `hand` 1 or -1. */
export function scroll(x: number, y: number, turn: number, size: number, hand: number, thick = 0.16, times = 1.4): [number, number, number][] {
  const n = 26;
  let [px, py, a] = [x, y, turn];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, here: [number, number, number] = [px, py, size * thick * (1 - t * 0.72)], step = (size * 2.6 * (1 - t * 0.8)) / n;
    a += (hand * times * Math.PI * 2 * (0.35 + t * 1.3)) / n;
    px += Math.cos(a) * step;
    py += Math.sin(a) * step;
    return here;
  });
}

/**
 * Thick leaves, flowers and stems that wind over each other until hardly any ground is left, as masters of ganch and wood carve them.
 * Fills the square from (x0, y0) to (x1, y1), clip it to the field first. `size`: how far one scroll reaches, points.
 */
export function foliage(c: Pen, [x0, y0, x1, y1]: [number, number, number, number], size: number, seed = 1) {
  let now = Math.max(1, Math.floor(seed * 7919) % 2147483646);
  const dice = (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647), gap = size * 0.045;
  /** What lies above throws a thin shadow round itself on what lies below. */
  const lay = (path: [number, number, number][], height: number) => {
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0a0a0a';
    path.forEach(([x, y, r], i) => { const [p, q] = path[Math.max(0, i - 1)], n = Math.max(1, Math.ceil(Math.hypot(x - p, y - q) / (r + gap))); for (let k = 1; k <= n; k++) { c.beginPath(); c.arc(p + ((x - p) * k) / n, q + ((y - q) * k) / n, r + gap, 0, Math.PI * 2); c.fill(); } });
    ribbon(c, path, height);
  };
  /** A leaf with a belly and a curled tip. */
  const leaf = (x: number, y: number, turn: number, long: number, hand: number, height: number) => {
    const path: [number, number, number][] = [], n = 9;
    for (let i = 0, a = turn, p = x, q = y; i <= n; i++) {
      const t = i / n;
      path.push([p, q, long * (0.05 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.15) ** 0.8) * (1 - t * 0.5))]);
      a += hand * (0.06 + t * 0.55);
      p += (Math.cos(a) * long) / n;
      q += (Math.sin(a) * long) / n;
    }
    lay(path, height);
  };
  const step = size * 1.02, across = Math.ceil((x1 - x0) / step) + 1, down = Math.ceil((y1 - y0) / (step * 0.86)) + 1;
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const [x, y] = [x0 + (i + (j % 2 ? 0 : 0.5) - 0.5) * step + dice(-0.1, 0.1) * size, y0 + (j - 0.5) * step * 0.86 + dice(-0.1, 0.1) * size], hand = (i + j) % 2 ? 1 : -1, turn = dice(0, 6.28);
    // Leaves behind, the stem that winds over them, a flower where it ends.
    for (let k = 0; k < 6; k++) { const a = turn + (k / 6) * 6.283 + dice(-0.25, 0.25), r = size * dice(0.24, 0.36); leaf(x + Math.cos(a) * r, y + Math.sin(a) * r, a + hand * dice(0.5, 1.1), size * dice(0.42, 0.6), hand, dice(0.6, 0.85)); }
    const stem: [number, number, number][] = Array.from({ length: 20 }, (_, k) => { const t = k / 19, a = turn + hand * t * 5.4, r = size * (0.5 - t * 0.34); return [x + Math.cos(a) * r, y + Math.sin(a) * r, size * (0.075 - t * 0.025)]; });
    lay(stem, 0.95);
    for (const t of [0.15, 0.4, 0.62]) { const [p, q] = stem[Math.round(t * 19)], a = turn + hand * t * 5.4; leaf(p, q, a + hand * 0.7, size * dice(0.26, 0.36), -hand, 0.9); }
    for (let k = 0; k < 5; k++) { const a = turn + (k / 5) * 6.283; lay([[x + Math.cos(a) * size * 0.05, y + Math.sin(a) * size * 0.05, size * 0.03], [x + Math.cos(a) * size * 0.12, y + Math.sin(a) * size * 0.12, size * 0.055]], 1); }
    lay([[x, y, size * 0.045], [x + 0.5, y, size * 0.045]], 0.8);
  }
  c.globalCompositeOperation = 'source-over';
}
