import * as THREE from 'three';
import { block, facing, net, toward } from '../../../engine/metro/kit.ts';

// Chorsu: what its glazed ceramics are made of. Motifs of Yu. Kim, drawing our own. Everything lies on a wall at z = 0 and is seen from where
// z grows; metres. Pieces bring their own colours.

const random = (seed: number) => { let now = seed * 7919 + 13; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };
const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Gives every point of a shape its colour by where it is now. */
export function dye(g: THREE.BufferGeometry, at: (x: number, y: number, z: number, i: number) => THREE.Color) {
  const p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) at(p.getX(i), p.getY(i), p.getZ(i), i).toArray(c, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** Half of a pipe from y0 up to y1, where it ends in half a dome; `out`: how far its edges stand off the wall, `flat` how round it is. `css` below and above. */
export function pipe(x: number, r: number, y0: number, y1: number, { out = 0, n = 6, flat = 1, css = ['#3a3fb0', '#8f98dd'] }: { out?: number; n?: number; flat?: number; css?: [string, string] } = {}) {
  const turns = [0, 0, 35, 65, 90].map(a => (a * Math.PI) / 180), ys = turns.map((a, j) => (j ? y1 - r + r * Math.sin(a) : y0));
  const g = net(n, 4, (i, j) => { const a = Math.PI * (1 - i / n), c = Math.cos(turns[j]); return [x + Math.cos(a) * r * c, ys[j], out + Math.sin(a) * r * c * flat, (i / n) * r * 3, ys[j]]; }, (i, j) => {
    const a = Math.PI * (1 - i / n), c = Math.cos(turns[j]), v = new THREE.Vector3(Math.cos(a) * c * flat, Math.sin(turns[j]) * flat, Math.sin(a) * c).normalize();
    return [v.x, v.y, v.z];
  });
  return dye(facing(g), (_, y) => mix(css[0], css[1], smooth(y0, y1, y)));
}

/** A pipe cut open in front, so that one looks into it: down to y0, its mouth begins under `mouth`. */
function spout(x: number, r: number, y0: number, mouth: number, y1: number, inside: string) {
  const w = r * 0.8, n = 12, arch = (q: number) => mouth - w + Math.sqrt(Math.max(0, w * w - q * q)), hollow = (q: number) => 0.016 + (q / w) ** 2 * 0.045;
  const turns = [0, 0, 35, 65, 90].map(a => (a * Math.PI) / 180), shapes: THREE.BufferGeometry[] = [];
  const shell = net(n, 4, (i, j) => { const a = Math.PI * (1 - i / n), c = Math.cos(turns[j]), q = Math.cos(a) * r, y = j ? y1 - r + r * Math.sin(turns[j]) : Math.abs(q) < w ? arch(q) : y0; return [x + q * c, y, Math.sin(a) * r * c, (i / n) * r * 3, y]; }, (i, j) => { const a = Math.PI * (1 - i / n), c = Math.cos(turns[j]); return [Math.cos(a) * c, Math.sin(turns[j]), Math.sin(a) * c]; });
  shapes.push(dye(facing(shell), (_, y) => mix('#cdd3e4', '#8a86cf', smooth(mouth, y1, y))));
  const back = toward(net(6, 4, (i, j) => { const q = (i / 3 - 1) * w, y = y0 + (arch(q) - y0) * (j / 4); return [x + q, y, hollow(q), q + w, y]; }), [0, 0, 1])[0];
  shapes.push(dye(back, (_, y) => mix(inside, '#5b6420', smooth(mouth - r * 0.9, mouth, y) * 0.75)));
  // Its white rim: up one side, over, and down.
  const path = [[-w, y0], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [Math.cos(a) * w, mouth - w + Math.sin(a) * w]; }), [w, y0]];
  const rim = toward(net(path.length - 1, 1, (i, j) => { const [q, y] = path[i], k = j ? 0.9 : 1; return [x + q * k, y - (j ? 0.006 : 0), j ? hollow(q) : Math.sqrt(r * r - q * q), i * 0.03, j * 0.03]; }), [0, -0.2, 1])[0];
  shapes.push(dye(rim, () => new THREE.Color('#dedbd2')));
  for (const s of [1, -1]) shapes.push(dye(toward(net(1, 3, (i, j) => { const q = i ? w : r, y = y0 + (mouth - w - y0) * (j / 3); return [x + s * q, y, i ? Math.sqrt(r * r - w * w) : 0, i * 0.04, y]; }), [s * 0.6, 0, 0.8])[0], () => new THREE.Color('#c9c9cf')));
  return shapes;
}

