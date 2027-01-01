// Pictures for the trees: bark that repeats, and twigs with leaves, bare or in blossom. Used by trees.mjs.
import { createRequire } from 'node:module';
import path from 'node:path';

const sharp = createRequire(path.resolve(process.argv[2] ?? '.', 'package.json'))('sharp');

/** The same numbers on every run. */
export function dice(seed) {
  let s = seed >>> 0;
  return (a = 1, b = 0) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return b + (a - b) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
const { min, max, floor, round } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));

async function pixels(file, w, h) {
  let image = sharp(file).removeAlpha().toColourspace('srgb');
  if (w) image = image.resize(w, h, { fit: 'fill' });
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, n: info.channels };
}

/** Every leaf of a photographed set on its own, or only the `wanted` ones, turned so that it grows upwards from the middle of the lower edge. */
async function leaves(folder, id, grows, wanted, inset = 3) {
  const colour = await pixels(`${folder}/${id}/LeafSet${id}_1K-PNG_Color.png`);
  const { w, h } = colour;
  const mask = await pixels(`${folder}/${id}/LeafSet${id}_1K-PNG_Opacity.png`, w, h);
  const seen = new Uint8Array(w * h);
  const found = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || mask.data[start * mask.n] < 128) continue;
    const box = [w, h, 0, 0];
    const stack = [start];
    seen[start] = 1;
    let area = 0;
    while (stack.length) {
      const i = stack.pop();
      const [x, y] = [i % w, floor(i / w)];
      area++;
      box[0] = min(box[0], x); box[1] = min(box[1], y); box[2] = max(box[2], x); box[3] = max(box[3], y);
      for (const j of [x > 0 && i - 1, x < w - 1 && i + 1, y > 0 && i - w, y < h - 1 && i + w]) if (j !== false && !seen[j] && mask.data[j * mask.n] >= 128) { seen[j] = 1; stack.push(j); }
    }
    if (area < 1500) continue;
    const [bw, bh] = [box[2] - box[0] + 1, box[3] - box[1] + 1];
    const turned = grows !== 'up';
    const [sw, sh] = turned ? [bh, bw] : [bw, bh];
    const rgba = new Float32Array(sw * sh * 4);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      // Row 0 of a sprite is its tip.
      const [u, v] = grows === 'up' ? [x, y] : grows === 'right' ? [bw - 1 - y, x] : [y, bh - 1 - x];
      const i = (box[1] + v) * w + box[0] + u;
      for (let c = 0; c < 3; c++) rgba[(y * sw + x) * 4 + c] = (colour.data[i * colour.n + c] / 255) ** 2.2;
      // Cut a little inside the outline: the paper the leaf lay on shines through along it.
      let covered = 255;
      for (let k = 0; k < 12; k++) {
        const [cu, cv] = [box[0] + u + round(inset * Math.cos(k * 0.5236)), box[1] + v + round(inset * Math.sin(k * 0.5236))];
        covered = cu < 0 || cv < 0 || cu >= w || cv >= h ? 0 : min(covered, mask.data[(cv * w + cu) * mask.n]);
      }
      rgba[(y * sw + x) * 4 + 3] = covered / 255;
    }
    found.push({ w: sw, h: sh, rgba, x: box[0], y: box[1] });
  }
  found.sort((a, b) => round((a.y - b.y) / 200) || a.x - b.x);
  return wanted ? wanted.map(i => found[i]) : found;
}

