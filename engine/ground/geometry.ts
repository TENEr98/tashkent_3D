import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hoursOf } from '../hours.ts';
import { placeOf } from '../people/errands.ts';
import { closing } from '../sky/air.ts';
import { doorway } from './doorways.ts';
import { discard, write } from './handOver.ts';
import { laneCount, laneLines } from '../traffic/lanes.ts';
import { type Area, type Building, type Cell, Kind, type Mark, type Points, type Road, type Site } from '../types.ts';

/** Windows per side of the facade texture. */
export const TEXTURE_WINDOWS = 8;
/** Years are stored in a byte, counted from here; 0 means before 1986. */
export const YEAR_ZERO = 1980;
const FLOOR = 3.1;
const WINDOW = 3.2;

const WALLS: Record<Kind, string[]> = {
  [Kind.house]: ['#d9c39a', '#cda982', '#e4dac6', '#b98362', '#d5cfc4', '#c9b48e', '#a9744f', '#e0c7a6', '#bdb6a8'],
  [Kind.block]: ['#e2d3b3', '#d8bf94', '#cfa98c', '#c9cfd0', '#e6dfd0', '#d3d4c5', '#d9b79b', '#c7bfb2', '#e3cb95'],
  [Kind.public]: ['#efe6d3', '#e2cfa6', '#d5dadb', '#dcc0a0', '#ebe0c6'],
  [Kind.tower]: ['#a9c6d2', '#c2d3d8', '#93b6c6', '#d3dbd9', '#b4c8c4'],
};
const ROOFS: Record<Kind, string[]> = {
  [Kind.house]: ['#8d857b', '#a09689', '#7c5145', '#8f6350', '#63756b', '#66788a', '#77695d', '#9d8a74', '#6f6c69'],
  [Kind.block]: ['#85817b', '#97918a', '#757370'],
  [Kind.public]: ['#918d86', '#83888b', '#93806e'],
  [Kind.tower]: ['#7d8a8f', '#8d979a'],
};
const WHITE = new Color('#fff');
const PATCH = ['#3d3b39', '#57534f', '#2f2f30'].map(css => new Color(css));

/** What a roof is covered with: by the kind of the house and the year it came up. */
const COVERS = {
  /** Roofing felt of the five-storey blocks, patched over the years. */
  felt: ['#6f6b66', '#7a756e', '#63615e'],
  slate: ['#9b9a93', '#8a8a85', '#a6a39a'],
  /** Profiled sheet of private houses. */
  sheet: ['#7c5145', '#8f6350', '#63756b', '#66788a'],
  metal: ['#9aa6ab', '#b0b8ba', '#71848f'],
} as const;
export function coverOf(b: Building, hash = hashOf(b)): keyof typeof COVERS | null {
  if ((b.y ?? 0) >= 2005 && b.k !== Kind.tower) return 'metal';
  if (b.k === Kind.house) return (hash >> 4) % 2 ? 'slate' : 'sheet';
  return b.k === Kind.block ? 'felt' : null;
}
const roofColour = (b: Building, hash: number) => {
  const cover = coverOf(b, hash);
  const list = cover ? COVERS[cover] : ROOFS[b.k];
  return list[(hash >> 2) % list.length];
};
/** Where the map draws two buildings over each other, equal roofs would flicker: they differ by centimetres. */
export const roofTop = (b: Building, hash = hashOf(b)) => (b.h - (b.r ?? 0)) / 10 + (hash % 9) * 0.015;
export const isHipped = (b: Building, outer: Vector2[], holes: Vector2[][]) => !b.rs && b.k === Kind.house && outer.length === 4 && !holes.length && ringArea(b.p) !== 0;
const colours = new Map<string, Color>();
function colour(css: string, mapped?: string) {
  const key = mapped ?? css;
  let c = colours.get(key);
  // Mapped colours are names such as "red": mute them, real paint is never that pure.
  if (!c) colours.set(key, (c = mapped ? new Color(mapped).lerp(new Color('#8d857a'), 0.55) : new Color(css)));
  return c;
}

const ringArea = (p: Points) => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return sum / 2;
};
/** Metres, wound so that walls face away from the solid: positive area outside, negative for holes. */
export function wind(p: Points, hole: boolean): Vector2[] {
  const ring: Vector2[] = [];
  for (let i = 0; i < p.length; i += 2) ring.push(new Vector2(p[i] / 10, p[i + 1] / 10));
  return ringArea(p) > 0 === hole ? ring.reverse() : ring;
}

export type V3 = readonly [number, number, number];
const NOWHERE = [0, 0, 0, 0, 0, 0];

/**
 * Numbers one after another, as the video card will have them. An ordinary list is copied over each time it outgrows its room, and all the copies lie
 * about until somebody tidies up: a square of the city left fifty megabytes behind it.
 */
export class Row<T extends Float32Array | Int8Array | Uint8Array | Uint32Array> {
  length = 0;
  all: T;
  constructor(room: T) {
    this.all = room;
  }
  /** Makes room for so many more and says where they begin. */
  more(count: number) {
    const from = this.length, end = (this.length = from + count);
    if (end > this.all.length) {
      const wider = new (this.all.constructor as new (length: number) => T)(Math.max(end, this.all.length * 2));
      wider.set(this.all);
      discard(this.all);
      this.all = wider;
    }
    return from;
  }
  /** All of them; the row itself is not needed any more. */
  done() {
    const numbers = this.all.slice(0, this.length) as T;
    discard(this.all);
    return numbers;
  }
}

export class Mesher {
  position = new Row(new Float32Array(1152));
  normal = new Row(new Int8Array(1152));
  uv = new Row(new Float32Array(768));
  color = new Row(new Uint8Array(1152));

  /** Called a million times for a part of the city: written out in full, for speed. */
  triangle(a: V3, b: V3, c: V3, tint: Color, uv: readonly number[] = NOWHERE, floor = -Infinity) {
    this.put(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], tint, uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], floor);
  }
  put(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, tint: Color, au = 0, av = 0, bu = 0, bv = 0, cu = 0, cv = 0, floor = -Infinity) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const x = (nx / length) * 127, y = (ny / length) * 127, z = (nz / length) * 127;
    const at = this.position.more(9), place = this.position.all;
    place[at] = ax; place[at + 1] = ay; place[at + 2] = az;
    place[at + 3] = bx; place[at + 4] = by; place[at + 5] = bz;
    place[at + 6] = cx; place[at + 7] = cy; place[at + 8] = cz;
    const from = this.uv.more(6), uv = this.uv.all;
    uv[from] = au; uv[from + 1] = av; uv[from + 2] = bu; uv[from + 3] = bv; uv[from + 4] = cu; uv[from + 5] = cv;
    this.normal.more(9);
    this.color.more(9);
    const normal = this.normal.all, color = this.color.all;
    normal[at] = normal[at + 3] = normal[at + 6] = x;
    normal[at + 1] = normal[at + 4] = normal[at + 7] = y;
    normal[at + 2] = normal[at + 5] = normal[at + 8] = z;
    // Walls darken towards the ground, where less sky reaches them.
    const la = ay === floor ? 190 : 255, lb = by === floor ? 190 : 255, lc = cy === floor ? 190 : 255, { r, g, b: blue } = tint;
    color[at] = r * la; color[at + 1] = g * la; color[at + 2] = blue * la;
    color[at + 3] = r * lb; color[at + 4] = g * lb; color[at + 5] = blue * lb;
    color[at + 6] = r * lc; color[at + 7] = g * lc; color[at + 8] = blue * lc;
  }

  /** Flat polygon facing up. */
  flat(outer: Vector2[], holes: Vector2[][], y: number, tint: Color) {
    const all = holes.length ? [outer, ...holes].flat() : outer;
    for (const face of ShapeUtils.triangulateShape(outer, holes)) {
      const a = all[face[0]], b = all[face[1]], c = all[face[2]], up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
      if (up) this.put(a.x, y, a.y, b.x, y, b.y, c.x, y, c.y, tint);
      else this.put(a.x, y, a.y, c.x, y, c.y, b.x, y, b.y, tint);
    }
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.position.done(), 3));
    g.setAttribute('normal', new BufferAttribute(this.normal.done(), 3, true));
    g.setAttribute('uv', new BufferAttribute(this.uv.done(), 2));
    g.setAttribute('color', new BufferAttribute(this.color.done(), 3, true));
    return g;
  }
}

/** `starts[i]` is the first vertex of building i, so a picked vertex leads back to its building. */
export function buildingGeometry(buildings: Building[]) {
  const facades: number[] = [];
  const mesh = new Mesher();
  const starts: number[] = [];
  for (const b of buildings) {
    starts.push(mesh.position.length / 3);
    const outer = wind(b.p, false);
    const holes = (b.o ?? []).map(o => wind(o, true));
    const hash = hashOf(b);
    const wall = colour(WALLS[b.k][hash % WALLS[b.k].length], b.c);
    const roof = colour(b.rs === 'dome' ? '#3f9aa8' : roofColour(b, hash), b.rc);
    const bottom = (b.m ?? 0) / 10;
    const top = roofTop(b, hash);
    const floors = Math.max(1, Math.round((top - bottom) / FLOOR)) / TEXTURE_WINDOWS;
    const shift = (hash % TEXTURE_WINDOWS) / TEXTURE_WINDOWS;

    if (top - bottom > 0.1) {
      for (const ring of [outer, ...holes]) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const c = ring[(i + 1) % ring.length];
          // First vertex of a complete, wide pair of wall triangles, for ground occlusion.
          if (ring === outer && bottom === 0 && top >= 7 && a.distanceToSquared(c) >= 20 * 20) facades.push(mesh.position.length / 3);
          const windows = Math.round(a.distanceTo(c) / WINDOW) / TEXTURE_WINDOWS;
          // A wall too short for a window samples the plain corner of the texture.
          // Whole repeats of the texture look the same but give every house and wall windows with numbers of their own.
          // Columns are counted so that every seventh, where the entrances are, is a staircase.
          const first = shift + 7 * (((hash >> 3) + i * 5) % 28) + (7 - (hash % TEXTURE_WINDOWS) + 7) % 7;
          const [u0, u1, v1] = windows && top - bottom > 2 ? [first, first + windows, floors] : [0, 0, 0];
          mesh.put(a.x, bottom, a.y, a.x, top, a.y, c.x, bottom, c.y, wall, u0, 0, u0, v1, u1, 0, bottom);
          mesh.put(c.x, bottom, c.y, a.x, top, a.y, c.x, top, c.y, wall, u1, 0, u0, v1, u1, v1, bottom);
        }
      }
    }
    if (b.w) worship(mesh, outer, top, b.w, hash);
    if (b.rs) taperedRoof(mesh, outer, top, b.h / 10, b.rs, roof);
    else if (isHipped(b, outer, holes)) hippedRoof(mesh, outer, top, roof);
    else {
      mesh.flat(outer, holes, top, roof);
      if (!b.m && top > 11) rooftop(mesh, outer, holes, top, hash, wall, roof);
    }
  }
  return { geometry: dated(mesh, buildings, starts), starts, facades };
}