/** The fountain in the middle of the green field: three spouts, and under them pipes in tiers, each tier before the last. `foot` is its lowest line, y = 0 the middle of the band. */
export function fountain(foot: number) {
  const shapes: THREE.BufferGeometry[] = [], css = (a: string, b: string): { css: [string, string] } => ({ css: [a, b] });
  [[-0.2235, '#a9b356'], [0, '#d3d8d6'], [0.2235, '#bcc42c']].forEach(([x, inside]) => shapes.push(...spout(x as number, 0.104, -0.043, 0.194, 0.465, inside as string)));
  // Beside them a narrow strip, yellow below and greener above, with a white edge.
  for (const s of [1, -1]) for (const [a, b, out, low, top] of [[0.241, 0.298, 0.03, '#b3b04a', '#8f9c78'], [0.298, 0.314, 0.045, '#d2cfc4', '#d2cfc4']] as const) shapes.push(...block([Math.min(s * a, s * b), -0.533, 0], [Math.max(s * a, s * b), -0.043, out], { bare: 'z-', fine: 0.3 }).map(g => dye(g, (_, y) => mix(low, top, smooth(-0.53, -0.1, y)))));
  for (const i of [-1.5, -0.5, 0.5, 1.5]) shapes.push(pipe(i * 0.118, 0.059, foot, -0.055, { out: 0.02, ...css('#7d8be0', '#3f45bd') }));
  for (const i of [-1, 0, 1]) shapes.push(pipe(i * 0.119, 0.047, foot, -0.4, { out: 0.055, ...css('#8d97e0', '#5b63c8') }), pipe(i * 0.119, 0.045, foot, -0.533, { out: 0.078, ...css('#aab4e6', '#7f88d4') }), pipe(i * 0.119, 0.043, foot, -0.62, { out: 0.1, ...css('#c3cdf0', '#9aa6e2') }));
  return shapes;
}