/** Oriental plane: five narrow lobes cut deep. No such leaf among the photographs, so its outline is drawn and its skin comes from one of them. */
function planeLeaf(skin, random) {
  const [w, h] = [260, 300];
  const rgba = new Float32Array(w * h * 4);
  const lobes = [[0, 1, 0.17], [0.74, 0.88, 0.145], [-0.74, 0.88, 0.145], [1.5, 0.56, 0.115], [-1.5, 0.56, 0.115]].map(([a, l, b]) => [a + random(0.08, -0.08), l * random(1.05, 0.92), b * random(1.1, 0.9)]);
  const teeth = random(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [px, py] = [(x - w / 2) / 205, (h * 0.72 - y) / 205];
    let [inside, vein] = [0, 0];
    for (const [a, l, b] of lobes) {
      const along = (px * Math.sin(a) + py * Math.cos(a)) / l;
      const across = Math.abs(px * Math.cos(a) - py * Math.sin(a));
      if (along < -0.12 || along > 1) continue;
      const t = clamp((along + 0.12) / 1.12);
      const saw = 1 + 0.32 * max(0, Math.sin(along * 15 + teeth)) * (along > 0.35 ? 1 : 0);
      const width = b * (Math.sin(min(1, t * 1.55) * Math.PI * 0.5) ** 0.8 * (1 - clamp((t - 0.5) / 0.5) ** 1.35)) * saw;
      inside = max(inside, clamp((width - across) * 60));
      if (along > 0) vein = max(vein, clamp(1 - across * 130) * (1 - along * 0.5), clamp(1 - Math.abs(((along - across * 1.1) * 9) % 1 - 0.5) * 16) * 0.22 * clamp(1 - across * 9));
    }
    if (py < 0 && py > -0.42 && Math.abs(px - py * py * 0.25) < 0.012) { inside = 1; vein = 1; } // the stalk
    if (!inside) continue;
    // A piece of real leaf without its stalk.
    const [u, v] = [round(skin.w * (0.5 + px * 0.24)), round(skin.h * (0.42 - py * 0.22))];
    const i = (clamp(v, 0, skin.h - 1) * skin.w + clamp(u, 0, skin.w - 1)) * 4;
    const pale = [0.42, 0.5, 0.12];
    for (let c = 0; c < 3; c++) rgba[(y * w + x) * 4 + c] = skin.rgba[i + c] * (1 - vein * 0.6) + pale[c] * vein * 0.6;
    rgba[(y * w + x) * 4 + 3] = inside;
  }
  return { w, h, rgba };
}