/** Schools and offices empty in the evening and stand dark, told by their names; clinics may be on duty, so they are left alone. */
export function shutsAt(b: Building) {
  const place = b.u ? 'university' : b.n && b.k !== Kind.house ? placeOf(b.n) : null;
  return place === 'school' || place === 'kindergarten' || place === 'university' || place === 'work' ? hoursOf(place, { weekday: 0, rest: false, month: 10 }).spans[0][1] : 0;
}

/**
 * Most schools and kindergartens are points of the map and not names of houses: the public houses with a wall within 40 m of one go dark with it.
 * `points`: x, z, hour of closing, metres; `ox`, `oz`: where the square of these houses begins. True when a house has changed.
 */
export function shutNear(geometry: BufferGeometry, starts: number[], buildings: Building[], ox: number, oz: number, points: [x: number, z: number, at: number][]) {
  const when = geometry.getAttribute('when') as BufferAttribute | undefined;
  if (!when) return false;
  let changed = false;
  const near = points.filter(([x, z]) => x > ox - 200 && x < ox + 1200 && z > oz - 200 && z < oz + 1200);
  buildings.forEach((b, i) => {
    if (b.k !== Kind.public || b.about || !near.length) return;
    // By the corners and the middles of the walls: a long school is far from its own middle.
    const school = near.find(([px, pz]) => b.p.some((_, k) => {
      if (k % 2) return false;
      const j = (k + 2) % b.p.length;
      return Math.min(Math.hypot(ox + b.p[k] / 10 - px, oz + b.p[k + 1] / 10 - pz), Math.hypot(ox + (b.p[k] + b.p[j]) / 20 - px, oz + (b.p[k + 1] + b.p[j + 1]) / 20 - pz)) < 40;
    }));
    if (!school) return;
    write(when, 1, Math.round(school[2] * 8), starts[i], starts[i + 1]);
    changed = true;
  });
  return changed;
}

/** `when` of a house: the year it was built, and the hour its windows go dark for the night, in eighths; 0 for one that somebody lives in. */
function dated(mesh: Mesher, buildings: Building[], starts: number[]) {
  const when = new BufferAttribute(new Uint8Array((mesh.position.length / 3) * 2), 2);
  buildings.forEach((b, i) => {
    const at = shutsAt(b);
    if (b.y) write(when, 0, b.y - YEAR_ZERO, starts[i], starts[i + 1]);
    if (at) write(when, 1, Math.round(at * 8), starts[i], starts[i + 1]);
  });
  return mesh.build().setAttribute('when', when);
}

export const hashOf = (b: Building) => Math.abs(b.p[0] * 31 + b.p[1] * 17 + b.p.length);
/** Columns of the facade texture that are painted as glazed balconies. */
export const LOGGIAS = [2, 5];
const tone = (css: string) => new Color(css);
const TRIM = tone('#e9e3d6');
const PLINTH = tone('#7f7a72');
const DARK = tone('#2a3238');
const PANE = tone('#4d6470');
const GATES = ['#3f6f8a', '#4c7a5e', '#7a4a34', '#8b8f91', '#5b3b2c'].map(tone);
const SHOPGLASS = tone('#3a5563');
const SHOPS = ['#b5342c', '#1f6f8f', '#2f7d4a', '#d09a2a', '#5a3f7d', '#e2e0da', '#c65a28'].map(tone);
const RAILS = ['#e8e4da', '#cfd8d6', '#d9c3a2', '#b9c4c8'].map(tone);

/** An upright box, turned by the unit vector d. */
function post(mesh: Mesher, x: number, z: number, y: number, l: number, h: number, w: number, tint: Color, d = new Vector2(1, 0)) {
  const at = (u: number, v: number, up: number): V3 => [x + d.x * u - d.y * v, y + up, z + d.y * u + d.x * v];
  const c = [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]];
  c.forEach(([u, v], i) => {
    const [p, q] = c[(i + 1) % 4];
    mesh.triangle(at(u, v, 0), at(u, v, h), at(p, q, 0), tint);
    mesh.triangle(at(p, q, 0), at(u, v, h), at(p, q, h), tint);
  });
  mesh.triangle(at(c[0][0], c[0][1], h), at(c[2][0], c[2][1], h), at(c[1][0], c[1][1], h), tint);
  mesh.triangle(at(c[0][0], c[0][1], h), at(c[3][0], c[3][1], h), at(c[2][0], c[2][1], h), tint);
}
const METAL = tone('#9aa1a5');
const DISH = tone('#e4e6e5');

/** The parapet of a flat roof, and what the roof itself is covered with: patches of tar on felt, the lines of slate or of profiled sheet. */
function roofCover(mesh: Mesher, b: Building, ring: Vector2[], hash: number) {
  const holes = (b.o ?? []).map(o => wind(o, true));
  const top = roofTop(b, hash);
  const kind = coverOf(b, hash);
  if (isHipped(b, ring, holes)) {
    const faces = hippedFaces(ring, top);
    const dark = colour(roofColour(b, hash)).clone().multiplyScalar(0.72);
    for (const [lowA, lowB, highB, highA] of faces) {
      const at = (from: V3, to: V3, t: number, up: number): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up, from[2] + (to[2] - from[2]) * t];
      const strip = (p: V3, q: V3, r: V3, t: V3) => {
        mesh.triangle(p, t, q, dark);
        mesh.triangle(q, t, r, dark);
      };
      // Slate lies in rows across the slope, profiled sheet in ribs down it.
      if (kind === 'slate') for (const t of [0.3, 0.6]) strip(at(lowA, highA, t, 0.015), at(lowB, highB, t, 0.015), at(lowB, highB, t + 0.025, 0.015), at(lowA, highA, t + 0.025, 0.015));
      else {
        const ribs = Math.floor(Math.hypot(lowB[0] - lowA[0], lowB[2] - lowA[2]) / 1.4);
        for (let i = 1; i < ribs; i++) {
          const t = i / ribs;
          strip(at(lowA, lowB, t - 0.006, 0.02), at(lowA, lowB, t + 0.006, 0.02), at(highA, highB, t + 0.006, 0.02), at(highA, highB, t - 0.006, 0.02));
        }
      }
    }
    return;
  }
  if (b.k === Kind.house) return;
  if (kind === 'felt') {
    let seed = hash + 11;
    const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const [low, high] = ring.reduce(([l, h], p) => [l.clone().min(p), h.clone().max(p)], [ring[0], ring[0]]);
    for (let n = 0; n < 7; n++) {
      const centre = new Vector2(low.x + next() * (high.x - low.x), low.y + next() * (high.y - low.y));
      const [w, h] = [0.6 + next() * 1.6, 0.4 + next()];
      const corners = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => new Vector2(centre.x + u, centre.y + v));
      if (corners.every(p => contains(ring, p) && !holes.some(o => contains(o, p)))) mesh.flat(corners, [], top + 0.012 + n * 0.001, PATCH[n % PATCH.length]);
    }
  }
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    const length = a.distanceTo(c);
    if (length > 2) post(mesh, (a.x + c.x) / 2, (a.y + c.y) / 2, top, length, 0.75, 0.22, TRIM, c.clone().sub(a).divideScalar(length));
  });
}

/** Steps, columns and a pediment before the entrance, with doors behind them. */
function portico(mesh: Mesher, b: Building) {
  const { x, z, angle, length, height } = frontOf(b);
  const width = Math.min(24, Math.max(9, length * 0.36));
  const out = new Vector2(Math.cos(angle), Math.sin(angle));
  const along = new Vector2(-out.y, out.x);
  const box = (forward: number, side: number, y: number, deep: number, h: number, wide: number, tint: Color) => post(mesh, x + out.x * forward + along.x * side, z + out.y * forward + along.y * side, y, deep, h, wide, tint, out);
  for (let i = 0; i < 5; i++) box(3.6 - i * 0.18, 0, 0, 7.4 - i * 0.72, 0.17 * (i + 1), width + 3 - i * 0.7, i % 2 ? TRIM : tone('#cfc9bd'));
  const columns = Math.max(4, Math.round(width / 3.6));
  for (let i = 0; i < columns; i++) {
    const at = out.clone().multiplyScalar(4.5).addScaledVector(along, -width / 2 + 0.6 + (i * (width - 1.2)) / (columns - 1));
    turned(mesh, x + at.x, z + at.y, 0.85, [[0.72, 0], [0.72, 0.3], [0.52, 0.45], [0.46, height - 2.6], [0.72, height - 2.2], [0.72, height - 1.95]], () => TRIM, 12);
  }
  box(2.6, 0, height - 1.1, 5.4, 1.5, width + 0.8, TRIM);
  box(2.6, 0, height + 0.4, 5.8, 0.3, width + 1.4, tone('#d6cfc0'));
  // Pediment.
  const p = (forward: number, side: number, y: number): V3 => [x + out.x * forward + along.x * side, y, z + out.y * forward + along.y * side];
  const [base, tip, half] = [height + 0.7, height + 0.7 + width * 0.13, width / 2 + 0.5];
  for (const f of [5.3, 0.1]) {
    const [l, r, t] = [p(f, -half, base), p(f, half, base), p(f, 0, tip)];
    if (f > 1) mesh.triangle(l, t, r, TRIM);
    else mesh.triangle(l, r, t, TRIM);
  }
  for (const s of [-1, 1]) {
    const [a, c, d, e] = [p(5.3, s * half, base), p(0.1, s * half, base), p(0.1, 0, tip), p(5.3, 0, tip)];
    if (s > 0) { mesh.triangle(a, d, c, PLINTH); mesh.triangle(a, e, d, PLINTH); } else { mesh.triangle(a, c, d, PLINTH); mesh.triangle(a, d, e, PLINTH); }
  }
  for (let i = -1; i <= 1; i++) box(0.12, i * 2.9, 0.85, 0.16, 3.4, 2.4, i ? PANE : DARK);
  for (const s of [-1, 1]) {
    box(8.6, s * (width / 2 + 2.4), 0, 0.12, 9, 0.12, METAL);
    box(8.6, s * (width / 2 + 2.4) + 0.95, 7.5, 0.05, 1.2, 1.8, s > 0 ? tone('#1e8fc4') : tone('#2f9a57'));
  }
}