type Spot = [x: number, y: number];
/** One wing of the fan: petals laid like shingles, white along the edge that stands up, green where the glaze has run together. `side` 1 right, -1 left. */
function wing(side: 1 | -1, seed: number) {
  const N = 7, dice = random(seed), shapes: THREE.BufferGeometry[] = [], hub: Spot = [0.27, 0.66];
  const ends = [[21, 1.3], [3, 1.99], [-8, 1.89], [-18, 1.68], [-27, 1.4], [-36, 1.1], [-47, 0.88], [-62, 0.73]].map(([a, r]): Spot => { const t = ((a + dice(-2, 2)) * Math.PI) / 180, q = r * dice(0.97, 1.03); return [hub[0] + Math.cos(t) * q, Math.max(0.015, hub[1] + Math.sin(t) * q)]; });
  const edge = (k: number, t: number): Spot => {
    const a = ((78 - k * 21) * Math.PI) / 180, from: Spot = [hub[0] + Math.cos(a) * 0.26, hub[1] + Math.sin(a) * 0.26], to = ends[k], bend: Spot = [(from[0] + to[0]) / 2 + 0.05, (from[1] + to[1]) / 2 + 0.2 * (1 - k / 11)];
    return [0, 1].map(i => (1 - t) ** 2 * from[i] + 2 * t * (1 - t) * bend[i] + t * t * to[i]) as Spot;
  };
  const high = (v: number, k: number) => 0.035 + (0.15 + 0.01 * k) * Math.cos((v * Math.PI) / 2) ** 0.8 * (0.35 + 0.65 * smooth(0, 0.16, v));
  for (let k = 0; k < N; k++) {
    const place = (t: number, v: number): Spot => { const [a, b] = [edge(k, t), edge(k + 1, t)]; return [side * (a[0] + (b[0] - a[0]) * v), a[1] + (b[1] - a[1]) * v]; };
    const glaze = (t: number, v: number) => mix('#f0eee2', k % 3 === 1 ? '#8c9138' : '#3f7f4f', smooth(0.3, 0.92, v)).lerp(new THREE.Color('#5f74bd'), smooth(0.45, 0, t) * 0.8);
    const colours: THREE.Color[] = [], face = net(8, 4, (i, j) => { const [t, v] = [i / 8, 1 - j / 4], [x, y] = place(t, v); colours.push(glaze(t, v)); return [x, y, high(v, k), t, v * 0.3]; });
    shapes.push(dye(toward(face, [0, 0, 1])[0], (_x, _y, _z, i) => colours[i]));
    shapes.push(dye(toward(net(8, 1, (i, j) => { const [x, y] = place(i / 8, 0); return [x, y, j ? high(0, k) : 0.02, i / 8, j * 0.1]; }), [side * 0.1, 1, 0])[0], () => new THREE.Color('#d9d6c8')));
    shapes.push(dye(toward(net(4, 1, (i, j) => { const [x, y] = place(1, i / 4); return [x, y, j ? high(i / 4, k) : 0, i * 0.05, j * 0.1]; }), [side, -0.5, 0])[0], () => new THREE.Color('#a8a07f')));
  }
  return shapes;
}
/** A snail's shell, or an ear: a thick lip that winds inwards. */
function shell(x: number, y: number, r: number, squash: number, turn: number) {
  const N = 22, high = r * 0.55, c: THREE.Color[] = [], g = net(N, 7, (i, j) => {
    const a = (i / N) * Math.PI * 2, q = 1 - j / 7, groove = Math.exp(-(((q - 0.26 - 0.46 * (i / N)) / 0.13) ** 2)), z = 0.1 + high * (Math.sqrt(Math.max(0, 1 - q ** 5)) * (1 - 0.62 * groove));
    c.push(mix('#d7daea', '#3c41a8', groove * 0.85 + smooth(0.8, 1, q) * 0.5));
    const [u, v] = [Math.cos(a) * r * q, Math.sin(a) * r * q * squash];
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn), z, u, v];
  });
  return dye(toward(g, [0, 0, 1])[0], (_x, _y, _z, i) => c[i]);
}
/** The fan over the way out at the end of the hall: wings, shells, and between them a town of towers and domes with one great tower through all of it. 4.6 m wide, its foot at y = 0, x = 0 the middle. */
export function fan(seed: number) {
  const dice = random(seed), shapes = [...wing(1, seed + 1), ...wing(-1, seed + 2)], lean = -0.44;
  shapes.push(shell(-0.8, 0.98, 0.3, 0.86, 0.5), shell(0.9, 0.93, 0.32, 0.88, -0.7), shell(0.06, 1.24, 0.33, 0.62, -0.25));
  const town = (g: THREE.BufferGeometry) => g.rotateZ(lean).translate(0.02, 0.1, 0);
  // Houses stand in rows, those below before those above.
  for (let row = 0; row < 5; row++) for (let i = -5; i <= 5; i++) {
    const x = i * 0.135 + (row % 2) * 0.06 + dice(-0.02, 0.02), w = dice(0.09, 0.15), y = row * 0.21 - 0.06 + Math.abs(x) * 0.5 + dice(-0.04, 0.04), h = dice(0.24, 0.36), deep = 0.27 - row * 0.038 + dice(-0.03, 0.035), tone = dice();
    if (Math.abs(x) < 0.13 || Math.abs(x) + row * 0.07 > 0.8) continue;
    const body = mix(tone < 0.4 ? '#8d94cc' : tone < 0.75 ? '#7d958c' : '#a9aa78', '#4f5a92', dice(0, 0.55));
    for (const g of block([x - w / 2, y, 0.02], [x + w / 2, y + h, deep], { bare: 'z-y-', fine: 0.4 })) shapes.push(dye(town(g), (_a, b) => body.clone().lerp(new THREE.Color('#36407e'), smooth(0.9, 0, b) * 0.4)));
    const round = (from: number, up: number, size: number, css: [string, string]) => dye(town(toward(net(10, 3, (a, b) => { const t = (a / 10) * Math.PI * 2, q = (b / 3) * Math.PI * 0.5; return [x + Math.cos(t) * size * Math.cos(q), up + Math.sin(t) * size * Math.cos(q), from + size * 0.95 * Math.sin(q), a * 0.05, b * 0.05]; }), [0, 0, 1])[0]), (_a, _b, z) => mix(css[0], css[1], smooth(from, from + size * 0.8, z)));
    if (tone > 0.5) shapes.push(round(deep, y + h * 0.84, w * 0.46, ['#8088cc', '#2c30a2']));
    if (tone < 0.62) shapes.push(dye(town(toward(net(6, 2, (a, b) => { const q = (a / 3 - 1) * w * 0.3; return [x + q, y + 0.03 + (b / 2) * (h * 0.42 + Math.sqrt(Math.max(0, (w * 0.3) ** 2 - q * q))), deep + 0.004, q, b * 0.1]; }), [0, 0, 1])[0]), () => new THREE.Color('#262c4c')));
  }
  // The great tower, from the lintel to the vault.
  for (const [y0, y1, half, deep, a, b] of [[-0.44, -0.08, 0.16, 0.15, '#1e4a5e', '#2c6a80'], [-0.12, 0.3, 0.15, 0.24, '#5f86a4', '#8fa4d0'], [0.26, 0.74, 0.19, 0.3, '#8f97d6', '#9a9edb'], [0.7, 1.08, 0.16, 0.23, '#5057b4', '#6a70c4'], [1.04, 1.44, 0.17, 0.17, '#2f3a9c', '#4650b0']] as const) {
    for (const g of block([-half, y0, 0], [half, y1, deep], { bare: 'z-', fine: 0.3 })) shapes.push(dye(town(g), (_x, y) => mix(a, b, smooth(y0, y1, y))));
    for (let i = 0; i < 6; i++) {
      const w = dice(0.03, 0.06), x = -half + (i / 6) * half * 2, h = (y1 - y0) * dice(0.35, 0.8), y = y0 + dice(0, y1 - y0 - h), lift = dice(0.015, 0.05), css = mix(a, i % 3 ? b : '#c3c8ec', dice(0.3, 1));
      for (const g of block([x, y, deep - 0.01], [Math.min(half, x + w), y + h, deep + lift], { bare: 'z-', fine: 1 })) shapes.push(dye(town(g), () => css));
      if (i % 2) for (const g of block([x + 0.01, y - 0.07, deep], [Math.min(half, x + w * 0.8), y - 0.01, deep + 0.004], { bare: 'z-x-x+y-y+', fine: 1 })) shapes.push(dye(town(g), () => new THREE.Color('#1d2748')));
    }
  }
  // Pearls on the petals.
  for (const [x, y] of [[-0.95, 0.36], [1.02, 0.34], [1.24, 0.62], [-1.3, 0.55]]) shapes.push(dye(toward(net(10, 4, (a, b) => { const t = (a / 10) * Math.PI * 2, q = (b / 4) * Math.PI * 0.5; return [x + Math.cos(t) * 0.07 * Math.cos(q), y + Math.sin(t) * 0.07 * Math.cos(q), 0.1 + 0.07 * Math.sin(q), a * 0.03, b * 0.03]; }), [0, 0, 1])[0], (_x, _y, z) => mix('#4d7c66', '#b9cfc0', smooth(0.1, 0.17, z))));
  return shapes;
}