/** Apricot blossom: five round petals, white with a pink heart. */
function flower(random) {
  const n = 64;
  const rgba = new Float32Array(n * n * 4);
  const [turn, blush] = [random(6.28), random(1, 0.2)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [px, py] = [(x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1];
    const r = Math.hypot(px, py);
    const a = Math.atan2(py, px) + turn;
    const petal = Math.abs(((a / 6.2832) * 5 + 50) % 1 - 0.5) * 2; // 0 in the middle of a petal
    if (r > 0.96 - 0.3 * petal ** 3) continue;
    const heart = clamp(1 - r / 0.42);
    const light = 0.86 + 0.14 * r - 0.16 * petal ** 4;
    const dots = r > 0.12 && r < 0.4 && Math.sin(a * 11) > 0.8 ? 0.5 : 0;
    const c = [light, light * (0.93 - 0.1 * blush - 0.5 * heart), light * (0.95 - 0.06 * blush - 0.4 * heart)];
    for (let k = 0; k < 3; k++) rgba[(y * n + x) * 4 + k] = c[k] * (1 - dots) + [0.8, 0.6, 0.2][k] * dots;
    rgba[(y * n + x) * 4 + 3] = 1;
  }
  return { w: n, h: n, rgba };
}

/** A square picture in linear light. The twig grows along its diagonal from the lower left corner. */
class Tile {
  constructor(size) {
    this.n = size;
    this.rgba = new Float32Array(size * size * 4); // premultiplied, row 0 at the top
  }
  over(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= this.n || y >= this.n || a <= 0) return;
    const i = (y * this.n + x) * 4;
    for (const [k, v] of [r, g, b, 1].entries()) this.rgba[i + k] = v * a + this.rgba[i + k] * (1 - a);
  }
  /** `x`, `y` is where the stalk begins, y upwards, both 0 to 1; `turn` from the vertical, clockwise. */
  stamp(sprite, x, y, turn, length, light = [1, 1, 1], squash = 1) {
    const { n } = this;
    const scale = (length * n) / sprite.h;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const reach = Math.ceil(length * n * Math.hypot(1, (sprite.w / sprite.h) * 0.5)) + 2;
    const [cx, cy] = [x * n, (1 - y) * n];
    for (let py = max(0, floor(cy - reach)); py < min(n, cy + reach); py++) for (let px = max(0, floor(cx - reach)); px < min(n, cx + reach); px++) {
      const [dx, dy] = [px + 0.5 - cx, cy - py - 0.5];
      const u = (dx * c - dy * s) / scale / squash + sprite.w / 2 - 0.5;
      const v = sprite.h - 0.5 - (dx * s + dy * c) / scale;
      if (u < 0 || v < 0 || u >= sprite.w - 1 || v >= sprite.h - 1) continue;
      const [iu, iv] = [floor(u), floor(v)];
      const [fu, fv] = [u - iu, v - iv];
      const q = [0, 0, 0, 0];
      for (const [ox, oy, k] of [[0, 0, (1 - fu) * (1 - fv)], [1, 0, fu * (1 - fv)], [0, 1, (1 - fu) * fv], [1, 1, fu * fv]]) {
        const i = ((iv + oy) * sprite.w + iu + ox) * 4;
        const a = sprite.rgba[i + 3] * k;
        q[3] += a;
        for (let j = 0; j < 3; j++) q[j] += sprite.rgba[i + j] * a;
      }
      if (q[3] < 0.02) continue;
      this.over(px, py, (q[0] / q[3]) * light[0], (q[1] / q[3]) * light[1], (q[2] / q[3]) * light[2], q[3]);
    }
  }
  /** A piece of twig, round in its shading. */
  stick(x0, y0, x1, y1, w0, w1, colour) {
    const { n } = this;
    const [ax, ay, bx, by] = [x0 * n, (1 - y0) * n, x1 * n, (1 - y1) * n];
    const [dx, dy] = [bx - ax, by - ay];
    const len2 = dx * dx + dy * dy || 1;
    const wide = max(w0, w1) * n + 2;
    for (let py = floor(min(ay, by) - wide); py < max(ay, by) + wide; py++) for (let px = floor(min(ax, bx) - wide); px < max(ax, bx) + wide; px++) {
      const t = clamp(((px + 0.5 - ax) * dx + (py + 0.5 - ay) * dy) / len2);
      const d = Math.hypot(px + 0.5 - ax - dx * t, py + 0.5 - ay - dy * t);
      const half = (w0 + (w1 - w0) * t) * n * 0.5;
      const a = clamp(half - d + 0.5);
      if (!a) continue;
      const side = ((px + 0.5 - ax) * dy - (py + 0.5 - ay) * dx) / Math.sqrt(len2) / max(half, 0.7);
      const light = 0.8 + 0.35 * clamp(-side, -1, 1);
      this.over(px, py, colour[0] * light, colour[1] * light, colour[2] * light, a);
    }
  }
  /** Photographs are lit and developed in every way: brings the mean colour to that of the real thing. */
  even(mean) {
    const { rgba } = this;
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < rgba.length; i++) sum[i % 4] += rgba[i];
    const light = (r, g, b) => 0.28 * r + 0.62 * g + 0.1 * b;
    const all = light(...sum) / sum[3];
    for (let i = 0; i < rgba.length; i += 4) {
      const a = rgba[i + 3];
      if (!a) continue;
      const own = light(rgba[i], rgba[i + 1], rgba[i + 2]) / all;
      // Mostly by its lightness: leaves have next to no blue, and pale veins would shine in it.
      for (let c = 0; c < 3; c++) rgba[i + c] = mean[c] * (0.7 * own + 0.3 * min(2 * a, (rgba[i + c] * sum[3]) / sum[c]));
    }
    return this;
  }
  /** Straight colours in sRGB with the colours of the edge spread outwards, or leaves would get dark rims. */
  finish(size) {
    const k = this.n / size;
    const out = new Float32Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const from = ((y * k + j) * this.n + x * k + i) * 4;
      for (let c = 0; c < 4; c++) out[(y * size + x) * 4 + c] += this.rgba[from + c] / (k * k);
    }
    let known = new Uint8Array(size * size);
    for (let i = 0; i < size * size; i++) if (out[i * 4 + 3] > 0.08) {
      known[i] = 1;
      for (let c = 0; c < 3; c++) out[i * 4 + c] /= out[i * 4 + 3];
    }
    const mean = [0, 0, 0, 0];
    for (let i = 0; i < size * size; i++) if (known[i]) { for (let c = 0; c < 3; c++) mean[c] += out[i * 4 + c]; mean[3]++; }
    for (let step = 0; step < 10; step++) {
      const next = known.slice();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = y * size + x;
        if (known[i]) continue;
        let [r, g, b, m] = [0, 0, 0, 0];
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const [xx, yy] = [x + ox, y + oy];
          if (xx < 0 || yy < 0 || xx >= size || yy >= size || !known[yy * size + xx]) continue;
          const j = (yy * size + xx) * 4;
          r += out[j]; g += out[j + 1]; b += out[j + 2]; m++;
        }
        if (!m) continue;
        out[i * 4] = r / m; out[i * 4 + 1] = g / m; out[i * 4 + 2] = b / m;
        next[i] = 1;
      }
      known = next;
    }
    const bytes = Buffer.alloc(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      for (let c = 0; c < 3; c++) bytes[i * 4 + c] = round(255 * clamp(known[i] ? out[i * 4 + c] : mean[c] / mean[3]) ** (1 / 2.2));
      bytes[i * 4 + 3] = round(255 * clamp(out[i * 4 + 3]));
    }
    return bytes;
  }
  /** The whole picture as a sprite whose twig grows upwards. */
  sprite() {
    const size = round(this.n * 1.42);
    const rgba = new Float32Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const [px, py] = [(x + 0.5 - size / 2) * Math.SQRT1_2, (size - y - 0.5) * Math.SQRT1_2];
      const [u, v] = [floor(py + px), floor(this.n - (py - px))];
      if (u < 0 || v < 0 || u >= this.n || v >= this.n) continue;
      const i = (v * this.n + u) * 4;
      const a = this.rgba[i + 3];
      if (a < 0.01) continue;
      for (let c = 0; c < 3; c++) rgba[(y * size + x) * 4 + c] = this.rgba[i + c] / a;
      rgba[(y * size + x) * 4 + 3] = a;
    }
    return { w: size, h: size, rgba };
  }
}

