// Finds what a ray meets among many triangles: they lie in boxes within boxes.

const LEAF = 4;
export interface Parts { t: Float32Array; order: Uint32Array; boxes: Float32Array; link: Uint32Array }
/** A copy that every thread sees. */
export function shared<T extends Float32Array | Float64Array | Uint32Array>(from: T): T {
  const to = new (from.constructor as new (b: SharedArrayBuffer) => T)(new SharedArrayBuffer(from.byteLength));
  to.set(from as never);
  return to;
}
export class Rays {
  /** Corner and two edges of every triangle; six numbers of a box; then, in `link`, where its first child or triangle is, and how many triangles (0: two children side by side). */
  private t: Float32Array;
  private order: Uint32Array;
  private boxes: Float32Array;
  private link: Uint32Array;
  /** Of the last hit: how far, which triangle, its place within it, and whether it was hit from behind. */
  far = 0;
  hit = -1;
  u = 0;
  v = 0;
  behind = false;

  /** Nine numbers a triangle, or what `parts` of another one gave. */
  constructor(corners: Float32Array | Parts) {
    if (!(corners instanceof Float32Array)) {
      ({ t: this.t, order: this.order, boxes: this.boxes, link: this.link } = corners);
      return;
    }
    const n = corners.length / 9, t = (this.t = new Float32Array(n * 9)), low = new Float32Array(n * 3), high = new Float32Array(n * 3), mid = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const [a, b, c] = [corners[i * 9 + k], corners[i * 9 + 3 + k], corners[i * 9 + 6 + k]];
      [t[i * 9 + k], t[i * 9 + 3 + k], t[i * 9 + 6 + k]] = [a, b - a, c - a];
      [low[i * 3 + k], high[i * 3 + k]] = [Math.min(a, b, c), Math.max(a, b, c)];
      mid[i * 3 + k] = (low[i * 3 + k] + high[i * 3 + k]) / 2;
    }
    const order = (this.order = Uint32Array.from({ length: n }, (_, i) => i)), boxes: number[] = [], link: number[] = [];
    const bound = (from: number, to: number) => {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = from; i < to; i++) for (let k = 0, o = order[i] * 3; k < 3; k++) {
        if (low[o + k] < b[k]) b[k] = low[o + k];
        if (high[o + k] > b[k + 3]) b[k + 3] = high[o + k];
      }
      return b;
    };
    const area = (b: number[]) => { const [x, y, z] = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; return x < 0 ? 0 : x * y + y * z + z * x; };
    boxes.push(...bound(0, n));
    link.push(0, 0);
    const work = [[0, 0, n]];
    for (let job = work.pop(); job; job = work.pop()) {
      const [node, from, to] = job, count = to - from;
      const leaf = () => { link[node * 2] = from; link[node * 2 + 1] = count; };
      if (count <= LEAF) { leaf(); continue; }
      // Where to cut: a dozen places along every axis, the cheapest wins.
      const BINS = 12;
      let [best, axis, cut] = [count * area(boxes.slice(node * 6, node * 6 + 6)), -1, 0];
      for (let k = 0; k < 3; k++) {
        let [a, b] = [Infinity, -Infinity];
        for (let i = from; i < to; i++) { const m = mid[order[i] * 3 + k]; if (m < a) a = m; if (m > b) b = m; }
        if (b - a < 1e-6) continue;
        const bins = Array.from({ length: BINS }, () => ({ n: 0, b: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }));
        for (let i = from; i < to; i++) {
          const o = order[i] * 3, bin = bins[Math.min(BINS - 1, Math.floor(((mid[o + k] - a) / (b - a)) * BINS))];
          bin.n++;
          for (let q = 0; q < 3; q++) { if (low[o + q] < bin.b[q]) bin.b[q] = low[o + q]; if (high[o + q] > bin.b[q + 3]) bin.b[q + 3] = high[o + q]; }
        }
        const join = (p: number[], q: number[]) => p.map((v, i) => (i < 3 ? Math.min(v, q[i]) : Math.max(v, q[i])));
        const right: number[] = [];
        for (let i = BINS - 1, sum = 0, box = bins[i].b; i > 0; i--) { sum += bins[i].n; box = join(box, bins[i].b); right[i] = sum * area(box); }
        for (let i = 0, sum = 0, box = bins[0].b; i < BINS - 1; i++) {
          sum += bins[i].n;
          box = join(box, bins[i].b);
          const cost = sum * area(box) + right[i + 1];
          if (cost < best) [best, axis, cut] = [cost, k, a + ((b - a) * (i + 1)) / BINS];
        }
      }
      if (axis < 0) { if (count <= 64) { leaf(); continue; } axis = 0; cut = NaN; }
      let middle = from;
      if (Number.isNaN(cut)) middle = (from + to) >> 1;
      else for (let i = from; i < to; i++) if (mid[order[i] * 3 + axis] < cut) { const o = order[i]; order[i] = order[middle]; order[middle++] = o; }
      if (middle === from || middle === to) middle = (from + to) >> 1;
      const child = link.length / 2;
      link[node * 2] = child;
      link[node * 2 + 1] = 0;
      for (const [a, b] of [[from, middle], [middle, to]]) { boxes.push(...bound(a, b)); link.push(0, 0); }
      work.push([child, from, middle], [child + 1, middle, to]);
    }
    this.boxes = Float32Array.from(boxes);
    this.link = Uint32Array.from(link);
  }

  /** All of it in memory that threads have in common. */
  parts(): Parts { return { t: shared(this.t), order: shared(this.order), boxes: shared(this.boxes), link: shared(this.link) }; }

  /** The nearest thing along a ray, no further than `most`. `any`: whatever is in the way will do. */
  cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, most = Infinity, any = false) {
    const { t, order, boxes, link } = this, [ix, iy, iz] = [1 / dx, 1 / dy, 1 / dz];
    this.hit = -1;
    this.far = most;
    let depth = 0;
    STACK[depth++] = 0;
    while (depth) {
      const node = STACK[--depth], b = node * 6;
      const x0 = (boxes[b] - ox) * ix, x1 = (boxes[b + 3] - ox) * ix, y0 = (boxes[b + 1] - oy) * iy, y1 = (boxes[b + 4] - oy) * iy, z0 = (boxes[b + 2] - oz) * iz, z1 = (boxes[b + 5] - oz) * iz;
      const near = Math.max(x0 < x1 ? x0 : x1, y0 < y1 ? y0 : y1, z0 < z1 ? z0 : z1, 0), away = Math.min(x0 < x1 ? x1 : x0, y0 < y1 ? y1 : y0, z0 < z1 ? z1 : z0, this.far);
      if (!(near <= away)) continue;
      const first = link[node * 2], count = link[node * 2 + 1];
      if (!count) {
        // The one that lies nearer along the ray is looked into first.
        const a = first * 6, c = a + 6, lean = (boxes[c] + boxes[c + 3] - boxes[a] - boxes[a + 3]) * dx + (boxes[c + 1] + boxes[c + 4] - boxes[a + 1] - boxes[a + 4]) * dy + (boxes[c + 2] + boxes[c + 5] - boxes[a + 2] - boxes[a + 5]) * dz;
        STACK[depth++] = lean > 0 ? first + 1 : first;
        STACK[depth++] = lean > 0 ? first : first + 1;
        continue;
      }
      for (let i = first; i < first + count; i++) {
        const o = order[i] * 9, e1x = t[o + 3], e1y = t[o + 4], e1z = t[o + 5], e2x = t[o + 6], e2y = t[o + 7], e2z = t[o + 8];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, sx = ox - t[o], sy = oy - t[o + 1], sz = oz - t[o + 2], u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const far = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (far <= 1e-5 || far >= this.far) continue;
        [this.far, this.hit, this.u, this.v, this.behind] = [far, order[i], u, v, det < 0];
        if (any) return true;
      }
    }
    return this.hit >= 0;
  }
}
const STACK = new Uint32Array(128);