/** Draws boxes on the wall that starts at `start` and runs along d: `at` metres along it, `y` up, sticking out by `depth` from `back`. */
function wallBox(mesh: Mesher, start: Vector2, d: Vector2) {
  return (at: number, y: number, w: number, h: number, depth: number, tint: Color, shines = 0, back = 0, until = 0) => {
    const uv = [shines, until, shines, until, shines, until];
    const p = (along: number, up: number, out: number): V3 => [start.x + d.x * along + d.y * out, up, start.y + d.y * along - d.x * out];
    const quad = (a: V3, e: V3, f: V3, g: V3) => {
      mesh.triangle(a, e, f, tint, uv);
      mesh.triangle(a, f, g, tint, uv);
    };
    const [l, r, u, o] = [at - w / 2, at + w / 2, y + h, back + depth];
    quad(p(l, y, o), p(l, u, o), p(r, u, o), p(r, y, o));
    // Paint, plates and leaflets have no sides anybody could see.
    if (depth <= 0.045) return;
    quad(p(l, u, o), p(l, u, back), p(r, u, back), p(r, u, o));
    if (y > 0) quad(p(l, y, back), p(l, y, o), p(r, y, o), p(r, y, back));
    quad(p(l, y, back), p(l, u, back), p(l, u, o), p(l, y, o));
    quad(p(r, y, o), p(r, u, o), p(r, u, back), p(r, y, back));
  };
}

/** Where the staircase doors are, numbered as people do it: from the left for somebody who faces them. */
export function doorsOf(ring: Vector2[]) {
  const doors: { from: Vector2; d: Vector2; at: number }[] = [];
  for (let i = ring.length - 1; i >= 0; i--) {
    const from = ring[i];
    const to = ring[(i + 1) % ring.length];
    const length = from.distanceTo(to);
    if (length <= 14) continue;
    const d = to.clone().sub(from).divideScalar(length);
    const windows = Math.max(1, Math.round(length / WINDOW));
    // Along a wall seen from outside, metres grow to the left.
    for (let w = windows - 1; w >= 0; w--) if (w % 7 === 3) doors.push({ from, d, at: ((w + 0.5) * length) / windows });
  }
  return doors;
}

/** Behind the front of a landmark a house has nothing of its own up to this height, metres. */
const FRONT = 6.9;
const behind = ({ fronts = [] }: Building, x: number, z: number) => fronts.some(([a, b, half]) => Math.hypot(x - a / 10, z - b / 10) < half / 10 + 0.6);

/** Things that stick out of the walls: balconies, cornices, entrances, gates; u of the uv is 1 on shop windows, 0.5 on their signs and 0.3 on the lamps over doors, v is the hour when a shop shuts. Built only for the blocks around the viewer. */
export function detailGeometry(buildings: Building[]) {
  const mesh = new Mesher();
  const starts: number[] = [];
  for (const b of buildings) {
    starts.push(mesh.position.length / 3);
    if (b.m || b.rs || b.k === Kind.tower) continue;
    const ring = wind(b.p, false);
    const hash = hashOf(b);
    const top = b.h / 10;
    const floors = Math.max(1, Math.round(top / FLOOR));
    const floor = top / floors;
    roofCover(mesh, b, ring, hash);
    if (b.u && top > 6) portico(mesh, b);
    let gate = b.k === Kind.house;
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const length = from.distanceTo(to);
      if (length < 3) return;
      const d = to.clone().sub(from).divideScalar(length);
      const box = wallBox(mesh, from, d);
      const windows = Math.max(1, Math.round(length / WINDOW));
      const step = length / windows;
      if (b.k === Kind.house) {
        box(length / 2, top - 0.18, length + 0.7, 0.18, 0.4, TRIM);
        if (gate && length > 5) {
          box(length * 0.5, 0, 2.7, 2.3, 0.1, GATES[hash % GATES.length]);
          gate = false;
        }
        return;
      }
      box(length / 2, 0, length + 0.2, 0.75, 0.1, PLINTH);
      box(length / 2, top - 0.1, length + 0.7, 0.35, 0.38, TRIM);
      for (let w = 0; w < windows; w++) {
        const at = (w + 0.5) * step;
        const column = (w + hash) % TEXTURE_WINDOWS;
        const hidden = behind(b, from.x + d.x * at, from.y + d.y * at);
        if (b.k === Kind.public) {
          if (w && w % 2 === 0) box(w * step, 0.75, 0.45, top - 0.85, 0.24, TRIM);
        } else if (LOGGIAS.includes(column)) {
          for (let f = 1; f < floors; f++) {
            const y = f * floor;
            if (hidden && y < FRONT) continue;
            const glazed = (hash + w * 7 + f * 13) % 5 > 1; // most people have closed theirs in
            box(at, y - 0.1, step * 0.86, 0.14, 1.2, TRIM);
            box(at, y + 0.04, step * 0.84, 0.95, 1.12, RAILS[(hash + w + f * 3) % RAILS.length]);
            if (glazed) {
              box(at, y + 0.99, step * 0.82, floor - 1.35, 1.08, PANE);
              for (const x of [-0.41, -0.14, 0.14, 0.41]) box(at + x * step, y + 0.99, 0.07, floor - 1.35, 0.03, TRIM, 0, 1.08);
            }
          }
        }
        // Shops on the ground floor: a sign over the window and an awning.
        if (hash % 3 === 0 && length > 14 && w % 7 !== 3 && floors > 1 && !hidden) {
          const shop = SHOPS[(hash + Math.floor(w / 2)) % SHOPS.length];
          const until = closing(hash, Math.floor(w / 2));
          box(at, 0.75, step * 0.9, 1.75, 0.06, SHOPGLASS, 1, 0, until);
          for (const x of [-0.45, 0, 0.45]) box(at + x * step, 0.75, 0.07, 1.75, 0.03, TRIM, 0, 0.06);
          box(at, 2.55, step * 0.98, 0.5, 0.2, shop, 0.5, 0, until);
          if (w % 2) box(at, 2.46, step * 0.94, 0.07, 1.15, shop);
        }
      }
    });
    if (b.k !== Kind.house) {
      const house = { hash, floors, year: b.y };
      doorsOf(ring).forEach(({ from, d, at }, n) => {
        if (behind(b, from.x + d.x * at, from.y + d.y * at)) return;
        const box = wallBox(mesh, from, d);
        for (const s of doorway(house, n + 1)) box(at + s.at, s.y, s.w, s.h, s.depth, colour(s.css), s.shines, s.from);
      });
    }
  }
  return dated(mesh, buildings, starts);
}

/** Light that falls on the pavement from doors and shop windows: x, z, 1 and a hundredth of the closing hour for shops, ... Follows the walls of detailGeometry. */
export function frontLights(buildings: Building[]) {
  const lights: number[] = [];
  for (const b of buildings) {
    if (b.m || b.rs || b.k === Kind.tower || b.k === Kind.house) continue;
    const ring = wind(b.p, false);
    const hash = hashOf(b);
    const shops = hash % 3 === 0 && Math.round(b.h / 10 / FLOOR) > 1;
    for (const { from, d, at } of doorsOf(ring)) if (!behind(b, from.x + d.x * at, from.y + d.y * at)) lights.push(from.x + d.x * at + d.y * 2, from.y + d.y * at - d.x * 2, 0);
    if (!shops) continue;
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const length = from.distanceTo(to);
      if (length <= 14) return;
      const [dx, dz] = [(to.x - from.x) / length, (to.y - from.y) / length];
      const windows = Math.max(1, Math.round(length / WINDOW));
      for (let w = 0; w < windows; w += 2) {
        if (w % 7 === 3) continue;
        const at = ((w + 0.5) * length) / windows;
        if (behind(b, from.x + dx * at, from.y + dz * at)) continue;
        lights.push(from.x + dx * at + dz * 2, from.y + dz * at - dx * 2, 1 + closing(hash, w / 2) / 100);
      }
    });
  }
  return lights;
}

/** Where one goes in: x, z of the threshold and the direction out of the house. The doors of detailGeometry, or the middle of the longest wall where it draws none. */
export function entrancesOf(b: Building): [x: number, z: number, dx: number, dz: number][] {
  const front = frontOf(b);
  const main: [number, number, number, number] = [front.x, front.z, Math.cos(front.angle), Math.sin(front.angle)];
  if (b.u) return [main];
  const ring = wind(b.p, false);
  if (b.k === Kind.house) {
    // The gate is in the middle of the first wall that is wide enough.
    const i = ring.findIndex((from, k) => from.distanceTo(ring[(k + 1) % ring.length]) > 5);
    if (i < 0) return [main];
    const [from, to] = [ring[i], ring[(i + 1) % ring.length]];
    const length = from.distanceTo(to);
    return [[(from.x + to.x) / 2, (from.y + to.y) / 2, (to.y - from.y) / length, (from.x - to.x) / length]];
  }
  const doors = doorsOf(ring).map(({ from, d, at }): typeof main => [from.x + d.x * at, from.y + d.y * at, d.y, -d.x]).filter(([x, z]) => !behind(b, x, z));
  return doors.length ? doors : [main];
}

/** Dark strip on the ground along the walls, where little sky is seen: without it houses seem to hover. */
export function footGeometry(buildings: Building[]) {
  const mesh = new Mesher();
  const starts: number[] = [];
  for (const b of buildings) {
    starts.push(mesh.position.length / 3);
    if (b.m) continue;
    const ring = wind(b.p, false);
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const length = from.distanceTo(to);
      if (length < 1) return;
      const [ox, oz] = [((to.y - from.y) / length) * 1.7, (-(to.x - from.x) / length) * 1.7];
      const [a, c, d, e]: V3[] = [[from.x, 0.03, from.y], [to.x, 0.03, to.y], [to.x + ox, 0.03, to.y + oz], [from.x + ox, 0.03, from.y + oz]];
      mesh.triangle(a, d, c, DARK, [0, 1, 0, 0, 0, 1]);
      mesh.triangle(a, e, d, DARK, [0, 1, 0, 0, 0, 0]);
    });
  }
  return dated(mesh, buildings, starts);
}