/** Branching twig along the diagonal. Calls `each` with every place where a leaf may sit: x, y, turn, how far along, on which twig. */
function twig(tile, { colour, width, sides, spread, reach, wiggle = 0.05, finer = 0 }, random, each) {
  const grow = (x, y, turn, length, thick, depth) => {
    const pieces = depth ? 6 : 10;
    const place = [];
    let bend = random(wiggle, -wiggle);
    for (let i = 0; i < pieces; i++) {
      bend += random(wiggle, -wiggle);
      const next = [x + (Math.sin(turn + bend) * length) / pieces, y + (Math.cos(turn + bend) * length) / pieces];
      if (min(...next) < 0.01 || max(...next) > 0.99) break;
      const [a, b] = [i / pieces, (i + 1) / pieces];
      tile.stick(x, y, ...next, thick * (1 - a * 0.75), thick * (1 - b * 0.75), colour);
      [x, y] = next;
      place.push([x, y, turn + bend, b]);
    }
    for (const [px, py, t, along] of place) each?.(px, py, t, along, depth);
    if (depth >= 1 + finer || place.length < 2) return;
    const count = round(sides * (depth ? 0.6 : 1));
    for (let i = 0; i < count; i++) {
      const at = 0.12 + (0.8 * (i + random(0.7))) / count;
      const [px, py, t] = place[min(place.length - 1, floor(at * pieces))];
      const side = (i % 2 ? 1 : -1) * (spread + random(0.2, -0.2));
      grow(px, py, t + side, length * reach * (1 - at * 0.55) * random(1.1, 0.8), thick * 0.55, depth + 1);
    }
  };
  grow(0, 0, Math.PI / 4, 1.2, width, 0);
}

/** Colour of a bark in the first three channels, its height in the fourth. */
async function bark(folder, name, size, { mean: wanted, crop = null, contrast = 1, calm = 0 }) {
  const load = async (map, grey) => {
    let image = sharp(`${folder}/${name}_${map}.jpg`);
    if (crop) image = image.extract(crop);
    image = image.resize(size, size, { fit: 'fill' });
    return (grey ? image.greyscale() : image.removeAlpha()).raw().toBuffer({ resolveWithObject: true });
  };
  const [{ data, info }, height, shade] = [await load('Diffuse'), await load('Displacement', true), await load('AO', true)];
  const mean = [0, 1, 2].map(c => { let s = 0; for (let i = 0; i < size * size; i++) s += (data[i * info.channels + c] / 255) ** 2.2; return s / size / size; });
  let [low, high] = [255, 0];
  for (let i = 0; i < size * size; i++) { const v = height.data[i * height.info.channels]; low = min(low, v); high = max(high, v); }
  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const ao = 0.55 + 0.45 * (shade.data[i * shade.info.channels] / 255);
    for (let c = 0; c < 3; c++) {
      const v = (data[i * info.channels + c] / 255) ** 2.2;
      const even = v * (1 - calm) + mean[c] * calm;
      out[i * 4 + c] = round(255 * clamp(((mean[c] + (even - mean[c]) * contrast) / mean[c]) * wanted[c] * ao * 1.2) ** (1 / 2.2));
    }
    out[i * 4 + 3] = round((255 * (height.data[i * height.info.channels] - low)) / max(1, high - low));
  }
  return out;
}

