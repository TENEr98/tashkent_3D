import * as THREE from 'three';
import { facing, net, toward } from '../../../engine/metro/kit.ts';
import { type Kind, KINDS } from './tinchlik-art.ts';

// The long wall of Tinchlik: square tiles, and over them rings, balls, frames, arches and zigzags of fired clay with real thickness. Built
// flat, as one looks at it: x to the right, y up, z out of the wall. One unit is one tile; the relief is eight of them high. Every stretch of it
// is a scene of our own; scenes follow one another in another order on each wall, now and then turned over.

/** A tile, metres. */
export const TILE = 0.305;
const [CLAY, SHADE, EDGE] = ['#dccaa6', '#6b4832', '#d0b88c'].map(css => new THREE.Color(css));
const between = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
const OUT = 0.13;
type Spot = [x: number, y: number];

export class Wall {
  readonly cells = new Map<string, { kind: Kind; flip: boolean }>();
  readonly clay: THREE.BufferGeometry[] = [];
  private from = 0;
  private wide = 0;
  private over = false;
  /** Everything until the next call lies in a stretch `wide` tiles long that begins at \`from\`. */
  scene(from: number, wide: number, over: boolean) { Object.assign(this, { from, wide, over }); }
  private x(x: number) { return this.from + (this.over ? this.wide - x : x); }
  tile(x: number, y: number, kind: Kind) { this.cells.set(`${this.from + (this.over ? this.wide - 1 - x : x)} ${y}`, { kind, flip: this.over }); }
  field(x0: number, y0: number, x1: number, y1: number, kind: Kind | ((x: number, y: number) => Kind)) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) this.tile(x, y, typeof kind === 'string' ? kind : kind(x, y)); return this; }
  private put(nu: number, nv: number, at: (i: number, j: number) => [number, number, number, THREE.Color], look: [number, number, number] = [0, 0, 1]) {
    const c: number[] = [], g = net(nu, nv, (i, j) => { const [x, y, z, css] = at(i, j); css.toArray(c, c.length); return [this.x(x) * TILE, y * TILE, z * TILE, x * TILE, y * TILE]; });
    this.clay.push(toward(g, [this.over ? -look[0] : look[0], look[1], look[2]])[0].setAttribute('color', new THREE.Float32BufferAttribute(c, 3)));
    return this;
  }
  /** A flat thing with an outline pulled along a way: \`profile\` gives for every step how far aside and how far out it is, and its colour. */
  private pull(way: Spot[], profile: [aside: number, out: number, css: THREE.Color][], closed = false) {
    const n = way.length - 1, side = way.map((_, i): Spot => {
      const a = i ? way[i - 1] : closed ? way[n - 1] : way[0], b = i < n ? way[i + 1] : closed ? way[1] : way[n], here = way[i], u = [here[0] - a[0], here[1] - a[1]], v = [b[0] - here[0], b[1] - here[1]], one = (d: number[]) => { const l = Math.hypot(d[0], d[1]); return l < 1e-9 ? null : [d[0] / l, d[1] / l]; }, p = one(u) ?? one(v)!, q = one(v) ?? p, m = [-(p[1] + q[1]), p[0] + q[0]], l = Math.hypot(m[0], m[1]), k = 1 / Math.max(0.35, (-p[1] * m[0] + p[0] * m[1]) / l);
      return [(m[0] / l) * k, (m[1] / l) * k];
    });
    for (let j = 1; j < profile.length; j++) {
      const c: number[] = [], g = net(n, 1, (i, t) => { const [aside, out, css] = profile[j - 1 + t]; css.toArray(c, c.length); return [this.x(way[i][0] + side[i][0] * aside) * TILE, (way[i][1] + side[i][1] * aside) * TILE, out * TILE, i * 0.1, aside * TILE]; }), [d, h] = [profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]];
      // Each strip looks out of the wall, a steep one away from where it is higher.
      const p = g.getAttribute('position'), normals = new Float32Array(p.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { const s = side[i % (n + 1)], l = Math.hypot(s[0], s[1]); v.set(((this.over ? -1 : 1) * s[0] * -h) / l, (s[1] * -h) / l, Math.abs(d) + 1e-3).multiplyScalar(d < 0 ? 1 : 1); if (d < 0) { v.x *= -1; v.y *= -1; } v.normalize().toArray(normals, i * 3); }
      g.setAttribute('normal', new THREE.BufferAttribute(normals, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      this.clay.push(facing(g));
    }
    return this;
  }
  /** A rim round (x, y) from one angle to another, degrees; within it the clay is scorched brown. */
  ring(x: number, y: number, r: number, from = 0, to = 360, rim = 0.24) {
    const n = Math.max(6, Math.round(((to - from) / 360) * 10 * (1 + r))), way = Array.from({ length: n + 1 }, (_, i): Spot => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
    // Going against the clock, inwards is to the left.
    return this.pull(way, [[0, 0.01, EDGE], [0, OUT, EDGE], [rim, OUT, CLAY], [rim + 0.07, 0.03, SHADE], [rim + Math.min(0.55, r * 0.4), 0.012, CLAY]], to - from === 360);
  }
  /** A ball pressed into the wall; \`cut\`: one quarter of it is hollow, counted against the clock from the upper right one. */
  ball(x: number, y: number, r: number, cut = -1) {
    for (let q = 0; q < 4; q++) { const s = q === cut ? -0.15 : 1; this.put(4, 3, (i, j) => { const a = ((q + i / 4) * Math.PI) / 2, t = (j / 3) * Math.PI * 0.5, k = Math.cos(t); return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, 0.02 + Math.max(-0.02, Math.sin(t) * r * 0.5 * s), q === cut ? between(SHADE, CLAY, 0.25 + 0.55 * (j / 3)) : between(between(CLAY, SHADE, 0.75), CLAY, (j / 3) * 1.3 + Math.sin(a) * 0.25)]; }); }
    return this.pull(Array.from({ length: 17 }, (_, i): Spot => { const a = (i / 16) * Math.PI * 2; return [x + Math.cos(a) * r * 1.13, y + Math.sin(a) * r * 1.13]; }), [[0, 0.008, CLAY], [r * 0.13, 0.01, between(CLAY, SHADE, 0.7)]], true);
  }
  /** Frames one within another, \`deep\` of them; each rim stands out, and inwards it is scorched. */
  frame(x0: number, y0: number, x1: number, y1: number, deep = 1) {
    for (let k = 0; k < deep; k++) { const d = k * 0.5, [a, b, c, e] = [x0 + d, y0 + d, x1 - d, y1 - d]; this.pull([[a, b], [c, b], [c, e], [a, e], [a, b]], [[0, 0.01, EDGE], [0, OUT * (1.15 - k * 0.2), EDGE], [0.24, OUT * (1.15 - k * 0.2), CLAY], [0.3, 0.03, SHADE], [0.5, 0.012, between(CLAY, SHADE, 0.12)]], true); }
    return this;
  }
  /** A band of four ridges from corner to corner. */
  zigzag(...way: Spot[]) {
    for (const k of [-1.5, -0.5, 0.5, 1.5]) this.pull(way, [[k * 0.235 - 0.085, 0.012, SHADE], [k * 0.235 - 0.03, 0.1, between(CLAY, SHADE, 0.35)], [k * 0.235 + 0.05, 0.1, between(CLAY, SHADE, 0.15)], [k * 0.235 + 0.11, 0.012, SHADE]]);
    return this;
  }
  /** A pointed arch over a doorway. */
  arch(x0: number, x1: number, y0: number, y1: number, rim = 0.2) {
    const m = (x0 + x1) / 2, half = (x1 - x0) / 2, spring = y1 - half * 1.25, bow = Array.from({ length: 7 }, (_, i): Spot => { const t = i / 6; return [m + half * Math.cos((t * Math.PI) / 2) ** 0.85, spring + (y1 - spring) * (0.72 * Math.sin((t * Math.PI) / 2) + 0.28 * t)]; });
    return this.pull([[x1, y0], ...bow, ...[...bow].reverse().slice(1).map(([x, y]): Spot => [2 * m - x, y]), [x0, y0]], [[0, 0.01, EDGE], [0, OUT, EDGE], [rim, OUT, CLAY], [rim + 0.06, 0.03, SHADE], [rim + 0.34, 0.012, CLAY]]);
  }
  /** Rungs one over another between two posts. */
  ladder(x0: number, x1: number, y0: number, y1: number) { for (let y = y0; y < y1 - 0.2; y += 0.42) this.put(1, 3, (i, j) => [i ? x1 : x0, y + [0, 0.02, 0.24, 0.3][j], [0.012, 0.11, 0.11, 0.012][j], [SHADE, CLAY, CLAY, SHADE][j]]); return this; }
}

const mix = (...kinds: Kind[]) => (x: number, y: number): Kind => kinds[(x * 7 + y * 5 + ((x * y) % 3)) % kinds.length];
const reeds = mix('reeds', 'steps', 'reeds', 'reeds', 'steps'), boxes = (x: number, y: number): Kind => ((x + y) % 2 ? 'cubesB' : 'cubesA');
/** Scenes: how long each is, and what stands in it. */
const SCENES: [wide: number, build: (w: Wall) => void][] = [
  // Towers and a flight of gulls.
  [12, w => { w.field(0, 6, 4, 8, mix('gulls', 'plain', 'stars')).field(0, 1, 3, 3, boxes).field(6, 0, 9, 1, reeds).field(9, 5, 12, 8, reeds); w.zigzag([0, 5], [2, 7], [5, 4], [7, 6]).ring(3, 0, 2, 0, 180).ball(4.5, 7.5, 0.36).ball(5.5, 7.5, 0.36).frame(5, 0, 9, 3, 1).frame(8, 0, 11, 8, 2).ladder(9.02, 9.98, 0.9, 7).ball(3, 0.02, 0.9, 2); }],
  // The great wheel over the city.
  [13, w => { w.field(0, 4, 3, 8, reeds).field(9, 0, 13, 3, reeds).field(5, 3, 7, 5, 'roots').field(10, 5, 13, 8, mix('reeds', 'plain', 'steps')); w.ring(6, 4, 3.5, 20, 250).frame(4, 2, 8, 6, 2).frame(7, 1, 10, 4, 2).ball(8.5, 2.5, 0.38).ball(1.5, 2.5, 0.72, 3).zigzag([0, 1], [2, 3], [4, 1]).ring(11.5, 3.5, 1.5, 0, 180).ball(9.5, 7.5, 0.36); }],
  // Gateways of an old street.
  [14, w => { w.field(5, 2, 9, 5, (x, y) => ((x + y) % 2 ? 'rope' : 'plain')).field(1, 0, 2, 2, reeds).field(11, 6, 14, 8, mix('woven', 'facets', 'woven')).field(12, 0, 14, 4, mix('woven', 'woven', 'facets')); w.frame(0, 0, 3, 4, 2).frame(3, 3, 7, 8, 2).arch(4, 6, 3.5, 6.6).frame(5, 0, 12, 1.5, 1).arch(3.2, 5.2, 0, 3).arch(8, 10, 1, 4.4).ring(9, 8, 2, 180, 360).ball(9, 7.98, 0.8).ring(12, 8, 1.5, 180, 270).zigzag([7, 4], [10, 7]).ball(11.5, 4.5, 0.36).ball(12.5, 4.5, 0.36); }],
  // Leaves under the sun.
  [11, w => { w.field(0, 0, 4, 5, mix('leaves', 'leaves', 'plain', 'leaves', 'gulls')).field(4, 4, 6, 7, 'waves').field(8, 0, 11, 3, mix('stars', 'gulls', 'stars')); w.ball(5, 2, 0.85, 3).ball(1.5, 6.5, 0.85).ring(8.5, 8, 2.4, 180, 360).ring(8.5, 8, 1.3, 180, 360).zigzag([6, 3], [8, 5], [11, 2]).ball(3.5, 7.5, 0.36).ball(4.5, 7.5, 0.36).ball(6.5, 0.5, 0.36).ball(7.5, 0.5, 0.36); }],
  // The garden in a frame.
  [12, w => { w.field(2, 2, 6, 5, mix('cotton', 'vine', 'cotton')).field(0, 6, 8, 8, reeds).field(7, 0, 12, 2, boxes).field(9, 5, 11, 7, 'facets'); w.frame(1, 1, 7, 6, 2).ring(10, 6, 2, 0, 360).frame(7, 2, 9, 4, 1).ball(8, 3, 0.4).ball(0.5, 0.5, 0.36).zigzag([8, 2.6], [11.4, 6]); }],
  // Bridges over the canals.
  [13, w => { w.field(0, 0, 13, 1, mix('waves', 'waves', 'plain')).field(0, 5, 2, 8, reeds).field(6, 5, 8, 8, reeds).field(10, 3, 13, 5, 'woven'); w.ring(2, 1, 2, 0, 180).ring(6, 1, 2, 0, 180).ring(10, 1, 2, 0, 180).ring(2, 1, 1, 0, 180).ring(6, 1, 1, 0, 180).zigzag([2, 4], [4.5, 6.5], [7, 4]).frame(8, 5, 11, 8, 2).ball(9.5, 6.5, 0.42).ball(12, 6.5, 0.85, 0).ball(4.5, 4.5, 0.36); }],
  // A button as large as a cart wheel.
  [10, w => { w.field(0, 0, 2, 8, reeds).field(2, 0, 8, 1, reeds).field(8, 1, 10, 5, 'leaves'); w.ring(5, 3.5, 2.4).ball(4.3, 4.2, 0.42).ball(5.7, 4.2, 0.42).ball(4.3, 2.8, 0.42).ball(5.7, 2.8, 0.42).zigzag([2, 6], [4, 8], [7, 5], [9.5, 7.5]).ball(8.5, 0.5, 0.36).ball(9.5, 0.5, 0.36); }],
  // Fields of wheat, fields of wool.
  [12, w => { w.field(0, 0, 3, 3, 'wheat').field(3, 0, 6, 3, mix('rope', 'woven')).field(8, 2, 11, 6, mix('roots', 'vine', 'roots')).field(0, 5, 3, 8, mix('stars', 'plain', 'gulls')); w.frame(0, 0, 3, 3, 1).frame(7, 1, 12, 7, 2).ring(4.5, 5.5, 1.9).ball(4.5, 5.5, 0.8, 1).zigzag([0, 4.2], [2.2, 6.4]).ball(10.5, 7.5, 0.36).ball(11.5, 7.5, 0.36).arch(3.4, 5.6, 0, 3.2); }],
];

/** One wall so many tiles long. \`seed\`: which order of scenes. */
export function wall(long: number, seed: number) {
  const w = new Wall(), order: number[] = [];
  let now = seed * 48271;
  const dice = (n: number) => (now = (now * 16807) % 2147483647) % n;
  for (let x = 0; x < long;) {
    let pick = dice(SCENES.length);
    while (order.slice(-3).includes(pick)) pick = (pick + 1) % SCENES.length;
    const [wide, build] = SCENES[pick];
    if (x + wide > long) break;
    order.push(pick);
    w.scene(x, wide, dice(2) === 1);
    build(w);
    x += wide;
  }
  // The flat tiles, all in one shape: where on the sheet each lies.
  const [p, uv, c, index]: number[][] = [[], [], [], []], tone = new THREE.Color();
  for (let y = -1; y < 9; y++) for (let x = 0; x < long; x++) {
    const cell = w.cells.get(`${x} ${y}`) ?? { kind: 'plain', flip: false }, k = KINDS.indexOf(cell.kind), [u, v] = [k % 4, 3 - Math.floor(k / 4)], e = 0.004, n = p.length / 3, out = cell.kind === 'plain' ? 0 : 0.008;
    const h = ((Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453) % 1 + 1) % 1;
    tone.set('#ffffff').lerp(new THREE.Color(h < 0.14 ? '#f6dc9c' : h < 0.45 ? '#eee6d6' : h < 0.68 ? '#e2dace' : '#ffffff'), cell.kind === 'plain' ? 0.85 : 0.25);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push((x + a) * TILE, (y + b) * TILE, out); uv.push((u + e + (cell.flip ? 1 - a : a) * (1 - 2 * e)) / 4, (v + e + b * (1 - 2 * e)) / 4); tone.toArray(c, c.length); }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const tiles = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3)).setIndex(index);
  return { tiles, clay: w.clay };
}
