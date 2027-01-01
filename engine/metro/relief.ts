import * as THREE from 'three';

// Carving, casting and modelling: drawn as heights, black deep and white high, and turned into slopes that light plays on.

type Draw = (c: CanvasRenderingContext2D, wide: number, high: number) => void;
/**
 * A picture of slopes: red and green lean along uv, blue says how open the place is to light, alpha how high it is. `depth`: metres from
 * black to white, `span`: metres that the picture takes across. Goes on without a seam where the drawing does.
 */
export function relief(draw: Draw, [wide, high]: [number, number], { depth, span, soft = 1 }: { depth: number; span: number; soft?: number }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }), c = canvas.getContext('2d', { willReadFrequently: true })!;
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
      for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += at(now, x + k * dx, y + k * dy);
        next[y * wide + x] = sum / (r * 2 + 1);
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
    out[i * 4 + 2] = THREE.MathUtils.clamp(1 + (smooth[i] - around[i]) * 2.2, 0, 1) * 255;
    out[i * 4 + 3] = smooth[i] * 255;
  }
  // The first line of a picture is its top, the first line of a texture its bottom.
  const turned = new Uint8Array(out.length);
  for (let y = 0; y < high; y++) turned.set(out.subarray(y * wide * 4, (y + 1) * wide * 4), (high - 1 - y) * wide * 4);
  return Object.assign(new THREE.DataTexture(turned, wide, high), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}

/** A ribbon along points `[x, y, half its width]`, highest in the middle, as if squeezed out of a tube. */
export function ribbon(c: CanvasRenderingContext2D, path: [number, number, number][], height = 1) {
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