const TILE = ['#3f9fb0', '#2f86a3', '#4aa79b'].map(v => new Color(v));
const GOLD = new Color('#d8a83a');
const PALE = new Color('#efe3c8');

/** A solid of revolution given as radius, height pairs. */
function turned(mesh: Mesher, x: number, z: number, y: number, outline: [r: number, h: number][], tint: (part: number) => Color, sides = 14) {
  const at = (i: number, [r, h]: [number, number]): V3 => [x + Math.cos((i * Math.PI * 2) / sides) * r, y + h, z + Math.sin((i * Math.PI * 2) / sides) * r];
  for (let s = 0; s < outline.length - 1; s++) {
    for (let i = 0; i < sides; i++) {
      const [a, b, c, d] = [at(i, outline[s]), at(i, outline[s + 1]), at(i + 1, outline[s]), at(i + 1, outline[s + 1])];
      if (outline[s][0]) mesh.triangle(a, b, c, tint(s));
      if (outline[s + 1][0]) mesh.triangle(c, b, d, tint(s));
    }
  }
}

/** The outline tells where a mosque or church stands, not what it looks like: these are typical forms, not portraits. */
function worship(mesh: Mesher, ring: Vector2[], y: number, faith: 'mosque' | 'church', hash: number) {
  const centre = ring.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(ring.length);
  const size = Math.sqrt(Math.abs(ShapeUtils.area(ring)));
  const middle = contains(ring, centre) ? centre : ring[0].clone().lerp(centre, 0.2);
  if (faith === 'mosque') {
    const r = Math.max(1.6, Math.min(9, size * 0.24));
    const tile = TILE[hash % 3];
    turned(mesh, middle.x, middle.y, y, [[r * 0.92, 0], [r * 0.92, r * 0.55], [r * 1.02, r * 0.6], [r * 1.05, r * 0.95], [r * 0.93, r * 1.35], [r * 0.62, r * 1.75], [r * 0.25, r * 2.02], [0.09, r * 2.15], [0.09, r * 2.15 + 1.3], [0, r * 2.15 + 1.4]], i => (i < 2 ? PALE : i < 7 ? tile : GOLD), 18);
    // Minarets at the corners furthest from the middle.
    const corners = [...ring].sort((a, b) => b.distanceTo(centre) - a.distanceTo(centre));
    const first = corners[0];
    const second = corners.find(p => p.distanceTo(first) > size * 0.6);
    for (const p of size > 22 && second ? [first, second] : [first]) {
      const at = p.clone().add(p.clone().sub(centre).normalize().multiplyScalar(1.6));
      const h = Math.max(14, Math.min(38, y + size * 0.7));
      const w = 0.7 + h * 0.028;
      turned(mesh, at.x, at.y, 0, [[w * 1.25, 0], [w * 1.2, 1.5], [w, 1.7], [w * 0.8, h * 0.72], [w * 1.35, h * 0.76], [w * 1.35, h * 0.79], [w * 0.68, h * 0.79], [w * 0.68, h * 0.9], [w * 0.85, h * 0.91], [w * 0.6, h * 0.96], [0.06, h], [0.06, h + 1], [0, h + 1.1]], i => (i > 7 ? (i > 9 ? GOLD : tile) : i === 3 || i === 4 ? tile : PALE), 12);
    }
    return;
  }
  const cupola = (x: number, z: number, r: number, base: number) => {
    turned(mesh, x, z, base, [[r * 0.72, 0], [r * 0.72, r * 1.7], [r * 0.9, r * 1.8], [r * 1.06, r * 2.3], [r * 0.9, r * 2.85], [r * 0.42, r * 3.4], [0.07, r * 3.9], [0.07, r * 3.9 + 0.3], [0, r * 3.9 + 0.3]], i => (i < 2 ? PALE : GOLD));
    const top = base + r * 3.9;
    const bar = (w: number, h: number, up: number) => {
      const p: [V3, V3, V3, V3] = [[x - w, top + up, z], [x - w, top + up + h, z], [x + w, top + up + h, z], [x + w, top + up, z]];
      for (const dz of [0.05, -0.05]) {
        const [a, b, c, d] = p.map(v => [v[0], v[1], v[2] + dz] as V3);
        if (dz > 0) { mesh.triangle(a, d, c, GOLD); mesh.triangle(a, c, b, GOLD); } else { mesh.triangle(a, b, c, GOLD); mesh.triangle(a, c, d, GOLD); }
      }
    };
    bar(0.07, 1.6, 0);
    bar(0.45, 0.13, 1);
    bar(0.25, 0.1, 1.3);
  };
  const r = Math.max(1, Math.min(3.4, size * 0.13));
  cupola(middle.x, middle.y, r, y);
  if (size > 14) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = middle.clone().add(new Vector2(u, v).multiplyScalar(size * 0.27));
    if (contains(ring, p)) cupola(p.x, p.y, r * 0.55, y);
  }
}

/** Lift rooms and air conditioners along the longest wall of a flat roof: their corners, and whether it is the big one. */
export function liftRooms(ring: Vector2[], holes: Vector2[][], hash: number) {
  let longest = 0;
  const side = (i: number) => ring[i].distanceTo(ring[(i + 1) % ring.length]);
  for (let i = 1; i < ring.length; i++) if (side(i) > side(longest)) longest = i;
  const [a, b] = [ring[longest], ring[(longest + 1) % ring.length]];
  const length = a.distanceTo(b);
  const d = b.clone().sub(a).normalize();
  const inward = new Vector2(-d.y, d.x);
  const free = (p: Vector2) => contains(ring, p) && !holes.some(h => contains(h, p));
  const rooms: { corners: Vector2[]; height: number; big: boolean }[] = [];
  for (let at = 7; at < length - 6; at += 15 + (hash % 5)) {
    const big = Math.round(at) % 2 === 0;
    const [l, w, height] = big ? [2, 1.6, 2.4] : [0.9, 0.7, 1.1];
    const centre = a.clone().addScaledVector(d, at).addScaledVector(inward, 5);
    const corners = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => centre.clone().addScaledVector(d, u).addScaledVector(inward, v));
    if (corners.every(free)) rooms.push({ corners, height, big });
  }
  return rooms;
}

function rooftop(mesh: Mesher, ring: Vector2[], holes: Vector2[][], y: number, hash: number, wall: Color, roof: Color) {
  for (const { corners, height, big } of liftRooms(ring, holes, hash)) {
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4];
      mesh.triangle([p.x, y, p.y], [p.x, y + height, p.y], [q.x, y, q.y], big ? wall : WHITE, undefined, y);
      mesh.triangle([q.x, y, q.y], [p.x, y + height, p.y], [q.x, y + height, q.y], big ? wall : WHITE, undefined, y);
    });
    mesh.flat(corners, [], y + height, big ? roof : WHITE);
  }
}
export function contains(ring: Vector2[], p: Vector2) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

/** Four slopes meeting in a ridge along the long side: the usual mahalla house. Each as two points of the eave and two of the ridge. */
export function hippedFaces(ring: Vector2[], y: number): [V3, V3, V3, V3][] {
  const [a, b, c, d] = ring[0].distanceTo(ring[1]) >= ring[1].distanceTo(ring[2]) ? ring : [ring[1], ring[2], ring[3], ring[0]];
  const width = Math.min(a.distanceTo(d), b.distanceTo(c));
  const from = a.clone().add(d).multiplyScalar(0.5);
  const to = b.clone().add(c).multiplyScalar(0.5);
  const inset = Math.min(0.5, width / 2 / (from.distanceTo(to) || 1));
  const rise = y + Math.min(width * 0.28, 3);
  const p = from.clone().lerp(to, inset);
  const q = to.clone().lerp(from, inset);
  const at = (v: Vector2, h: number): V3 => [v.x, h, v.y];
  const [A, B, C, D, P, Q] = [at(a, y), at(b, y), at(c, y), at(d, y), at(p, rise), at(q, rise)];
  // The two short slopes are triangles: their ridge is one point.
  return [[A, B, Q, P], [C, D, P, Q], [B, C, Q, Q], [D, A, P, P]];
}
function hippedRoof(mesh: Mesher, ring: Vector2[], y: number, tint: Color) {
  for (const [A, B, Q, P] of hippedFaces(ring, y)) {
    mesh.triangle(A, P, B, tint);
    if (P !== Q) mesh.triangle(B, P, Q, tint);
  }
}

/** Shrinks the outline towards its centre: round for a dome, straight for a cone or pyramid. */
function taperedRoof(mesh: Mesher, ring: Vector2[], from: number, to: number, shape: 'dome' | 'cone', tint: Color) {
  const centre = ring.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(ring.length);
  const steps = shape === 'dome' ? 6 : 1;
  const at = (p: Vector2, step: number): V3 => {
    const angle = ((step / steps) * Math.PI) / 2;
    const [scale, rise] = shape === 'dome' ? [Math.cos(angle), Math.sin(angle)] : [1 - step, step];
    return [centre.x + (p.x - centre.x) * scale, from + (to - from) * rise, centre.y + (p.y - centre.y) * scale];
  };
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      mesh.triangle(at(a, s), at(a, s + 1), at(b, s), tint);
      if (s < steps - 1) mesh.triangle(at(b, s), at(a, s + 1), at(b, s + 1), tint);
    }
  }
}

export function areaGeometry(areas: Area[]) {
  const mesh = new Mesher();
  for (const a of areas) mesh.flat(wind(a.p, false), (a.o ?? []).map(o => wind(o, true)), 0, WHITE);
  const g = mesh.build();
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  // One repeat of the ground texture is 10 m; cells start at whole kilometres, so it runs on across them.
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 10, p.getZ(i) / 10);
  return g;
}

/** Six points of the curve from a to b that is drawn towards c. */
export const bend = (a: Points, c: Points, b: Points): Points =>
  [0, 1, 2, 3, 4, 5].flatMap(k => {
    const t = k / 5;
    return [0, 1].map(i => a[i] * (1 - t) ** 2 + 2 * c[i] * t * (1 - t) + b[i] * t * t);
  });

interface Strip { p: Points; from: number; to: number; y?: number | number[]; /** Metres already gone, for the pattern along the strip. */ start?: number; /** Texture coordinate at `from` and at `to`. */ across?: [number, number] }