/** Side of the picture that is composed; the finished ones are smaller. */
const N = 1024;

/** A twig with leaves. They go where there are few yet, the ones behind darker than those in front. */
function leafy({ seed, count, long, wide, open = 1.35, half = 0.56, mean, twig: look }, sprites) {
  const random = dice(seed * 77);
  const tile = new Tile(N);
  const spots = [];
  twig(tile, look, dice(seed), (x, y, turn, along) => spots.push({ x, y, turn, along }));
  const seen = new Float32Array(64 * 64);
  const list = [];
  for (let i = 0; i < count; i++) {
    let best = null;
    for (let c = 0; c < 5; c++) {
      const spot = spots[floor(random(spots.length))];
      const turn = spot.turn + (random() < 0.5 ? 1 : -1) * random(open, 0.25) * (spot.along > 0.95 ? 0.35 : 1);
      const size = long * random(1.12, 0.75);
      const span = size * wide;
      const at = [0.3, 0.55, 0.8, 0.97].map(q => [spot.x + Math.sin(turn) * size * q, spot.y + Math.cos(turn) * size * q]);
      // The outline of the whole is ragged, or cards would look like huge leaves.
      const outside = ([x, y], j) => {
        const edge = j === 3 ? 0.012 : span * (j === 1 ? 1 : 0.7);
        const along = clamp((x + y) / 2);
        const room = half * Math.sin(Math.PI * along ** 0.8) ** 0.6 * (0.62 + 0.38 * Math.sin((x > y ? 31 : 27) * along + seed * (x > y ? 1 : 2)));
        return x < edge || y < edge || x > 1 - edge || y > 1 - edge || Math.abs(x - y) * Math.SQRT1_2 > room;
      };
      if (at.some(outside)) continue;
      let load = 0;
      for (const [x, y] of at) for (const [ox, oy] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) load += seen[floor(clamp(y + oy * span, 0, 0.99) * 64) * 64 + floor(clamp(x + ox * span, 0, 0.99) * 64)];
      if (!best || load < best.load) best = { ...spot, turn, size, load, at, span };
    }
    if (!best) continue;
    for (const [x, y] of best.at) for (let v = -best.span; v <= best.span; v += 1 / 64) for (let u = -best.span; u <= best.span; u += 1 / 64) {
      const [i, j] = [floor((x + u) * 64), floor((y + v) * 64)];
      if (Math.hypot(u, v) < best.span * 0.8 && i >= 0 && j >= 0 && i < 64 && j < 64) seen[j * 64 + i]++;
    }
    list.push({ ...best, near: random(), sprite: sprites[floor(random(sprites.length))] });
  }
  for (const { sprite, x, y, turn, size, near } of list.sort((a, b) => a.near - b.near)) {
    const light = 0.42 + 0.72 * near;
    tile.stamp(sprite, x, y, turn, size, [light * random(1.15, 0.88), light, light], random(1, 0.68));
  }
  return tile.even(mean);
}

/** The same twig in winter, with buds, and with the round fruit a plane keeps until spring. */
function bare({ seed, fruit = 0, twig: look }) {
  const random = dice(seed * 31);
  const tile = new Tile(N);
  const spots = [];
  twig(tile, { ...look, sides: look.sides + 3, finer: 1, width: look.width * 1.2 }, dice(seed), (x, y, turn, _, depth) => spots.push([x, y, turn, depth]));
  for (const [x, y, turn, depth] of spots) if (depth && random() < 0.5) tile.stick(x, y, x + Math.sin(turn + 0.5) * 0.012, y + Math.cos(turn + 0.5) * 0.012, 0.009, 0.004, look.colour.map(v => v * 0.7));
  for (let i = 0; i < fruit; i++) {
    const [x, y] = spots[floor(random(spots.length))];
    const drop = random(0.13, 0.08);
    tile.stick(x, y, x + 0.015, y - drop, 0.003, 0.003, [0.1, 0.07, 0.04]);
    tile.stick(x + 0.015, y - drop, x + 0.016, y - drop - 0.001, 0.036, 0.036, [0.2, 0.12, 0.06]);
  }
  return tile;
}