/** The fall on the landing of the stairs: pipes that hang down from `high`, each cut at its own height, and waves heaped up on both sides of the pool. 1.15 m wide, its foot at y = 0. */
export function fall(high: number, seed = 5) {
  const dice = random(seed), shapes: THREE.BufferGeometry[] = [];
  let x = -0.44;
  for (let i = 0; x < 0.43; i++) {
    const r = [0.036, 0.045, 0.04, 0.055, 0.03, 0.03, 0.042, 0.036, 0.028, 0.052, 0.026, 0.024][i % 12], at = x + r, end = 1.2 + Math.abs(at - 0.1) * 2.7 + dice(-0.1, 0.12);
    // Its mouth is cut aslant.
    const way = at < 0.1 ? 1 : -1, n = 6, c: THREE.Color[] = [], g = net(n, 6, (a, b) => {
      const t = Math.PI * (1 - a / n), low = end - way * Math.cos(t) * r * 1.6, y = low + (high - low) * (b / 6);
      c.push(mix(i % 2 ? '#9aa2de' : '#c0c6e6', '#2f34a6', (1 - Math.sin(t)) * 0.8).lerp(new THREE.Color('#e3e4ee'), smooth(0.5, 0, y - low) * 0.35));
      return [at + Math.cos(t) * r, y, 0.02 + Math.sin(t) * r * 1.1, (a / n) * r * 3, y];
    }, a => { const t = Math.PI * (1 - a / n); return [Math.cos(t), 0, Math.sin(t)]; });
    shapes.push(dye(facing(g), (_x, _y, _z, k) => c[k]));
    x += r * 2;
  }
  /** A wave like a scale of a fish: a thick white rim, deep blue under it, paler further down. */
  const wave = (x: number, r: number, top: number, out: number) => {
    const n = 10, c: THREE.Color[] = [], low = Math.max(0, top - r * 4.2), at = (i: number, q: number): Spot => { const a = Math.PI * (1 - i / n); return a < 1e-6 || a > Math.PI - 1e-6 ? [x + Math.cos(a) * r * q, top - r] : [x + Math.cos(a) * r * q, top - r + Math.sin(a) * r * q]; };
    const dome = net(n, 4, (i, j) => { const q = [1, 0.97, 0.84, 0.72, 0][j], [u, v] = at(i, q); c.push(j > 2 ? new THREE.Color('#20238f') : j > 1 ? new THREE.Color('#8f96d8') : new THREE.Color('#dfe1ee')); return [u, v, out + [0, 0.035, 0.045, 0.026, 0.03][j], u, v]; });
    shapes.push(dye(toward(dome, [0, 0, 1])[0], (_x, _y, _z, k) => c[k]));
    const qs = [-1, -0.97, -0.84, -0.72, 0, 0.72, 0.84, 0.97, 1], zs = [0, 0.035, 0.045, 0.026, 0.03, 0.026, 0.045, 0.035, 0], css = ['#dfe1ee', '#dfe1ee', '#8f96d8', '#20238f', '#20238f', '#20238f', '#8f96d8', '#dfe1ee', '#dfe1ee'];
    const body = net(8, 2, (i, j) => [x + qs[i] * r, low + ((top - r - low) * j) / 2, out + zs[i], qs[i] * r, j * 0.1]);
    shapes.push(dye(toward(body, [0, 0, 1])[0], (_x, y, _z, k) => mix(css[k % 9], '#8a92dc', smooth(top - r, low, y) * 0.7)));
  };
  for (const s of [1, -1]) for (let row = 0; row < 9; row++) for (let i = 0; i < 5; i++) {
    const r = dice(0.07, 0.092), x0 = s * (0.5 - i * 0.125 - (row % 2) * 0.062), top = (s < 0 ? 1.28 : 1.08) - row * 0.13 - i * 0.14 + dice(-0.015, 0.015);
    if (Math.abs(x0) < 0.1 || top < 0.13 || Math.abs(x0) + r > 0.575) continue;
    wave(x0, r, top, 0.005 + row * 0.02);
  }
  shapes.push(dye(toward(net(12, 4, (a, b) => { const t = (a / 12) * Math.PI * 2, q = (b / 4) * Math.PI * 0.5; return [-0.23 + Math.cos(t) * 0.062 * Math.cos(q), 1.36 + Math.sin(t) * 0.062 * Math.cos(q), 0.062 * Math.sin(q), a * 0.03, b * 0.03]; }), [0, 0, 1])[0], () => new THREE.Color('#dedad0')));
  return shapes;
}