/** A level sheet of points and the triangles between them. */
function sheet(position: Row<Float32Array>, uv: Row<Float32Array>, index: Row<Uint32Array>) {
  const g = new BufferGeometry(), normal = new Int8Array(position.length), corners = index.done();
  for (let i = 1; i < normal.length; i += 3) normal[i] = 127;
  g.setAttribute('position', new BufferAttribute(position.done(), 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3, true));
  g.setAttribute('uv', new BufferAttribute(uv.done(), 2));
  return g.setIndex(new BufferAttribute(position.length / 3 > 65_535 ? corners : Uint16Array.from(corners), 1));
}

/** Flat strips with mitred corners, `from` and `to` metres to the right of the line. v runs along it in metres, u from 0 to 1 across. */
function stripGeometry(strips: Strip[]) {
  const position = new Row(new Float32Array(384)), uv = new Row(new Float32Array(256)), index = new Row(new Uint32Array(384));
  const xs: number[] = [], ys: number[] = [], heights: number[] = [];
  for (const { p, from, to, y = 0, start = 0, across = [0, 1] } of strips) {
    xs.length = ys.length = heights.length = 0;
    for (let i = 0; i < p.length; i += 2) {
      const x = p[i] / 10, z = p[i + 1] / 10, last = xs.length - 1, dx = xs[last] - x, dz = ys[last] - z;
      if (last >= 0 && Math.sqrt(dx * dx + dz * dz) <= 0.05) continue;
      xs.push(x);
      ys.push(z);
      heights.push(typeof y === 'number' ? y : y[i / 2]);
    }
    const count = xs.length;
    if (count < 2) continue;
    let along = start;
    for (let i = 0; i < count; i++) {
      const x = xs[i], z = ys[i];
      // The way one has come, the way one goes on, and the middle between them.
      let bx = i ? x - xs[i - 1] : 0, bz = i ? z - ys[i - 1] : 0, ax = i + 1 < count ? xs[i + 1] - x : 0, az = i + 1 < count ? ys[i + 1] - z : 0;
      const came = 1 / (Math.sqrt(bx * bx + bz * bz) || 1), goes = 1 / (Math.sqrt(ax * ax + az * az) || 1);
      bx *= came; bz *= came; ax *= goes; az *= goes;
      let tx = bx + ax, tz = bz + az;
      const middle = 1 / (Math.sqrt(tx * tx + tz * tz) || 1);
      tx *= middle; tz *= middle;
      const on = ax * ax + az * az ? 1 : 0, ox = on ? ax : bx, oz = on ? az : bz;
      if (!(tx * tx + tz * tz)) [tx, tz] = [ox, oz];
      // Sharp corners would throw the miter far out: limit it.
      const miter = 1 / Math.max(0.5, tx * ox + tz * oz), base = position.length / 3;
      if (i) {
        const dx = x - xs[i - 1], dz = z - ys[i - 1];
        along += Math.sqrt(dx * dx + dz * dz);
      }
      const at = position.more(6), place = position.all, right = to * miter, left = from * miter;
      place[at] = x - tz * right; place[at + 1] = heights[i]; place[at + 2] = z + tx * right;
      place[at + 3] = x - tz * left; place[at + 4] = heights[i]; place[at + 5] = z + tx * left;
      const t = uv.more(4), places = uv.all;
      places[t] = across[1]; places[t + 1] = along; places[t + 2] = across[0]; places[t + 3] = along;
      if (!i) continue;
      const k = index.more(6), corners = index.all;
      corners[k] = base - 2; corners[k + 1] = base; corners[k + 2] = base - 1; corners[k + 3] = base - 1; corners[k + 4] = base; corners[k + 5] = base + 1;
    }
  }
  return sheet(position, uv, index);
}

export const ribbonGeometry = (lines: { p: Points; w: number }[]) => grounded(stripGeometry(lines.map(({ p, w }) => ({ p, from: -w / 20, to: w / 20 }))));

/** What is left of a line without the stretches `cuts`: [from, to, from, to, ...], metres from its start. */
export function pieces(p: Points, y: number[] | undefined, cuts: number[]) {
  const result: { p: Points; y?: number[]; start: number }[] = [];
  const free: [number, number][] = [];
  let at = 0;
  for (const [from, to] of Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[i * 2], cuts[i * 2 + 1]]).sort((a, b) => a[0] - b[0])) {
    if (from > at + 0.3) free.push([at, from]);
    at = Math.max(at, to);
  }
  free.push([at, Infinity]);
  for (const [from, to] of free) {
    const piece = { p: [] as Points, y: y && ([] as number[]), start: from };
    let walked = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      const length = Math.hypot(bx - ax, bz - az) / 10;
      const [t0, t1] = [(from - walked) / length, (to - walked) / length];
      walked += length;
      if (!length || t1 <= 0 || t0 >= 1) continue;
      for (const t of piece.p.length ? [Math.min(1, t1)] : [Math.max(0, t0), Math.min(1, t1)]) {
        piece.p.push(ax + (bx - ax) * t, az + (bz - az) * t);
        piece.y?.push(y![i / 2 - 1] + (y![i / 2] - y![i / 2 - 1]) * t);
      }
    }
    if (piece.p.length > 2) result.push(piece);
  }
  return result;
}
/** The stretches of `list` (number, from, to, ... in decimetres) that belong to line n, in metres. */
const cutsOf = (list: number[] | undefined, n: number) => (list ?? []).filter((_, i, all) => i % 3 && all[i - (i % 3)] === n).map(v => v / 10);

/** Paint lies this high above the surface of a raised or sunk road. */
const PAINT = 0.11; // DECK and a little more
/** Lane lines by the real width of each road: solid edges, a double line between directions, dashes between lanes. */
export function markingGeometry(roads: Mark[]) {
  const solid: Strip[] = [];
  const dashed: Strip[] = [];
  for (const { p, w, o, b, y, cut } of roads) {
    laneLines(w / 10, o, b).forEach((line, n) => {
      for (const piece of pieces(p, y, cutsOf(cut, n))) {
        (line.solid ? solid : dashed).push({ p: piece.p, from: line.at - 0.07, to: line.at + 0.07, start: piece.start, y: piece.y?.map(h => h / 10 + PAINT) });
      }
    });
  }
  return { solid: stripGeometry(solid), dashed: stripGeometry(dashed) };
}

/** Metres on the ground as texture coordinates: where roads overlap they show the same picture, whichever is on top. */
function grounded(g: BufferGeometry) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  return g;
}

/** Surface of the roads. The attribute `lane` tells the asphalt shader where the wheels run. */
export function roadGeometry(roads: Road[]) {
  const ribbon = stripGeometry(roads.map(({ p, w, o, y }) => {
    const lanes = laneCount(w / 10, o);
    return { p, from: -w / 20, to: w / 20, across: [o ? 0 : -lanes, lanes], y: y?.map(h => h / 10 + DECK) };
  }));
  const uv = ribbon.getAttribute('uv');
  const lane = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    lane[i * 3] = uv.getX(i);
    lane[i * 3 + 1] = uv.getY(i);
    lane[i * 3 + 2] = 1;
  }
  ribbon.setAttribute('lane', new BufferAttribute(lane, 3));
  const caps = capGeometry(roads);
  caps.setAttribute('lane', new BufferAttribute(new Float32Array(caps.getAttribute('position').count * 3), 3));
  return mergeGeometries([grounded(ribbon), caps]);
}
/** Dark stains where cars wait, on the last metres before the lines to stop at. */
export function stainGeometry(stops: number[]) {
  const strips: Strip[] = [];
  for (let i = 0; i < stops.length; i += 4) {
    const [x, z, angle, size] = stops.slice(i, i + 4);
    if (Math.abs(size) < 28) continue;
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const lanes = Math.max(1, Math.round(Math.abs(size) / 34));
    strips.push({ p: [x - dx * 220, z - dz * 220, x - dx * 3, z - dz * 3], from: -Math.abs(size) / 20, to: Math.abs(size) / 20, across: [0, lanes] });
  }
  const g = stripGeometry(strips);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, i % 4 < 2 ? 0.01 : 0.99);
  return g;
}
/** Polygons of asphalt. */
export const middleGeometry = (list: Points[]) => grounded(areaGeometry(list.map(p => ({ p, k: 'plaza' }))));

/** Round ends, so that roads flow into each other at every bend and junction. */
export function capGeometry(roads: Road[]) {
  const position = new Row(new Float32Array(1024)), uv = new Row(new Float32Array(1024)), index = new Row(new Uint32Array(1024));
  for (const { p, w, y } of roads) for (let end = 0; end < 2; end++) {
    const at = end ? p.length - 2 : 0, height = y ? y[at / 2] / 10 + DECK : 0, x = p[at] / 10, z = p[at + 1] / 10, base = position.length / 3;
    let n = position.more(17 * 3), t = uv.more(17 * 2), k = index.more(16 * 3);
    position.all[n++] = x; position.all[n++] = height; position.all[n++] = z;
    uv.all[t++] = x; uv.all[t++] = z;
    for (let i = 0; i < 16; i++) {
      const u = (Math.cos((i * Math.PI) / 8) * w) / 20, v = (Math.sin((i * Math.PI) / 8) * w) / 20;
      position.all[n++] = x + u; position.all[n++] = height; position.all[n++] = z + v;
      uv.all[t++] = x + u; uv.all[t++] = z + v;
      index.all[k++] = base; index.all[k++] = base + 1 + ((i + 1) % 16); index.all[k++] = base + 1 + i;
    }
  }
  return sheet(position, uv, index);
}

/** How far the surface of a raised road lies above its nominal height, to stay clear of the ground. */
export const DECK = 0.06;
const CONCRETE = new Color('#b7b3aa');
const RAIL = new Color('#8b9498');
const RED = new Color('#c9281f');
const SLAB = new Color('#9a968d');
const WALL = new Color('#a39f96');
const LAMP = new Color('#fff3d2');

/** Points `at` metres to the right of a line, with mitred corners. */
function beside(p: Points, at: number) {
  const g = stripGeometry([{ p, from: at, to: at }]);
  const v = g.getAttribute('position');
  return Array.from({ length: v.count / 2 }, (_, i) => [v.getX(i * 2), v.getZ(i * 2)] as const);
}
/** The line without repeated points, as stripGeometry reads it, with its heights in metres. */
function tidy(p: Points, y: number[]) {
  const line: Points = [];
  const h: number[] = [];
  for (let i = 0; i < y.length; i++) {
    if (h.length && Math.hypot(p[i * 2] - line.at(-2)!, p[i * 2 + 1] - line.at(-1)!) <= 0.5) continue;
    line.push(p[i * 2], p[i * 2 + 1]);
    h.push(y[i] / 10 + DECK);
  }
  return { line, h };
}
const CEILING = -0.75;