function blossom({ seed, twig: look }, random) {
  const tile = new Tile(N);
  const flowers = [flower(random), flower(random), flower(random)];
  const spots = [];
  twig(tile, look, dice(seed), (x, y) => spots.push([x, y]));
  for (let i = 0; i < 210; i++) {
    const [x, y] = spots[floor(random(spots.length))];
    const [turn, size, light] = [random(6.28), random(0.09, 0.064), random(1.05, 0.75)];
    tile.stamp(flowers[i % 3], clamp(x + random(0.03, -0.03), 0.06, 0.94) - (Math.sin(turn) * size) / 2, clamp(y + random(0.03, -0.03), 0.06, 0.94) - (Math.cos(turn) * size) / 2, turn, size, [light, light, light], random(1, 0.6));
  }
  return tile;
}

/** A bigger branch made of twigs, for the simple models. */
function branchlet(small, look, seed) {
  const random = dice(seed * 5);
  const tile = new Tile(N);
  const piece = small.sprite();
  tile.stick(0, 0, 0.6, 0.6, 0.02, 0.008, look.colour);
  const places = [[0.16, 1], [0.2, -1], [0.34, -1], [0.38, 1], [0.52, 1], [0.55, -1], [0.62, 0]];
  for (const [at, side] of places) {
    const light = random(1.1, 0.75);
    tile.stamp(piece, at, at, Math.PI / 4 + side * random(0.95, 0.65), (side ? 0.52 : 0.5) * random(1.05, 0.9), [light, light, light]);
  }
  return tile;
}

/**
 * All pictures in the order of layers: bark of every kind, twigs with leaves, then without them; the evergreen has blossom
 * of the apricot in the place of its bare twigs. Six in a row, colours above, masks (heights for bark) below.
 */
export async function pictures(photos, kinds, near, far) {
  const random = dice(4);
  const [barks, twigs] = [[], [[], []]];
  const palmate = await leaves(`${photos}/leaf`, '010', 'up');
  const drawn = Array.from({ length: 4 }, () => planeLeaf(palmate[2], random));
  for (const { bark: [name, options], leaf } of kinds) {
    barks.push([near, far].map(size => bark(`${photos}/bark`, name, size, options)));
    const sprites = leaf.sets ? (await Promise.all(leaf.sets.map(s => leaves(`${photos}/leaf`, ...s)))).flat() : drawn;
    const [green, other] = [leafy(leaf, sprites), leaf.evergreen ? null : bare(leaf)];
    twigs[0].push([green, branchlet(green, leaf.twig, leaf.seed)]);
    twigs[1].push(other && [other, branchlet(other, leaf.twig, leaf.seed)]);
  }
  const spring = kinds.find(k => k.leaf.blossom).leaf;
  const flowers = blossom(spring, dice(91));
  const free = twigs[1].indexOf(null);
  twigs[1][free] = [flowers, branchlet(flowers, spring.twig, spring.seed)];
  return Promise.all([near, far].map(async (size, which) => {
    const layers = [...(await Promise.all(barks.map(b => b[which]))), ...twigs.flat().map(t => t[which].finish(size))];
    const [w, rows] = [size * 6, Math.ceil(layers.length / 6)];
    const sheet = Buffer.alloc(w * size * rows * 2 * 3);
    layers.forEach((layer, n) => {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const from = (y * size + x) * 4;
        const to = ((floor(n / 6) * size + y) * w + (n % 6) * size + x) * 3;
        for (let c = 0; c < 3; c++) {
          sheet[to + c] = layer[from + c];
          sheet[to + rows * size * w * 3 + c] = layer[from + 3];
        }
      }
    });
    return sharp(sheet, { raw: { width: w, height: size * rows * 2, channels: 3 } }).webp({ quality: which ? 72 : 78, smartSubsample: true, effort: 6 }).toBuffer();
  }));
}