/** Everything of a raised or sunk road but its surface: sides, underside, parapets, columns; walls, ceilings and portals of underpasses. */
export function bridgeGeometry(roads: { p: Points; y?: number[]; w: number; c?: Road['c']; open?: (0 | 1)[]; rim?: number[]; cover?: number[] }[]) {
  const mesh = new Mesher();
  const quad = (a: V3, b: V3, c: V3, d: V3, tint: Color) => {
    mesh.triangle(a, b, c, tint);
    mesh.triangle(a, c, d, tint);
  };
  /** A band between two lines beside the road, whose heights depend on the height of the road. */
  const band = (p: Points, h: number[], [out0, up0]: [number, (h: number) => number], [out1, up1]: [number, (h: number) => number], tint: Color, there: (h: number) => boolean) => {
    const [a, b] = [beside(p, out0), beside(p, out1)];
    for (let i = 1; i < Math.min(a.length, b.length, h.length); i++) {
      if (!there(h[i - 1]) && !there(h[i])) continue;
      quad([a[i - 1][0], up0(h[i - 1]), a[i - 1][1]], [b[i - 1][0], up1(h[i - 1]), b[i - 1][1]], [b[i][0], up1(h[i]), b[i][1]], [a[i][0], up0(h[i]), a[i][1]], tint);
    }
  };
  // Low ramps stand on an earth bank, high ones on columns.
  const under = (h: number) => (h < 2.5 ? 0 : h - 1.1);
  const above = (up: number) => (h: number) => h + up;
  const at = (up: number) => () => up;
  for (const { p, y, w, c, open, rim, cover } of roads) {
    if (!y) continue;
    const half = w / 20;
    if (c === 3) {
      // A footbridge is light: a thin slab, railings one can look through, single round columns.
      const { line, h } = tidy(p, y);
      if (h.length < 2) continue;
      const up = (v: number) => v >= 0.3;
      const slab = (v: number) => Math.max(0, v - 0.35);
      const gaps = cutsOf(rim, 0);
      const free = pieces(p, y, gaps).map(piece => tidy(piece.p, piece.y!)).filter(piece => piece.h.length > 1);
      for (const s of [-1, 1]) for (const { line, h } of free) {
        band(line, h, [s * half, slab], [s * half, above(0.08)], CONCRETE, up);
        for (const r of [0.55, 1.05]) band(line, h, [s * (half - 0.08), above(r)], [s * (half - 0.08), above(r + 0.06)], RAIL, up);
      }
      band(line, h, [-half, slab], [half, slab], CONCRETE, v => v >= 0.6);
      let next = 4;
      let gone = 0;
      for (let i = 1; i < h.length; i++) {
        const [ax, az, bx, bz] = line.slice(i * 2 - 2, i * 2 + 2).map(v => v / 10);
        const length = Math.hypot(bx - ax, bz - az);
        const d = new Vector2((bx - ax) / length, (bz - az) / length);
        for (; next < gone + length; next += 2.5) {
          const t = (next - gone) / length;
          const top = h[i - 1] + (h[i] - h[i - 1]) * t;
          if (top < 0.3 || gaps.some((from, k) => k % 2 === 0 && next > from && next < gaps[k + 1])) continue;
          for (const s of [-1, 1]) post(mesh, ax + d.x * length * t - d.y * s * (half - 0.08), az + d.y * length * t + d.x * s * (half - 0.08), top, 0.05, 1.05, 0.05, RAIL, d);
          if (top > 2.6 && Math.round(next / 2.5) % 6 === 2 && !open?.[i - 1]) post(mesh, ax + d.x * length * t, az + d.y * length * t, 0, 0.45, top - 0.35, 0.45, CONCRETE, d);
        }
        gone += length;
      }
      continue;
    }
    const raised = (h: number) => h >= 0.3;
    const sunk = (h: number) => h <= -0.2;
    for (const s of [-1, 1]) {
      const o = s * half;
      for (const piece of pieces(p, y, cutsOf(rim, s < 0 ? 0 : 1))) {
        const { line, h } = tidy(piece.p, piece.y!);
        if (h.length < 2) continue;
        band(line, h, [o, under], [o, above(0.75)], CONCRETE, raised);
        band(line, h, [o - s * 0.3, above(0)], [o - s * 0.3, above(0.75)], CONCRETE, raised);
        band(line, h, [o, above(0.75)], [o - s * 0.3, above(0.75)], CONCRETE, raised);
        band(line, h, [o - s * 0.15, above(1.05)], [o - s * 0.15, above(1.15)], RAIL, raised);
        band(line, h, [o, above(0)], [o, at(0)], WALL, sunk);
      }
      if (!y.some(h => h < -2)) continue;
      for (const piece of pieces(p, y, [...cutsOf(rim, s < 0 ? 0 : 1), ...(cover ?? []).map(v => v / 10)])) {
        const { line, h } = tidy(piece.p, piece.y!);
        if (h.length < 2) continue;
        band(line, h, [o, at(0)], [o, at(0.8)], CONCRETE, sunk);
        band(line, h, [o, at(0.8)], [o + s * 0.35, at(0.8)], CONCRETE, sunk);
        band(line, h, [o + s * 0.35, at(0)], [o + s * 0.35, at(0.8)], CONCRETE, sunk);
      }
    }
    const whole = tidy(p, y);
    band(whole.line, whole.h, [-half, under], [half, under], CONCRETE, h => h >= 2.5);
    for (let part = 0; part < (cover?.length ?? 0); part += 2) {
      const [inside] = pieces(p, y, [0, cover![part] / 10, cover![part + 1] / 10, Infinity]);
      if (inside) {
        const { line, h } = tidy(inside.p, inside.y!);
        band(line, h, [-half, at(CEILING)], [half, at(CEILING)], WALL, sunk);
        // Lamps along the ceiling.
        for (const o of [-half * 0.45, half * 0.45]) band(line, h, [o - 0.12, at(CEILING - 0.05)], [o + 0.12, at(CEILING - 0.05)], LAMP, sunk);
        const [left, right] = [beside(line, -half - 0.35), beside(line, half + 0.35)];
        for (const [i, j] of [[0, 1], [left.length - 1, left.length - 2]]) {
          const [a, b] = [left[i], right[i]];
          // The portal: a beam over the mouth, half a metre thick, with a parapet for those who walk above.
          const [dx, dz] = [left[j][0] - a[0], left[j][1] - a[1]];
          const k = 0.5 / (Math.hypot(dx, dz) || 1);
          const [c, d] = [[a[0] + dx * k, a[1] + dz * k], [b[0] + dx * k, b[1] + dz * k]];
          quad([a[0], CEILING, a[1]], [a[0], 1, a[1]], [b[0], 1, b[1]], [b[0], CEILING, b[1]], CONCRETE);
          quad([a[0], 1, a[1]], [c[0], 1, c[1]], [d[0], 1, d[1]], [b[0], 1, b[1]], CONCRETE);
          quad([c[0], 0, c[1]], [c[0], 1, c[1]], [d[0], 1, d[1]], [d[0], 0, d[1]], CONCRETE);
        }
      }
    }
    let walked = 0;
    let column = 6;
    for (let i = 1; i < y.length; i++) {
      const [ax, az, bx, bz] = [p[i * 2 - 2] / 10, p[i * 2 - 1] / 10, p[i * 2] / 10, p[i * 2 + 1] / 10];
      const [ha, hb] = [y[i - 1] / 10 + DECK, y[i] / 10 + DECK];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.05) continue;
      const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
      for (; column < walked + length; column += 24) {
        const t = (column - walked) / length;
        const h = ha + (hb - ha) * t - 1.1;
        if (h < 2.2 || open?.[i - 1]) continue;
        for (const o of half > 5 ? [-half * 0.55, half * 0.55] : [0]) {
          const [x, z] = [ax + (bx - ax) * t + nx * o, az + (bz - az) * t + nz * o];
          const corner = (u: number, v: number, up: number): V3 => [x + ((bx - ax) / length) * u + nx * v, up, z + ((bz - az) / length) * u + nz * v];
          const r = 0.55;
          for (const [u0, v0, u1, v1] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) quad(corner(u0, v0, 0), corner(u0, v0, h), corner(u1, v1, h), corner(u1, v1, 0), CONCRETE);
        }
      }
      walked += length;
    }
  }
  return mesh.build();
}
/** Holes in the ground over the ramps of underpasses: where the ground must not hide what lies below. */
export function pitGeometry(roads: Road[]) {
  const strips: Strip[] = [];
  for (const { p, y, w, cover } of roads) {
    if (!y?.some(h => h < 0)) continue;
    for (const piece of pieces(p, y, (cover ?? []).map(v => v / 10))) {
      // Only as far as the road is below the street.
      let run: Points = [];
      const finish = () => {
        if (run.length > 2) strips.push({ p: run, from: -w / 20, to: w / 20 });
        run = [];
      };
      piece.y!.forEach((h, i) => (h < -1 ? run.push(piece.p[i * 2], piece.p[i * 2 + 1]) : finish()));
      finish();
    }
  }
  return stripGeometry(strips);
}

/** Wedges between roads that part: the asphalt, and the hatching painted on it. */
export function goreGeometry(gores: NonNullable<Cell['gores']>) {
  const position: number[] = [];
  const paint: number[] = [];
  const uv: number[] = [];
  for (const { p, y, h } of gores) {
    const n = p.length / 2;
    const v = (i: number, up: number): V3 => [p[i * 2] / 10, y ? y[i] / 10 + up : 0, p[i * 2 + 1] / 10];
    let along = 0;
    // Which edge is on the left decides which way the triangles face.
    const flip = (p[2] - p[0]) * (p[n * 2 - 3] - p[1]) - (p[3] - p[1]) * (p[n * 2 - 4] - p[0]) > 0;
    for (let i = 2; i < n; i += 2) {
      const step = Math.hypot(p[i * 2] - p[i * 2 - 4], p[i * 2 + 1] - p[i * 2 - 3]) / 10;
      const corners = flip ? [i - 2, i, i - 1, i - 1, i, i + 1] : [i - 2, i - 1, i, i - 1, i + 1, i];
      for (const c of corners) {
        position.push(...v(c, DECK));
        if (!h) continue;
        paint.push(...v(c, PAINT));
        uv.push(c % 2, (along + (c >= i ? step : 0)) / 3);
      }
      along += step;
    }
  }
  const flat = (list: number[]) => {
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(list.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    return g.setAttribute('uv', new BufferAttribute(new Float32Array((list.length / 3) * 2), 2));
  };
  return { surface: grounded(flat(position)), hatching: flat(paint).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)) };
}

export const deckGeometry = (roads: { p: Points; y?: number[]; w: number }[]) =>
  grounded(stripGeometry(roads.filter(r => r.y).map(({ p, y, w }) => ({ p, from: -w / 20, to: w / 20, y: y!.map(h => h / 10 + DECK) }))));

/** Worn patches, `holes` as in Cell. Two textures: potholes and manhole covers. */
export function holeGeometry(holes: number[], covers: boolean) {
  const strips: Strip[] = [];
  for (let i = 0; i < holes.length; i += 4) {
    const [x, z, angle, size] = holes.slice(i, i + 4);
    if (size < 0 !== covers) continue;
    const half = Math.abs(size) / 20;
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * half * 10, Math.sin((angle * Math.PI) / 180) * half * 10];
    strips.push({ p: [x - dx, z - dz, x + dx, z + dz], from: -half, to: half });
  }
  const g = stripGeometry(strips);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, i % 4 < 2 ? 0 : 1);
  return g;
}

export const PAVEMENT = 2.4;
export const KERB = 0.16;
/** Raised slabs with a kerb stone along the road, which lies to the left of every line. */
export function pavementGeometry(lines: Points[]) {
  const half = PAVEMENT / 2;
  // Every end comes down to the road over its last metre: a dropped kerb.
  const slabs = lines.map(line => {
    const p = [...line];
    const y = [0.02, ...Array.from({ length: line.length / 2 }, () => KERB), 0.02];
    const inward = (x: number, z: number, tx: number, tz: number) => {
      const t = Math.min(0.4, 10 / (Math.hypot(tx - x, tz - z) || 1));
      return [x + (tx - x) * t, z + (tz - z) * t];
    };
    const [first, last] = [inward(p[0], p[1], p[2], p[3]), inward(p.at(-2)!, p.at(-1)!, p.at(-4)!, p.at(-3)!)];
    return { p: [p[0], p[1], ...first, ...p.slice(2, -2), ...last, p.at(-2)!, p.at(-1)!], y };
  });
  const top = stripGeometry(slabs.map(s => ({ ...s, from: -half + 0.18, to: half })));
  const stone = stripGeometry(slabs.map(s => ({ ...s, from: -half, to: -half + 0.18 })));
  // The two upright sides: the edge vertices of a flat strip, pulled down to the road.
  const upright = (source: BufferGeometry, edge: 0 | 1) => {
    const [from, index] = [source.getAttribute('position'), source.index!];
    const position: number[] = [];
    for (let i = 0; i < index.count; i += 6) {
      const [a, b] = [index.getX(i) + edge, index.getX(i + 1) + edge];
      const [ax, az, bx, bz] = [from.getX(a), from.getZ(a), from.getX(b), from.getZ(b)];
      const [ay, by] = [from.getY(a), from.getY(b)];
      const quad = !edge ? [[ax, 0, az], [bx, 0, bz], [ax, ay, az], [ax, ay, az], [bx, 0, bz], [bx, by, bz]] : [[ax, 0, az], [ax, ay, az], [bx, 0, bz], [bx, 0, bz], [ax, ay, az], [bx, by, bz]];
      position.push(...quad.flat());
    }
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.computeVertexNormals();
    return g;
  };
  // One mesh for all the stone.
  const flatStone = stone.toNonIndexed();
  flatStone.deleteAttribute('uv');
  flatStone.deleteAttribute('normal');
  flatStone.computeVertexNormals();
  const sides = [upright(stone, 1), upright(top, 0)];
  return { top, sides, stone: mergeGeometries([flatStone, ...sides]) };
}

/** Ballast with sleepers (textured along the line) and two steel rails standing on it. */
export function railGeometry(roads: Road[]) {
  const height = (y: number[] | undefined, up: number) => (y ? y.map(h => h / 10 + DECK + up) : up);
  const strip = (from: number, to: number, up: number) => stripGeometry(roads.map(({ p, y }) => ({ p, from, to, y: height(y, up) })));
  const rail = (at: number) => [strip(at - 0.05, at + 0.05, 0.24), strip(at - 0.09, at + 0.09, 0.13)];
  return { bed: strip(-1.75, 1.75, 0.08), rails: [...rail(-0.76), ...rail(0.76)] };
}

/** The wheels of a train on the viaduct stand this high over its nominal height, metres. */
export const ON_RAILS = 0.2;
/** The rails of both tracks of the metro on its viaduct, and the concrete they are laid in. */
export function viaductRails(roads: { p: Points; y: number[] }[]) {
  const strip = (from: number, to: number, up: number) => stripGeometry(roads.map(({ p, y }) => ({ p, from, to, y: y.map(h => h / 10 + up) })));
  return [2.2, -2.2].flatMap(track => [-0.76, 0.76].flatMap(rail => [strip(track + rail - 0.035, track + rail + 0.035, ON_RAILS), strip(track + rail - 0.08, track + rail + 0.08, ON_RAILS - 0.1)]));
}

/** Pictures on the road, `arrows` as in Cell; the texture holds eight of them in two rows. */
export function arrowGeometry(arrows: number[]) {
  const strips: Strip[] = [];
  for (let i = 0; i < arrows.length; i += 4) {
    const [x, z, angle] = arrows.slice(i, i + 3);
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * 27, Math.sin((angle * Math.PI) / 180) * 27];
    strips.push({ p: [x - dx, z - dz, x + dx, z + dz], from: -1, to: 1 });
  }
  const g = stripGeometry(strips);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const kind = arrows[(i >> 2) * 4 + 3];
    uv.setXY(i, ((kind % 4) + (i % 2 ? 0.02 : 0.98)) / 4, (kind < 4 ? 0.5 : 0) + (i % 4 < 2 ? 0.005 : 0.495));
  }
  return g;
}
/** Lines to stop at, `stops` as in Cell: whole ones, and rows of dashes where one gives way. */
export function stopGeometry(stops: number[]) {
  const strips: Strip[] = [];
  for (let i = 0; i < stops.length; i += 4) {
    const [x, z, angle, size] = stops.slice(i, i + 4);
    const [dx, dz] = [-Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
    const half = Math.abs(size) / 2;
    const step = size > 0 ? half * 2 : 9;
    for (let at = -half; at < half - 2; at += step) {
      const end = size > 0 ? half : Math.min(half, at + 6);
      strips.push({ p: [x + dx * at, z + dz * at, x + dx * end, z + dz * end], from: -0.2, to: 0.2 });
    }
  }
  return stripGeometry(strips);
}

/** Asphalt between a corner and the curve that rounds it: corner, begin, end in decimetres, see Cell. `line` is paint along the curve. */
export function cornerGeometry(corners: Points) {
  const position: number[] = [];
  const line: Strip[] = [];
  for (let i = 0; i < corners.length; i += 6) {
    const [cx, cz, ax, az, bx, bz] = corners.slice(i, i + 6);
    const curve = bend([ax, az], [cx, cz], [bx, bz]);
    const flip = (ax - cx) * (bz - cz) - (az - cz) * (bx - cx) > 0;
    for (let k = 2; k < curve.length; k += 2) {
      const [a, b] = [curve.slice(k - 2, k), curve.slice(k, k + 2)];
      position.push(...[[cx, cz], ...(flip ? [b, a] : [a, b])].flatMap(([x, z]) => [x / 10, 0, z / 10]));
    }
    line.push({ p: curve, from: -0.07, to: 0.07 });
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return { surface: grounded(g), line: stripGeometry(line) };
}

const upward = (list: number[]) => {
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
  g.computeVertexNormals();
  return g;
};
/** Kerb stones on both sides of a strip 0.56 m wide. */
export function kerbGeometry(lines: Points[], height = 0.17) {
  const top = stripGeometry(lines.map(p => ({ p, from: -0.28, to: 0.28, y: height }))).toNonIndexed();
  top.deleteAttribute('uv');
  top.deleteAttribute('normal');
  top.computeVertexNormals();
  const sides: number[] = [];
  for (const p of lines) {
    const [l, r] = [beside(p, -0.28), beside(p, 0.28)];
    for (let i = 1; i < l.length; i++) for (const [side, s] of [[r, 1], [l, -1]] as const) {
      const [a, b] = [side[i - 1], side[i]];
      const [c, d, e, f] = [[a[0], 0, a[1]], [b[0], 0, b[1]], [a[0], height, a[1]], [b[0], height, b[1]]];
      sides.push(...(s > 0 ? [c, d, e, e, d, f] : [c, e, d, e, f, d]).flat());
    }
  }
  return mergeGeometries([top, upward(sides)]);
}
/** Upright panels along lines; `period` metres to one repeat of the texture. */
export function panelGeometry(lines: Points[], bottom: number, top: number, period: number) {
  const mesh: number[] = [];
  const uv: number[] = [];
  for (const p of lines) {
    let along = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10];
      const length = Math.hypot(bx - ax, bz - az);
      mesh.push(ax, bottom, az, bx, bottom, bz, ax, top, az, ax, top, az, bx, bottom, bz, bx, top, bz);
      const [u, v] = [along / period, (along + length) / period];
      uv.push(u, 0, v, 0, u, 1, u, 1, v, 0, v, 1);
      along += length;
    }
  }
  return upward(mesh).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
}
/** Parapets of level bridges over water: a low wall with a railing on it and a pillar at each end. */
export function spanGeometry(lines: Points[]) {
  const mesh = new Mesher();
  for (const p of lines) {
    const count = p.length / 2;
    for (let i = 1; i < count; i++) {
      const [ax, az, bx, bz] = p.slice(i * 2 - 2, i * 2 + 2).map(v => v / 10);
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.05) continue;
      const d = new Vector2((bx - ax) / length, (bz - az) / length);
      const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
      post(mesh, x, z, 0, length, 0.45, 0.35, CONCRETE, d);
      post(mesh, x, z, 0.95, length, 0.12, 0.14, RAIL, d);
      for (let at = 1; at < length; at += 2) post(mesh, ax + d.x * at, az + d.y * at, 0.45, 0.1, 0.5, 0.1, RAIL, d);
      if (i === 1) post(mesh, ax, az, 0, 0.6, 1.3, 0.6, CONCRETE, d);
      if (i === count - 1) post(mesh, bx, bz, 0, 0.6, 1.3, 0.6, CONCRETE, d);
    }
  }
  return mesh.build();
}
/** Where a railway crosses a street: slabs level with the rails, and barriers standing open on the right of both approaches. */
export function trackGeometry(tracks: number[]) {
  const mesh = new Mesher();
  for (let i = 0; i < tracks.length; i += 6) {
    const [x, z, rail, width, road, barriers] = tracks.slice(i, i + 6);
    const along = new Vector2(Math.cos((rail * Math.PI) / 180), Math.sin((rail * Math.PI) / 180));
    for (const [out, w] of [[0, 1.36], [-1.4, 1], [1.4, 1]]) post(mesh, x / 10 - along.y * out, z / 10 + along.x * out, 0, width / 10 + 1, 0.2, w, SLAB, along);
    for (const turn of [0, 180]) {
      if (!(barriers & (turn ? 2 : 1))) continue;
      const a = ((road + turn) * Math.PI) / 180;
      const d = new Vector2(Math.cos(a), Math.sin(a));
      const cross = Math.max(0.35, Math.abs(d.x * along.y - d.y * along.x));
      const half = (width / 20) * cross + 0.8;
      const [px, pz] = [x / 10 - d.x * 5 - d.y * half, z / 10 - d.y * 5 + d.x * half];
      post(mesh, px, pz, 0, 0.5, 1.1, 0.4, DARK, d);
      // The raised arm, white and red by turns.
      for (let k = 0; k < 6; k++) post(mesh, px, pz, 1.1 + k * 0.7, 0.12, 0.7, 0.12, k % 2 ? WHITE : RED, d);
    }
  }
  return mesh.build();
}
/** Repair of a collapsed road: barriers with lamps around it and cones before it. */
export function worksGeometry(works: number[]) {
  const mesh = new Mesher();
  for (let i = 0; i < works.length; i += 3) {
    const [x, z] = [works[i] / 10, works[i + 1] / 10];
    const a = (works[i + 2] * Math.PI) / 180;
    const [d, n] = [new Vector2(Math.cos(a), Math.sin(a)), new Vector2(-Math.sin(a), Math.cos(a))];
    const at = (u: number, v: number): [number, number] => [x + d.x * u + n.x * v, z + d.y * u + n.y * v];
    for (const [u, v, dir] of [[-4.5, 0, n], [4.5, 0, n], [0, -3.4, d], [0, 3.4, d]] as const) {
      for (const shift of [-1.6, 0, 1.6]) {
        const [px, pz] = dir === n ? at(u, v + shift) : at(u + shift * 1.6, v);
        for (let k = 0; k < 4; k++) post(mesh, px + dir.x * (k * 0.35 - 0.53), pz + dir.y * (k * 0.35 - 0.53), 0.65, 0.35, 0.3, 0.05, k % 2 ? WHITE : RED, dir);
        for (const e of [-0.6, 0.6]) post(mesh, px + dir.x * e, pz + dir.y * e, 0, 0.06, 0.95, 0.4, RAIL, dir);
      }
    }
    for (let k = 0; k < 6; k++) turned(mesh, ...at(-7 - k * 2.4, 2.8 - k * 1.1), 0, [[0.2, 0.04], [0.15, 0.04], [0.11, 0.3], [0.09, 0.45], [0.03, 0.7], [0, 0.7]], part => (part === 3 ? WHITE : RED), 7);
  }
  return mesh.build();
}
/** Road signs of a cell, `signs` as in Cell: the posts with the backs of the plates, and the faces cut out of one texture. */
export function signGeometry(signs: number[]) {
  const mesh = new Mesher();
  const face: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < signs.length; i += 4) {
    const [kind, sx, sz, angle] = signs.slice(i, i + 4);
    const [x, z] = [sx / 10, sz / 10];
    const a = (angle * Math.PI) / 180;
    const [d, n] = [new Vector2(Math.cos(a), Math.sin(a)), new Vector2(-Math.sin(a), Math.cos(a))];
    post(mesh, x, z, 0, 0.07, 2.95, 0.07, RAIL, d);
    // The face looks back at the driver: his left is -n.
    const corner = (v: number, up: number) => [x - d.x * 0.06 + n.x * v, 2.62 + up, z - d.y * 0.06 + n.y * v];
    const [tl, tr, bl, br] = [corner(-0.38, 0.38), corner(0.38, 0.38), corner(-0.38, -0.38), corner(0.38, -0.38)];
    face.push(...bl, ...br, ...tl, ...tl, ...br, ...tr);
    const [u, v] = [(kind % 4) / 4, 1 - Math.floor(kind / 4) / 4];
    uv.push(u, v - 0.25, u + 0.25, v - 0.25, u, v, u, v, u + 0.25, v - 0.25, u + 0.25, v);
  }
  return { posts: mesh.build(), faces: upward(face).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)) };
}
/** Direction boards on a post with an arm over the road, `rows` of them in one texture, one below the other. */
export function boardGeometry(boards: { x: number; z: number; a: number }[]) {
  const mesh = new Mesher();
  const face: number[] = [];
  const uv: number[] = [];
  boards.forEach(({ x: bx, z: bz, a: angle }, i) => {
    const [x, z] = [bx / 10, bz / 10];
    const a = (angle * Math.PI) / 180;
    const [d, n] = [new Vector2(Math.cos(a), Math.sin(a)), new Vector2(-Math.sin(a), Math.cos(a))];
    post(mesh, x, z, 0, 0.24, 7.6, 0.24, RAIL, d);
    post(mesh, x - n.x * 3, z - n.y * 3, 7.3, 0.16, 0.16, 6.2, RAIL, d);
    post(mesh, x - n.x * 3.6, z - n.y * 3.6, 5.6, 0.06, 2.1, 4.6, RAIL, d);
    const corner = (v: number, up: number) => [x - d.x * 0.05 - n.x * (3.6 - v), 5.6 + up, z - d.y * 0.05 - n.y * (3.6 - v)];
    const [tl, tr, bl, br] = [corner(-2.3, 2.1), corner(2.3, 2.1), corner(-2.3, 0), corner(2.3, 0)];
    face.push(...bl, ...br, ...tl, ...tl, ...br, ...tr);
    const [top, bottom] = [1 - i / boards.length, 1 - (i + 1) / boards.length];
    uv.push(0, bottom, 1, bottom, 0, top, 0, top, 1, bottom, 1, top);
  });
  return { posts: mesh.build(), faces: upward(face).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)) };
}

/** Kerbed strip of an avenue and, standing on it, panels for the fence texture. */
export const fenceGeometry = (lines: Points[]) => ({ kerb: kerbGeometry(lines), panels: panelGeometry(lines, 0.17, 1.2, 2) });

/** Where the front entrance of a university stands: the middle of its longest wall. */
export function frontOf(b: Building) {
  const ring = wind(b.p, false);
  let best = { length: 0, x: 0, z: 0, angle: 0 };
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    const length = a.distanceTo(c);
    // Outward is to the right of the wall, as everywhere in this file.
    if (length > best.length) best = { length, x: (a.x + c.x) / 2, z: (a.y + c.y) / 2, angle: Math.atan2(-(c.x - a.x), c.y - a.y) };
  });
  return { ...best, height: Math.min(b.h / 10 - 0.6, 10.5) };
}

/** Zebra stripes: `crossings` is x, z, road direction, road width, ... as in Cell. */
export function crossingGeometry(crossings: number[]) {
  const stripes: Strip[] = [];
  for (let i = 0; i < crossings.length; i += 4) {
    const [x, z, angle, width] = crossings.slice(i, i + 4);
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * 20, Math.sin((angle * Math.PI) / 180) * 20]; // 2 m each way
    for (let at = -width / 20 + 0.4; at + 0.5 < width / 20; at += 1) stripes.push({ p: [x - dx, z - dz, x + dx, z + dz], from: at, to: at + 0.5 });
  }
  return stripGeometry(stripes);
}

/** A fixed snapshot of calendar progress. Show unregistered sites half built. */
export function siteFloors({ floors, done }: Site) {
  return Math.min(floors, Math.max(done === 0 ? 0 : 1, Math.round(floors * (done ?? 0.5))));
}

/** Fences and unfinished frames. Vertex offsets identify the site when picked. */
export function siteGeometry(sites: Site[]) {
  const mesh = new Mesher();
  const starts: number[] = [];
  const slab = new Color('#b3aea4');
  const column = new Color('#9d988e');
  const fence = new Color('#3f7fae');
  const brick = new Color('#b5674a');
  for (const site of sites) {
    starts.push(mesh.position.length / 3);
    const floors = siteFloors(site);
    const { p } = site;
    const ring = wind(p, false);
    const centre = ring.reduce((sum, q) => sum.add(q), new Vector2()).divideScalar(ring.length);
    const inner = ring.map(q => q.clone().lerp(centre, 0.05));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [u, v] = [a, b].map(q => q.clone().add(q.clone().sub(centre).normalize().multiplyScalar(3)));
      const length = u.distanceTo(v);
      if (length > 1) post(mesh, (u.x + v.x) / 2, (u.y + v.y) / 2, 0, length, 2, 0.08, fence, v.clone().sub(u).divideScalar(length));
    });
    for (let f = 0; f < floors; f++) {
      const y = f * 3.2;
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const [c, d] = [inner[i], inner[(i + 1) % ring.length]];
        const length = c.distanceTo(d);
        for (let at = 0; at < length; at += Math.max(5.5, length / 7)) post(mesh, c.x + ((d.x - c.x) * at) / length, c.y + ((d.y - c.y) * at) / length, y, 0.45, 2.95, 0.45, column);
        // Edge of the slab.
        mesh.triangle([a.x, y + 2.95, a.y], [a.x, y + 3.2, a.y], [b.x, y + 2.95, b.y], slab);
        mesh.triangle([b.x, y + 2.95, b.y], [a.x, y + 3.2, a.y], [b.x, y + 3.2, b.y], slab);
      });
      mesh.flat(ring, [], y + 3.2, slab);
      // Masonry follows the frame three floors behind.
      if (f + 3 >= floors) continue;
      ring.forEach((_, i) => {
        const [c, d] = [inner[i], inner[(i + 1) % ring.length]];
        const length = c.distanceTo(d);
        if (length > 2) post(mesh, (c.x + d.x) / 2, (c.y + d.y) / 2, y, length, 1.3 + ((i + f) % 2) * 1.6, 0.25, brick, d.clone().sub(c).divideScalar(length));
      });
    }
  }
  return { geometry: mesh.build(), starts };
}
