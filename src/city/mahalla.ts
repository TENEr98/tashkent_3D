// Walls and gates of the private-house streets (mahallas). Where the plots really end is not in any open data: the yards are made up.
// Metres from the corner of the cell. Along a -> b the road is on the side (dz, -dx) and the yard on (-dz, dx).
import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Matrix4, type Material } from 'three';
import { figures } from './doorways.ts';
import { Mesher, type V3 } from './geometry.ts';
import { hash } from './kit.ts';
import { CELL, cellOrigin, Kind, type Cell, type Points, type Road } from './types.ts';

/** A yard along a street: the line of its wall, metres from the corner of the cell. */
export interface Lot {
  ax: number; az: number; bx: number; bz: number;
  /** Height, m. */
  h: number;
  /** Kind of wall 0–5 and its shade 0..1. */
  look: number; tint: number;
  /** at: middle of the gate, metres from a. A wicket of odd looks stands beside it, on the side of b. Width 0: a stretch of wall with no gate. */
  gate: { at: number; width: number; height: number; look: number; roof: boolean; vine: boolean; bench: boolean; number: number };
  /** How far the wall turns into the yard at a and at b, metres. */
  turn?: [a: number, b: number];
}

export const WICKET = 1.1;
/** The stretch of the wall that the gate takes, metres from a. No gate when its width is 0. */
export const opening = ({ gate: { at, width, look } }: Lot): [number, number] => [at - width / 2, at + width / 2 + (width && look % 2 ? WICKET : 0)];

/** The walls of a lot with its turns, without the gate: what a walker cannot pass. */
export function walls(list: Lot[]) {
  const out: [ax: number, az: number, bx: number, bz: number][] = [];
  for (const lot of list) {
    const { ax, az, bx, bz, turn } = lot;
    const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
    const piece = (from: number, to: number) => to - from > 0.05 && out.push([ax + dx * from, az + dz * from, ax + dx * to, az + dz * to]);
    const [from, to] = opening(lot);
    if (lot.gate.width) {
      piece(0, from);
      piece(to, size);
    } else piece(0, size);
    if (turn?.[0]) out.push([ax - dz * turn[0], az + dx * turn[0], ax, az]);
    if (turn?.[1]) out.push([bx, bz, bx - dz * turn[1], bz + dx * turn[1]]);
  }
  return out;
}

// ---------- where the yards are ----------

/** Something a wall must keep away from: a closed outline (house, pond) or a line with a reach to both sides. */
interface Thing { p: number[]; what: 'house' | 'other' | 'water' | 'road' | 'wall'; reach: number; seen: number;
  /** Middle of the corners and the circle around it: most things are passed over by these alone. */
  x: number; z: number; r: number }
type Span = [from: number, to: number];
/** Beside a road with pavements people walk, see traffic.ts: walls stand this much further off. */
const WALKED = 1.9;
const SQUARE = 32;
/** Squares in a row, from 96 m before the cell to past its far edge. */
const ACROSS = Math.ceil(CELL / SQUARE) + 6;
const square = (v: number) => Math.max(0, Math.min(ACROSS - 1, Math.floor(v / SQUARE) + 3));

// The range of p covered so far by clip(). Kept here: a new pair per edge costs more than the arithmetic.
let low = Infinity, high = -Infinity;
/** Widens the range by the p of a segment while its q stays within lo..hi. */
function clip(p0: number, q0: number, p1: number, q1: number, lo: number, hi: number) {
  let from = 0, to = 1;
  if (q0 === q1) {
    if (q0 < lo || q0 > hi) return;
  } else {
    const s = (lo - q0) / (q1 - q0), t = (hi - q0) / (q1 - q0);
    from = Math.max(0, Math.min(s, t));
    to = Math.min(1, Math.max(s, t));
    if (from > to) return;
  }
  const a = p0 + (p1 - p0) * from, b = p0 + (p1 - p0) * to;
  low = Math.min(low, a, b);
  high = Math.max(high, a, b);
}

function subtract(spans: Span[], [from, to]: Span): Span[] {
  if (!spans.some(([a, b]) => to > a && from < b)) return spans;
  return spans.flatMap(([a, b]): Span[] => (to <= a || from >= b ? [[a, b]] : [...(from > a ? [[a, from] as Span] : []), ...(to < b ? [[to, b] as Span] : [])]));
}

/** Drops the points of a line that bend it by less than 20 cm, so that yards run straight through them. */
function straighten(p: number[]): number[] {
  if (p.length <= 4) return p;
  const [ax, az, bx, bz] = [p[0], p[1], p[p.length - 2], p[p.length - 1]];
  const size = Math.hypot(bx - ax, bz - az) || 1;
  let far = 0, at = 0;
  for (let i = 2; i < p.length - 2; i += 2) {
    const off = Math.abs((p[i] - ax) * (bz - az) - (p[i + 1] - az) * (bx - ax)) / size;
    if (off > far) [far, at] = [off, i];
  }
  return far < 0.2 ? [ax, az, bx, bz] : [...straighten(p.slice(0, at + 2)), ...straighten(p.slice(at)).slice(2)];
}

const metres = (p: Points) => p.map(v => v / 10);

/** Yards of one cell, by steps. mains: all roads that reach in from outside, see waysAround(): without them walls would cross them. */
export function* lots(cell: Cell, key: string, mains: Road[] = []): Generator<void, Lot[]> {
  const [ox, oz] = cellOrigin(key);
  const grid = Array.from({ length: ACROSS * ACROSS }, (): Thing[] => []);
  const add = (p: number[], what: Thing['what'], reach: number) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
      z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
    }
    let cx = 0, cz = 0, r = 0;
    for (let i = 0; i < p.length; i += 2) { cx += (p[i] * 2) / p.length; cz += (p[i + 1] * 2) / p.length; }
    for (let i = 0; i < p.length; i += 2) r = Math.max(r, Math.hypot(p[i] - cx, p[i + 1] - cz));
    const thing: Thing = { p, what, reach, seen: 0, x: cx, z: cz, r };
    // Nothing further than this from the cell is ever asked about.
    if (x1 < -70 || z1 < -70 || x0 > CELL + 70 || z0 > CELL + 70) return;
    for (let i = square(x0 - reach), i1 = square(x1 + reach); i <= i1; i++) {
      for (let j = square(z0 - reach), j1 = square(z1 + reach); j <= j1; j++) grid[i * ACROSS + j].push(thing);
    }
  };
  /** Whether a line comes within 70 m of the cell. */
  const here = (p: Points) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
      z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
    }
    return x1 > -700 && z1 > -700 && x0 < CELL * 10 + 700 && z0 < CELL * 10 + 700;
  };
  const line = (p: Points, what: Thing['what'], reach: number) => {
    for (let i = 2; i < p.length; i += 2) add([p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10], what, reach);
  };
  for (const b of cell.buildings) add(metres(b.p), b.k === Kind.house ? 'house' : 'other', 0);
  yield;
  for (const a of cell.areas) if (a.k === 'water') add(metres(a.p), 'water', 0);
  for (const w of cell.waterways) line(w.p, 'water', w.w / 20);
  const roads = [...cell.roads, ...mains.filter(r => here(r.p))];
  for (const r of roads) line(r.p, 'road', r.w / 20 + (r.c === 3 ? -0.5 : r.s ? WALKED : 0));
  // Raised pavements are 2.4 m wide.
  for (const p of cell.pavements) line(p, 'road', 0.7);
  yield;

  let stamp = 0;
  const near = (x0: number, z0: number, x1: number, z1: number, more: number) => {
    const found: Thing[] = [];
    stamp++;
    for (let i = square(Math.min(x0, x1) - more), i1 = square(Math.max(x0, x1) + more); i <= i1; i++) {
      for (let j = square(Math.min(z0, z1) - more), j1 = square(Math.max(z0, z1) + more); j <= j1; j++) {
        for (const t of grid[i * ACROSS + j]) if (t.seen !== stamp) { t.seen = stamp; found.push(t); }
      }
    }
    return found;
  };

  const out: Lot[] = [];
  let known = 0;
  for (const road of roads) {
    if (road.c !== 0 || road.w > 80 || road.y) continue;
    const half = road.w / 20;
    const forth = straighten(metres(road.p));
    const back: number[] = [];
    for (let i = forth.length - 2; i >= 0; i -= 2) back.push(forth[i], forth[i + 1]);
    for (const [side, p] of [forth, back].entries()) {
      let number = 1 + side, count = Math.floor(hash(road.p[0], road.p[1], side) * 12);
      let last: Lot | undefined;
      for (let i = 2; i < p.length; i += 2) {
        const [sx, sz, ex, ez] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
        const size = Math.hypot(ex - sx, ez - sz);
        if (size < 1 || Math.max(sx, ex) < -10 || Math.max(sz, ez) < -10 || Math.min(sx, ex) > CELL + 10 || Math.min(sz, ez) > CELL + 10) continue;
        const dx = (ex - sx) / size, dz = (ez - sz) / size;
        const gx = Math.round((ox + sx) * 10), gz = Math.round((oz + sz) * 10);
        /** Distance from the middle of the road into the yard. */
        const off = half + 1.2 + (road.s ? WALKED : 0) + 0.6 * hash(gx, gz, 1);
        // A point of the cell in the frame of this side of the street: u along it, v into the yard.
        const u = (x: number, z: number) => (x - sx) * dx + (z - sz) * dz;
        const v = (x: number, z: number) => (z - sz) * dx - (x - sx) * dz;
        const x = (a: number, b: number) => sx + dx * a - dz * b;
        const z = (a: number, b: number) => sz + dz * a + dx * b;

        // Where the street is one of private houses: three of them within 30 m either way, and nothing else.
        const houses: number[] = [], others: Span[] = [];
        for (const t of near(sx, sz, ex, ez, 36)) {
          if (t.what !== 'house' && t.what !== 'other') continue;
          const cu = u(t.x, t.z), cv = v(t.x, t.z);
          if (cv + t.r <= 0 || cv - t.r >= half + 30 || cu + t.r < -30 || cu - t.r > size + 30) continue;
          if (t.what === 'house') { if (cv > half && cv < half + 30) houses.push(cu); continue; }
          let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
          for (let j = 0; j < t.p.length; j += 2) {
            const a = u(t.p[j], t.p[j + 1]), b = v(t.p[j], t.p[j + 1]);
            u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b);
          }
          if (v1 > 0 && v0 < half + 30) others.push([u0 - 30, u1 + 30]);
        }
        houses.sort((a, b) => a - b);
        let free: Span[] = [];
        for (let j = 2; j < houses.length; j++) {
          const from = Math.max(0, houses[j] - 30), to = Math.min(size, houses[j - 2] + 30);
          if (to <= from) continue;
          const prev = free[free.length - 1];
          if (prev && from <= prev[1]) prev[1] = Math.max(prev[1], to);
          else free.push([from, to]);
        }
        for (const span of others) free = subtract(free, span);
        // Data of the next cell is not known here: stay a step inside this one.
        for (const [s, d] of [[sx - dz * off, dx], [sz + dx * off, dz]]) {
          if (Math.abs(d) < 1e-9) { if (s < 1 || s > CELL - 1) free = []; continue; }
          const a = (1 - s) / d, b = (CELL - 1 - s) / d;
          free = subtract(subtract(free, [-Infinity, Math.min(a, b)]), [Math.max(a, b), Infinity]);
        }
        if (!free.length) continue;

        const things = near(x(0, off), z(0, off), x(size, off), z(size, off), 12);
        /** Where a turn at an end of a wall is due: at a road, at water or by a house. */
        const ends: number[] = [];
        for (const t of things) {
          const solid = t.what === 'house' || t.what === 'other' || (t.what === 'water' && !t.reach);
          // Houses and water must not stand between the road and the gate or closer than 1.5 m behind the wall.
          const [lo, hi] = solid ? [half, off + 1.5] : t.what === 'road' ? [off, off] : [half + 0.3, off];
          const reach = solid ? 0.15 : t.what === 'road' ? t.reach + 1 : t.what === 'water' ? t.reach + 0.5 : 0.9;
          const around = t.r + (solid ? 0 : reach), cv = v(t.x, t.z), cu = u(t.x, t.z);
          if (cv + around < lo || cv - around > hi || cu + around + reach < 0 || cu - around - reach > size) continue;
          low = Infinity; high = -Infinity;
          const n = t.p.length;
          for (let j = solid ? 0 : 2, k = solid ? n - 2 : 0; j < n; k = j, j += 2) clip(u(t.p[k], t.p[k + 1]), v(t.p[k], t.p[k + 1]), u(t.p[j], t.p[j + 1]), v(t.p[j], t.p[j + 1]), lo - (solid ? 0 : reach), hi + (solid ? 0 : reach));
          if (low > high) continue;
          const from = low, to = high;
          free = subtract(free, [from - reach, to + reach]);
          if (t.what !== 'wall') ends.push(from - reach, to + reach);
        }

        /** How deep the wall may turn into the yard at u = at. */
        const turn = (at: number) => {
          if (!ends.some(e => Math.abs(e - at) < 0.01)) return 0;
          let deep = 3 + 2 * hash(gx, gz, Math.round(at * 10));
          for (const t of things) {
            const solid = t.what === 'house' || t.what === 'other' || (t.what === 'water' && !t.reach);
            const reach = solid ? 0.2 : t.what === 'road' ? t.reach + 0.9 : t.what === 'water' ? t.reach + 0.4 : 0.4;
            if (Math.abs(u(t.x, t.z) - at) > t.r + reach || v(t.x, t.z) + t.r + reach < off - 0.1 || v(t.x, t.z) - t.r - reach > off + deep + 1) continue;
            const n = t.p.length;
            low = Infinity; high = -Infinity;
            for (let j = solid ? 0 : 2, k = solid ? n - 2 : 0; j < n; k = j, j += 2) clip(v(t.p[k], t.p[k + 1]), u(t.p[k], t.p[k + 1]), v(t.p[j], t.p[j + 1]), u(t.p[j], t.p[j + 1]), at - reach, at + reach);
            // By a house just behind the line this is what brings the turn up to it.
            if (low <= high && high >= off - 0.1) deep = Math.min(deep, low - off - (solid ? 0.05 : reach));
          }
          return deep > 0.4 ? Math.round(deep * 100) / 100 : 0;
        };

        const round = (n: number) => Math.round(n * 1000) / 1000;
        const stretch = (a: number, b: number) => ({ ax: round(x(a, off)), az: round(z(a, off)), bx: round(x(b, off)), bz: round(z(b, off)) });
        for (const [from, to] of free) {
          const length = to - from;
          if (length < 7) {
            // Too short for a yard with a gate: between two houses the wall of the yard before goes on.
            if (length < 1) continue;
            const { h, look, tint } = last ?? { h: 2.3, look: Math.floor(hash(gx, gz, 2) * 6), tint: hash(gx, gz, 7) };
            out.push({ ...stretch(from, to), h, look, tint, gate: { at: 0, width: 0, height: 0, look: 0, roof: false, vine: false, bench: false, number: 0 }, turn: [turn(from), turn(to)] });
            continue;
          }
          const parts = Math.max(Math.ceil(length / 22), Math.min(Math.floor(length / 12), Math.round(length / 16)));
          const cuts = Array.from({ length: parts + 1 }, (_, j) => from + (length * j) / parts);
          const wide = length / parts;
          for (let j = 1; j < parts; j++) cuts[j] += (hash(gx, gz, 100 + j) - 0.5) * Math.max(0, Math.min(wide - 12, 22 - wide));
          for (let j = 0; j < parts; j++) {
            const [a, b] = [cuts[j], cuts[j + 1]];
            const h = (salt: number) => hash(gx + Math.round(a * 10), gz, salt);
            // Unlike the neighbour: another wall, another gate, a height at least 0.2 m off.
            const look = last ? (last.look + 1 + Math.floor(h(2) * 5)) % 6 : Math.floor(h(2) * 6);
            const gateLook = last ? (last.gate.look + 1 + Math.floor(h(3) * 7)) % 8 : Math.floor(h(3) * 8);
            let high = 2 + Math.floor(h(4) * 8) / 10;
            if (last && Math.abs(high - last.h) < 0.15) high = high < 2.35 ? high + 0.3 : high - 0.3;
            high = Math.round(high * 10) / 10;
            const width = Math.round((2.6 + 0.8 * h(5) * Math.min(1, (b - a - 5) / 2)) * 10) / 10;
            const wicket = gateLook % 2 ? WICKET : 0;
            const slack = b - a - width - wicket - 0.8;
            const at = 0.4 + width / 2 + Math.max(0, slack) * h(6);
            const turns: [number, number] = [j ? 0 : turn(from), j < parts - 1 ? 0 : turn(to)];
            const lot: Lot = {
              ...stretch(a, b), h: high, look, tint: h(7),
              gate: { at: round(at), width, height: Math.round((Math.max(2.3, high) + 0.1 + 0.3 * h(8)) * 10) / 10, look: gateLook, roof: count % 2 === 0, bench: count % 3 === 1, vine: count % 4 === 1, number },
              ...((turns[0] || turns[1]) && { turn: turns }),
            };
            out.push((last = lot));
            count++;
            number += 2;
          }
        }
        // Seen by the stretches that come after, so that no two walls cross or run double.
        for (; known < out.length; known++) {
          const lot = out[known];
          for (const w of walls([{ ...lot, gate: { ...lot.gate, width: 0 } }])) add(w, 'wall', 0.9);
        }
      }
    }
    yield;
  }
  return out;
}

/** Room a car left by a wall takes along it, and from the line of the wall to its middle; metres. */
const PARKED = 5;
const BESIDE = 1.4;

/**
 * Cars are left at the side of the street, just where the walls have come to stand: whoever is caught in one moves along it to
 * where neither a gate nor a bench is in the way, close to the wall as people do park there, or goes home if there is no room.
 * `parked` as in Cell.
 */
export function tuck(parked: number[], list: Lot[]): number[] {
  const out: number[] = [], taken = new Map<Lot, number[]>();
  for (let i = 0; i < parked.length; i += 3) {
    const x = parked[i] / 10, z = parked[i + 1] / 10;
    let place: number[] | undefined = parked.slice(i, i + 3);
    for (const lot of list) {
      const { ax, az, bx, bz, gate, turn } = lot;
      if (Math.abs(x - ax) > 28 || Math.abs(z - az) > 28) continue;
      const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
      const along = (x - ax) * dx + (z - az) * dz, out = (x - ax) * dz - (z - az) * dx;
      const deep = turn?.[along < size / 2 ? 0 : 1] ?? 0;
      // The middle of the yard is free, only its walls are not.
      const caught = Math.abs(out) < BESIDE ? along > -PARKED / 2 && along < size + PARKED / 2 : out < 0 && out > -deep - 1 && Math.min(Math.abs(along), Math.abs(along - size)) < 2.5;
      if (!caught) continue;
      const cars = taken.get(lot) ?? [];
      taken.set(lot, cars);
      const [from, to] = opening(lot), bench = gate.bench ? 1.8 : 0;
      const wishes = [[0, from - (from > 1.75 ? bench : 0)], [to + (from > 1.75 ? 0 : bench), size]]
        .filter(([a, b]) => b - a >= PARKED).map(([a, b]) => Math.max(a + PARKED / 2, Math.min(b - PARKED / 2, along)));
      const at = wishes.filter(u => cars.every(c => Math.abs(c - u) >= PARKED)).sort((a, b) => Math.abs(a - along) - Math.abs(b - along))[0];
      if (at === undefined) place = undefined;
      else {
        cars.push(at);
        const heading = (Math.atan2(dz, dx) * 180) / Math.PI;
        // It keeps looking the way it looked, as near as the wall lets it.
        const back = Math.cos(((heading - parked[i + 2]) * Math.PI) / 180) < 0;
        place = [Math.round((ax + dx * at + dz * BESIDE) * 10), Math.round((az + dz * at - dx * BESIDE) * 10), Math.round(back ? (heading > 0 ? heading - 180 : heading + 180) : heading)];
      }
      break;
    }
    if (place) out.push(...place);
  }
  return out;
}

// ---------- how they look ----------

const paints = new Map<string, Color>();
/** A colour, a little lighter or darker. */
function paint(css: string, light = 1) {
  const key = `${css} ${light.toFixed(2)}`;
  let c = paints.get(key);
  if (!c) paints.set(key, (c = new Color(css).multiplyScalar(light)));
  return c;
}

const FRONT = 1, BACK = 2, TOP = 4, ENDS = 8, UNDER = 16, ALL = 31;
/** What the material of the trims draws on a face by itself, see withYears() in scene.ts: it goes to v of the uv. */
const BRICK = 1, PLASTER = 2;
type Point = [u: number, y: number, o: number];

/** Shapes on a line: u along it from (ax, az), y up, o out of the wall towards the road. */
function draw(mesh: Mesher, ax: number, az: number, dx: number, dz: number) {
  const at = ([u, y, o]: Point): V3 => [ax + dx * u + dz * o, y, az + dz * u - dx * o];
  /** Corners counterclockwise for who looks at the face. grain: BRICK or PLASTER; less than 1, a lamp, as in detailGeometry. */
  const quad = (a: Point, b: Point, c: Point, d: Point, tint: Color, grain = 0) => {
    const uv = grain < 1 ? [grain, 0, grain, 0, grain, 0] : [0, grain, 0, grain, 0, grain];
    mesh.triangle(at(a), at(b), at(c), tint, uv, 0);
    mesh.triangle(at(a), at(c), at(d), tint, uv, 0);
  };
  const tri = (a: Point, b: Point, c: Point, tint: Color) => mesh.triangle(at(a), at(b), at(c), tint, undefined, 0);
  const box = (l: number, r: number, y: number, u: number, back: number, o: number, tint: Color, faces = FRONT | TOP | ENDS, grain = 0) => {
    if (faces & FRONT) quad([l, y, o], [l, u, o], [r, u, o], [r, y, o], tint, grain);
    if (faces & BACK) quad([r, y, back], [r, u, back], [l, u, back], [l, y, back], tint, grain);
    if (faces & TOP) quad([l, u, o], [l, u, back], [r, u, back], [r, u, o], tint, grain);
    if (faces & UNDER) quad([l, y, back], [l, y, o], [r, y, o], [r, y, back], tint, grain);
    if (faces & ENDS) {
      quad([l, y, back], [l, u, back], [l, u, o], [l, y, o], tint, grain);
      quad([r, y, o], [r, u, o], [r, u, back], [r, y, back], tint, grain);
    }
  };
  /** A patch on the face at depth o. */
  const flat = (l: number, r: number, y: number, u: number, o: number, tint: Color) => box(l, r, y, u, o, o, tint, FRONT);
  /** A two-sided coping with a ridge: half-width w, from y up by rise. */
  const ridge = (l: number, r: number, y: number, w: number, rise: number, tint: Color, ends = true) => {
    quad([l, y, w], [l, y + rise, 0], [r, y + rise, 0], [r, y, w], tint);
    quad([r, y, -w], [r, y + rise, 0], [l, y + rise, 0], [l, y, -w], tint);
    // From below the sky would show between it and the wall.
    quad([l, y, -w], [l, y, w], [r, y, w], [r, y, -w], tint);
    if (!ends) return;
    tri([l, y, -w], [l, y + rise, 0], [l, y, w], tint);
    tri([r, y, w], [r, y + rise, 0], [r, y, -w], tint);
  };
  /** A rhombus with a raised middle. */
  const rhombus = (u: number, y: number, w: number, h: number, o: number, deep: number, tint: Color) => {
    const c: Point = [u, y, o + deep], l: Point = [u - w, y, o], r: Point = [u + w, y, o], t: Point = [u, y + h, o], b: Point = [u, y - h, o];
    tri(l, c, t, tint); tri(t, c, r, tint); tri(r, c, b, tint); tri(b, c, l, tint);
  };
  /** A flat band between two heights that bend with u, as an arch does. */
  const bow = (l: number, r: number, low: (t: number) => number, high: (t: number) => number, o: number, tint: Color, pieces = 4) => {
    for (let i = 0; i < pieces; i++) {
      const s = i / pieces, t = (i + 1) / pieces, a = l + (r - l) * s, b = l + (r - l) * t;
      quad([a, low(s), o], [a, high(s), o], [b, high(t), o], [b, low(t), o], tint);
    }
  };
  return { quad, tri, box, flat, ridge, rhombus, bow };
}
type Draw = ReturnType<typeof draw>;

/** Three shades of every kind of wall; the last kind, sheet metal, is painted in four. */
const SHADES = [
  ['#c49c70', '#b58c62', '#cfab80'],
  ['#e9e5d9', '#dde3e3', '#eee4c8'],
  ['#d8b46a', '#cda65c', '#e0c183'],
  ['#b4b0a5', '#a6a49c', '#c1bbab'],
  ['#86493a', '#3f6a56', '#5f7687', '#8b9094'],
  ['#dcc49c', '#d2b4a4', '#c6c9b6'],
];

/** One stretch of wall from l to r. seed: anything that differs from wall to wall. */
function paintWall({ quad, tri, box, flat, ridge, rhombus }: Draw, l: number, r: number, h: number, look: number, shade: number, seed: number, fine: boolean) {
  const size = r - l;
  if (size < 0.05) return;
  const css = SHADES[look][Math.floor(shade * SHADES[look].length) % SHADES[look].length];
  const rnd = (i: number) => hash(seed, i, look);
  // Along the short turns into the yard posts, humps and ribs stand further apart.
  const sparse = fine ? 1 : 1.5;
  /** Equal parts of about `step` metres. */
  const parts = (step: number, each: (a: number, b: number, i: number) => void) => {
    const n = Math.max(1, Math.round(size / (step * sparse)));
    for (let i = 0; i < n; i++) each(l + (size * i) / n, l + (size * (i + 1)) / n, i);
  };
  /** Posts at both ends and between the parts. */
  const posts = (step: number, each: (u: number, i: number) => void) => {
    const n = Math.max(1, Math.round(size / (step * sparse)));
    for (let i = 0; i <= n; i++) each(Math.min(r - 0.2, Math.max(l + 0.2, l + (size * i) / n)), i);
  };
  const body = (a: number, b: number, top: number, tint: Color, from = 0) => box(a, b, from, top, -0.11, 0.11, tint, FRONT | BACK | (a === l || b === r ? ENDS : 0), look === 2 ? BRICK : PLASTER);

  if (look === 0) { // Clay: humped, patched, a rounded cap.
    parts(1.7, (a, b, i) => {
      const top = h - 0.16 + (rnd(i) - 0.5) * 0.12;
      body(a, b, top, paint(css, 0.92 + rnd(i + 40) * 0.16));
      ridge(a, b, top, 0.19, 0.17, paint(css, 0.74 + rnd(i + 80) * 0.1));
      // Where the top coat has fallen off.
      if (fine && rnd(i + 120) < 0.6) {
        const u = a + 0.3 + rnd(i + 160) * (b - a - 0.8), y = 0.55 + rnd(i + 200) * (h - 1.4);
        const corner = (du: number, dy: number, k: number): Point => [u + du * (0.6 + rnd(i + k) * 0.8), y + dy * (0.6 + rnd(i + k + 7) * 0.8), 0.113];
        const tint = paint(css, 0.86);
        tri(corner(-0.25, 0, 240), corner(0.05, -0.16, 260), corner(0.3, 0.04, 280), tint);
        tri(corner(-0.25, 0, 240), corner(0.3, 0.04, 280), corner(0, 0.2, 300), tint);
      }
    });
    box(l, r, 0, 0.3, -0.11, 0.17, paint('#8a7358'), FRONT | TOP, PLASTER);
    posts(3.6, u => box(u - 0.2, u + 0.2, 0, h - 0.3, -0.11, 0.2, paint(css, 0.88), FRONT | TOP | ENDS, PLASTER));
  } else if (look === 1) { // Whitewash under tiles.
    parts(3.5, (a, b, i) => body(a, b, h - 0.2, paint(css, 0.95 + rnd(i) * 0.07)));
    box(l, r, 0, 0.55, -0.11, 0.135, paint('#76878f'), FRONT | TOP);
    parts(0.7, (a, b, i) => ridge(a, b, h - 0.22 + (i % 2) * 0.025, 0.24, 0.2, paint('#a4513a', i % 2 ? 0.8 : 1.1), a === l || b === r));
    posts(3.5, u => box(u - 0.13, u + 0.13, 0, h - 0.2, -0.11, 0.16, paint(css, 0.9), FRONT | ENDS, PLASTER));
  } else if (look === 2) { // Yellow brick.
    body(l, r, h - 0.1, paint(css));
    box(l, r, 0, 0.45, -0.11, 0.14, paint('#a39c90'), FRONT | TOP, PLASTER);
    box(l, r, h - 0.1, h, -0.16, 0.16, paint('#9b5a3c'), ALL);
    posts(3.2, u => {
      box(u - 0.2, u + 0.2, 0, h + 0.06, -0.14, 0.17, paint(css, 0.9), FRONT | ENDS, BRICK);
      box(u - 0.24, u + 0.24, h + 0.06, h + 0.14, -0.18, 0.21, paint('#9b5a3c'), ALL);
    });
  } else if (look === 3) { // Cast concrete slabs with rhombi, between posts.
    parts(3.2, (a, b, i) => {
      const tint = paint(css, 0.94 + rnd(i) * 0.1);
      body(a, b, h - 0.08, tint);
      const light = paint(css, 1.14), dark = paint(css, 0.7);
      // The seam between the two courses of slabs, and the sunk field with three rhombi.
      flat(a, b, 0.62, 0.66, 0.113, dark);
      flat(a + 0.22, b - 0.22, h - 0.3, h - 0.24, 0.113, light);
      flat(a + 0.22, b - 0.22, 0.8, 0.86, 0.113, dark);
      const w = (b - a - 0.7) / 6;
      for (let k = 0; k < 3; k++) rhombus(a + 0.35 + w * (2 * k + 1), (h + 0.56) / 2, w * 0.92, (h - 1.4) / 2, 0.115, 0.07, light);
    });
    box(l, r, h - 0.08, h, -0.14, 0.14, paint(css, 0.8), ALL);
    posts(3.2, u => box(u - 0.09, u + 0.09, 0, h + 0.08, -0.14, 0.17, paint(css, 0.82), FRONT | TOP | ENDS, PLASTER));
  } else if (look === 4) { // Profiled sheet on steel posts.
    const n = Math.max(1, Math.round(size / (0.48 * sparse)));
    for (let i = 0; i < n; i++) {
      const a = l + (size * i) / n, c = l + (size * (i + 1)) / n, b = (a + c) / 2;
      quad([a, 0.22, 0], [a, h, 0], [b, h, 0.07], [b, 0.22, 0.07], paint(css, 1.15));
      quad([b, 0.22, 0.07], [b, h, 0.07], [c, h, 0], [c, 0.22, 0], paint(css, 0.82));
    }
    box(l, r, 0.22, h, -0.01, -0.01, paint(css, 0.7), BACK);
    box(l, r, 0, 0.22, -0.1, 0.1, paint('#8f8b82'), FRONT | BACK | TOP | ENDS);
    box(l, r, h, h + 0.05, -0.04, 0.1, paint('#4a4d50'), FRONT | TOP | ENDS | BACK);
    posts(3, u => box(u - 0.04, u + 0.04, 0, h + 0.14, -0.04, 0.11, paint('#4a4d50'), FRONT | TOP | ENDS));
  } else { // Rough stone below, plaster above.
    body(l, r, h - 0.08, paint(css), 0.85);
    body(l, r, 0.85, paint('#6f675c'));
    for (let row = 0; row < 2; row++) {
      for (let u = l, i = 0; u < r - 0.1; i++) {
        const next = Math.min(r, u + 0.55 + rnd(row * 50 + i) * 0.55);
        const top = 0.42 + row * 0.42 + (rnd(row * 60 + i) - 0.5) * 0.08;
        flat(u + 0.03, next - 0.02, row ? 0.45 : 0.03, top, 0.14, paint(['#a39a8b', '#8f8577', '#b4a48d'][i % 3], 0.9 + rnd(i) * 0.25));
        u = next;
      }
    }
    box(l, r, 0.85, 0.93, -0.14, 0.17, paint('#8f8577'), FRONT | TOP | ENDS);
    box(l, r, h - 0.08, h + 0.02, -0.17, 0.17, paint('#7c5a48'), ALL);
    posts(3.5, u => box(u - 0.17, u + 0.17, 0, h + 0.02, -0.11, 0.16, paint(css, 0.86), FRONT | ENDS, PLASTER));
  }
}

const GOLD = '#d9ae45';
const GATE_PAINT = ['#2f5c43', '#2b5f92', '#7a2c38', '#5f3e29', '#232528', '#3b7fae', '#4a7354', '#2a2a2e'];

/** The two iron leaves from l to r, H high. */
function paintLeaves(on: Draw, l: number, r: number, H: number, look: number) {
  const { box, flat, rhombus, bow } = on;
  const css = GATE_PAINT[look];
  const iron = paint(css), raised = paint(css, 1.45), sunk = paint(css, 0.6), gold = paint(GOLD);
  const middle = (l + r) / 2, arched = look === 1 || look === 6 || look === 7;
  const rise = arched ? 0.3 : 0;
  const O = 0.06;
  /** The top edge at u: the two leaves make one arch. */
  const top = (u: number) => H - rise + rise * Math.sqrt(Math.max(0, 1 - ((u - middle) / ((r - l) / 2)) ** 2));
  [[l, middle - 0.012], [middle + 0.012, r]].forEach(([a, b], leaf) => {
    const w = b - a, mid = (a + b) / 2;
    box(a, b, 0.08, H - rise, 0, O, iron, FRONT | BACK | TOP);
    if (arched) {
      const edge = (t: number) => top(a + w * t);
      bow(a, b, () => H - rise, edge, O, iron);
      bow(a, b, t => edge(t) - 0.07, edge, O + 0.008, look === 7 ? gold : raised);
    }
    if (look === 0) { // Two rhombi in a raised frame.
      for (const y of [0.3, H - 0.24]) flat(a + 0.1, b - 0.1, y - 0.035, y + 0.035, O + 0.006, raised);
      for (const u of [a + 0.13, b - 0.13]) flat(u - 0.03, u + 0.03, 0.34, H - 0.28, O + 0.006, raised);
      for (const y of [(H + 0.1) * 0.3, (H + 0.1) * 0.7]) rhombus(mid, y, w * 0.28, H * 0.17, O, 0.07, raised);
    } else if (look === 1) { // Arcs under the arched top, upright bars below them.
      bow(a + 0.12, b - 0.12, t => H - rise - 0.5 + 0.2 * Math.sin(Math.PI * t), t => H - rise - 0.43 + 0.2 * Math.sin(Math.PI * t), O + 0.01, raised);
      for (let i = 1; i <= 3; i++) flat(a + (w * i) / 4 - 0.025, a + (w * i) / 4 + 0.025, 0.25, H - rise - 0.55, O + 0.008, raised);
      flat(a + 0.08, b - 0.08, 0.2, 0.28, O + 0.012, raised);
    } else if (look === 2) { // Six overlaid panels.
      const hh = (H - 0.3) / 3;
      for (let i = 0; i < 6; i++) {
        const u = a + 0.09 + ((i % 2) * (w - 0.12)) / 2, y = 0.2 + Math.floor(i / 2) * hh;
        box(u, u + (w - 0.3) / 2, y, y + hh - 0.14, O, O + 0.04, raised, FRONT | TOP);
        rhombus(u + (w - 0.3) / 4, y + hh / 2 - 0.07, 0.07, 0.09, O + 0.042, 0.03, iron);
      }
    } else if (look === 3) { // Upright boards of iron with rows of studs.
      const n = Math.round(w / 0.2);
      for (let i = 1; i < n; i++) flat(a + (w * i) / n - 0.012, a + (w * i) / n + 0.012, 0.1, H - 0.03, O + 0.004, sunk);
      for (const y of [0.4, H / 2, H - 0.35]) {
        flat(a + 0.04, b - 0.04, y - 0.06, y + 0.06, O + 0.008, raised);
        for (let i = 0; i < 3; i++) flat(a + (w * (i + 0.5)) / 3 - 0.035, a + (w * (i + 0.5)) / 3 + 0.035, y - 0.035, y + 0.035, O + 0.012, gold);
      }
    } else if (look === 4) { // Black with a great gold rhombus.
      rhombus(mid, H * 0.52, w * 0.4, H * 0.3, O, 0.04, gold);
      rhombus(mid, H * 0.52, w * 0.24, H * 0.18, O + 0.03, 0.04, iron);
      rhombus(mid, H * 0.52, w * 0.1, H * 0.08, O + 0.06, 0.03, gold);
      for (const y of [0.22, H - 0.2]) {
        flat(a + 0.07, b - 0.07, y - 0.025, y + 0.025, O + 0.006, gold);
        for (let i = 0; i < 3; i++) rhombus(a + (w * (i + 0.5)) / 3, y + (y < 1 ? 0.14 : -0.14), 0.05, 0.05, O, 0.03, gold);
      }
    } else if (look === 6) { // A tall arched panel in each leaf.
      const [x, y, deep] = [a + 0.13, b - 0.13, H - rise - 0.45];
      box(x, y, 0.3, deep, O, O + 0.035, raised, FRONT | ENDS | UNDER);
      bow(x, y, () => deep, t => deep + 0.3 * Math.sin(Math.PI * (0.08 + t * 0.84)), O + 0.035, raised);
      flat(x + 0.1, y - 0.1, 0.42, deep - 0.08, O + 0.04, sunk);
      rhombus(mid, deep * 0.6, 0.12, 0.22, O + 0.042, 0.03, raised);
    } else if (look === 7) { // Gold spears above, a gold band and a plate below.
      for (let i = 0; i < 3; i++) {
        const u = a + (w * (i + 0.5)) / 3, y = top(u) - 0.18;
        flat(u - 0.018, u + 0.018, H * 0.55, y, O + 0.006, gold);
        rhombus(u, y + 0.02, 0.045, 0.08, O + 0.008, 0.02, gold);
      }
      flat(a + 0.04, b - 0.04, H * 0.5, H * 0.55, O + 0.01, gold);
      box(a + 0.14, b - 0.14, 0.25, H * 0.42, O, O + 0.03, raised, FRONT | TOP | ENDS | UNDER);
      rhombus(mid, (0.25 + H * 0.42) / 2, 0.14, 0.2, O + 0.032, 0.03, gold);
    }
    // Handles by the middle.
    const u = leaf ? a + 0.09 : b - 0.09;
    flat(u - 0.025, u + 0.025, 0.98, 1.18, O + 0.05, paint('#c9ccce'));
  });
  if (look === 5) { // A rising sun across both leaves.
    const y = H * 0.55, far = Math.min((r - l) / 2 - 0.1, H - y - 0.08);
    const point = (angle: number, d: number): Point => [middle + Math.cos(angle) * d, y + Math.sin(angle) * d, O + 0.012];
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * (i + 0.5)) / 7;
      on.tri(point(a + 0.11, 0.3), point(a, far), point(a - 0.11, 0.3), gold);
      on.quad(point(a + 0.22, 0), point(a + 0.22, 0.24), point(a - 0.22, 0.24), point(a - 0.22, 0), paint('#e8c66a'));
    }
    flat(l + 0.06, r - 0.06, y - 0.07, y, O + 0.014, gold);
    for (let i = 1; i < 8; i++) flat(l + ((r - l) * i) / 8 - 0.02, l + ((r - l) * i) / 8 + 0.02, 0.18, y - 0.14, O + 0.006, raised);
  }
}

/** The gate with its posts, wicket, plate, lamp and whatever stands by it. */
function paintGate(on: Draw, lot: Lot, size: number, seed: number) {
  const { quad, tri, box, flat, rhombus } = on;
  const { gate, h } = lot;
  const { look, height: H, width, at } = gate;
  const [from, to] = opening(lot);
  const css = GATE_PAINT[look];
  const l = at - width / 2, r = at + width / 2;
  const wicket = look % 2 === 1;
  const brick = lot.look === 2 || look === 2 || look === 4;
  const pillar = brick ? '#c99c5c' : ['#ddd3bd', '#cbb79a'][look % 2];
  const tall = H + 0.22;

  paintLeaves(on, l + 0.17, r - (wicket ? 0.16 : 0.17), H, look);
  for (const u of wicket ? [l, r, to] : [l, r]) {
    box(u - 0.18, u + 0.18, 0, tall, -0.2, 0.2, paint(pillar), FRONT | BACK | ENDS, brick ? BRICK : PLASTER);
    // A low pyramid for a cap, a little wider than the post.
    const tip: Point = [u, tall + 0.24, 0], c: Point[] = [[u - 0.24, tall, 0.26], [u + 0.24, tall, 0.26], [u + 0.24, tall, -0.26], [u - 0.24, tall, -0.26]];
    for (let i = 0; i < 4; i++) tri(c[i], c[(i + 1) % 4], tip, paint('#8a7d6c', i % 2 ? 0.85 : 1.05));
  }

  if (wicket) { // A narrow door of its own, a panel of iron above it.
    const [a, b] = [r + 0.18, to - 0.18];
    box(a, b, 0.08, 2.05, 0, 0.05, paint(css), FRONT | BACK);
    box(a, b, 2.09, H, 0, 0.04, paint(css, 0.75), FRONT | BACK | TOP);
    rhombus((a + b) / 2, 1.35, 0.22, 0.42, 0.05, 0.05, paint(look === 7 ? GOLD : css, look === 7 ? 1 : 1.45));
    flat(a + 0.08, b - 0.08, 0.25, 0.65, 0.056, paint(css, 1.45));
    flat(a + 0.08, a + 0.13, 0.98, 1.14, 0.09, paint('#c9ccce'));
  } else { // The wicket is cut in the right leaf.
    const [a, b] = [at + 0.2, at + 0.2 + Math.min(0.85, width / 2 - 0.45)];
    for (const u of [a, b]) flat(u - 0.012, u + 0.012, 0.14, 1.95, 0.108, paint('#14171a'));
    flat(a, b, 1.95, 1.975, 0.108, paint('#14171a'));
    flat(a + 0.06, a + 0.1, 0.98, 1.12, 0.12, paint('#c9ccce'));
  }

  if (gate.roof) { // A little gabled roof of sheet metal on brackets.
    const tint = ['#8d3f31', '#3f6b57', '#6f7a80'][seed % 3];
    const [a, b, y] = [from - 0.35, to + 0.35, tall + 0.3];
    quad([a, y, 0.7], [a, y + 0.32, 0], [b, y + 0.32, 0], [b, y, 0.7], paint(tint, 1.1));
    quad([b, y, -0.5], [b, y + 0.32, 0], [a, y + 0.32, 0], [a, y, -0.5], paint(tint, 0.85));
    quad([a, y - 0.01, -0.5], [a, y - 0.01, 0.7], [b, y - 0.01, 0.7], [b, y - 0.01, -0.5], paint('#d9cfb8', 0.8));
    box(a, b, y - 0.09, y, 0.66, 0.7, paint('#e6ddc6'), FRONT | ENDS | UNDER);
    for (const u of [a, b]) {
      tri([u, y, -0.5], [u, y + 0.32, 0], [u, y, 0.7], paint(tint, 0.7));
      tri([u, y, 0.7], [u, y + 0.32, 0], [u, y, -0.5], paint(tint, 0.7));
    }
    for (const u of wicket ? [l, r, to] : [l, r]) box(u - 0.04, u + 0.04, tall + 0.08, y, -0.04, 0.04, paint('#5a4632'), FRONT | ENDS);
  } else {
    // A steel beam ties the posts.
    box(l + 0.18, r - 0.18, H + 0.04, H + 0.12, -0.05, 0.06, paint(css, 0.7), FRONT | TOP | UNDER);
  }

  // The number on the post at a, where it is read from the road.
  const [w, hh, t] = [0.07, 0.15, 0.022];
  const count = String(gate.number).length;
  const plate = count * 0.095 + 0.07;
  box(l - plate / 2, l + plate / 2, 1.6, 1.82, 0.2, 0.22, paint('#1f5a96'), FRONT);
  for (const [u, y, bw, bh] of figures(gate.number, w, hh, t, 0.095)) flat(l + u - bw / 2, l + u + bw / 2, 1.635 + y, 1.635 + y + bh, 0.223, paint('#ffffff'));

  // The lamp over the middle of the gate.
  const ly = H + 0.2;
  box(at - 0.02, at + 0.02, ly + 0.02, ly + 0.06, 0, 0.3, paint('#33373a'), TOP);
  box(at - 0.13, at + 0.13, ly - 0.01, ly + 0.03, 0.18, 0.42, paint('#33373a'), FRONT | TOP);
  box(at - 0.08, at + 0.08, ly - 0.12, ly - 0.01, 0.22, 0.38, paint('#fff2c4'), FRONT | ENDS | UNDER, 0.3);

  if (gate.bench) { // On the side that has room for it.
    const u = from > 1.75 ? from - 1.55 : size - to > 1.75 ? to + 0.25 : -1;
    if (u >= 0) {
      const wood = paint('#8a6038');
      box(u, u + 1.3, 0.38, 0.45, 0.2, 0.62, wood, ALL);
      box(u, u + 1.3, 0.62, 0.86, 0.19, 0.23, wood, FRONT | TOP | ENDS);
      for (const x of [u + 0.06, u + 1.16]) box(x, x + 0.08, 0, 0.38, 0.25, 0.57, paint('#4a3a2c'), FRONT | ENDS);
      // A quilted mat in red with stripes, hanging over the front.
      box(u + 0.1, u + 1.2, 0.45, 0.5, 0.23, 0.635, paint('#a8272f'), FRONT | TOP | ENDS);
      flat(u + 0.1, u + 1.2, 0.33, 0.45, 0.636, paint('#a8272f'));
      for (const x of [0.3, 0.8]) {
        quad([u + x, 0.502, 0.636], [u + x, 0.502, 0.23], [u + x + 0.14, 0.502, 0.23], [u + x + 0.14, 0.502, 0.636], paint('#e8b93c'));
        flat(u + x, u + x + 0.14, 0.33, 0.5, 0.638, paint('#e8b93c'));
      }
    }
  }

  if (gate.vine) { // A pergola of pipes before the gate, bunches hanging under it; its leaves are apart, see vines().
    const [a, b, y] = pergola(lot);
    const pipe = paint('#6d5a45');
    for (const u of [a, b]) {
      box(u - 0.035, u + 0.035, 0, y, 0.93, 1, pipe, FRONT | ENDS);
      box(u - 0.025, u + 0.025, y - 0.05, y, -0.2, 1, pipe, TOP | ENDS);
    }
    box(a, b, y - 0.05, y, 0.94, 0.99, pipe, FRONT | TOP);
    // The old trunk winds up one of the posts.
    for (let i = 0, prev = 0; i < 5; i++) {
      const next = i % 2 ? 0.08 : -0.05;
      const [y0, y1] = [(y * i) / 5, (y * (i + 1)) / 5];
      quad([a + prev - 0.045, y0, 1.02], [a + next - 0.045, y1, 1.02], [a + next + 0.045, y1, 1.02], [a + prev + 0.045, y0, 1.02], paint('#57422f'));
      prev = next;
    }
    const rnd = (i: number) => hash(seed, i, 7);
    const [skin, bloom] = seed % 2 ? ['#54306a', '#6e4a80'] : ['#93a246', '#aab961'];
    for (let i = 0; i < 6; i++) {
      const u = a + 0.3 + ((i + rnd(i) * 0.6) / 6) * (b - a - 0.5), o = 0.15 + rnd(i + 400) * 0.75, top = y - 0.12 - rnd(i + 500) * 0.16;
      // A bunch has shoulders and narrows to a blunt end.
      const ring = (r: number, down: number, turn: number) => Array.from({ length: 5 }, (_, k): Point => [u + r * Math.cos(k * 1.2566 + turn), top - down, o + r * Math.sin(k * 1.2566 + turn)]);
      const [wide, end] = [ring(0.062, 0.07, 0), ring(0.028, 0.22, 0.6)];
      for (let k = 0; k < 5; k++) {
        const n = (k + 1) % 5;
        tri(wide[n], wide[k], [u, top, o], paint(bloom));
        tri(wide[k], wide[n], end[k], paint(skin));
        tri(wide[n], end[n], end[k], paint(skin, 0.8));
      }
    }
  }
}

/** Where the lamps over the gates throw light, as LampLight takes them but in metres of the cell. */
export const gateLights = (list: Lot[]) => list.flatMap(({ ax, az, bx, bz, gate }) => {
  const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
  return gate.width ? [ax + dx * gate.at + dz * 0.9, az + dz * gate.at - dx * 0.9, 3] : [];
});

/** The frame of the vine: from and to along the wall, and its height. */
function pergola(lot: Lot): [a: number, b: number, y: number] {
  const [from, to] = opening(lot);
  return [from - 0.3, to + 0.3, Math.max(lot.gate.height + 0.22 + (lot.gate.roof ? 0.7 : 0.3), lot.h + 0.3)];
}

/** Twigs of the poplar in trees.webp, whose round leaves are the nearest to those of a vine: left, right, bottom, top of the picture. */
const TWIGS = [0.707, 0.815, 0.68, 0.975];
/** Leaves over the gates that have a vine, for the material of the trees; null where there are none. */
export function vines(list: Lot[]): BufferGeometry | null {
  const [position, normal, uv]: number[][] = [[], [], []];
  for (const lot of list) {
    if (!lot.gate.vine) continue;
    const { ax, az, bx, bz } = lot;
    const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
    const [a, b, y] = pergola(lot), long = (b - a) / 2;
    let salt = 0;
    const rnd = () => hash(Math.round(ax * 10), Math.round(az * 10), 50 + salt++);
    /** A card from corner to corner: p and q are the ends of its upper edge, r and s of the lower one; the twigs run along it. */
    const card = (p: Point, q: Point, r: Point, s: Point) => {
      const [u0, u1, v0, v1] = rnd() < 0.5 ? TWIGS : [TWIGS[1], TWIGS[0], TWIGS[3], TWIGS[2]];
      const corners: [Point, number, number][] = [[p, u0, v0], [r, u1, v0], [q, u0, v1], [q, u0, v1], [r, u1, v0], [s, u1, v1]];
      for (const [[u, h, o], tu, tv] of corners) {
        position.push(ax + dx * u + dz * o, h, az + dz * u - dx * o);
        // Lit from above on both sides, as leaves are.
        normal.push(dz * 0.3, 0.95, -dx * 0.3);
        uv.push(tu, tv);
      }
    };
    for (const i of [0, 1]) {
      const [l, r] = [a - 0.2 + i * long, a + 0.2 + (i + 1) * long];
      const lift = () => y + 0.03 + rnd() * 0.16;
      // Two rows lie on the frame, a third over their seam, and the rest hangs down before the gate.
      card([l, lift(), -0.35], [r, lift(), -0.35], [l, lift() + 0.06, 0.5], [r, lift() + 0.06, 0.5]);
      card([l, lift() + 0.06, 0.4], [r, lift() + 0.06, 0.4], [l, lift(), 1.25], [r, lift(), 1.25]);
      card([l + 0.3, lift() + 0.14, 0.05], [r - 0.2, lift() + 0.14, 0.1], [l + 0.3, lift() + 0.12, 0.85], [r - 0.2, lift() + 0.12, 0.8]);
      card([l, y + 0.16, 1.0], [r, y + 0.16, 1.02], [l, y - 0.32 - rnd() * 0.25, 1.1], [r, y - 0.32 - rnd() * 0.25, 1.12]);
    }
    for (const u of [a - 0.06, b + 0.06]) card([u, y + 0.14, -0.3], [u, y + 0.14, 1.15], [u, y - 0.4 - rnd() * 0.2, -0.25], [u, y - 0.3 - rnd() * 0.3, 1.1]);
    // Up the post by the trunk.
    card([a - 0.02, y, 1.06], [a - 0.02, 0.9, 1.06], [a + 0.34, y, 1.08], [a + 0.2, 1.1, 1.08]);
  }
  if (!position.length) return null;
  const g = new BufferGeometry();
  for (const [name, numbers, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new Float32BufferAttribute(numbers, n));
  return g;
}

/** Walls and gates of these yards as one mesh with colours in the vertices; u of the uv is 0.3 on the lamps over the gates. */
export function* lotsGeometry(list: Lot[]): Generator<void, BufferGeometry> {
  const mesh = new Mesher();
  for (const lot of list) {
    const { ax, az, bx, bz, h, look, tint, turn } = lot;
    const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
    const seed = (Math.round(ax * 10) * 8191 + Math.round(az * 10)) >>> 0;
    const on = draw(mesh, ax, az, dx, dz);
    if (lot.gate.width) {
      const [from, to] = opening(lot);
      paintWall(on, 0, from, h, look, tint, seed, true);
      paintWall(on, to, size, h, look, tint, seed + 1, true);
      paintGate(on, lot, size, seed);
    } else paintWall(on, 0, size, h, look, tint, seed, true);
    // The turns face away from the yard.
    if (turn?.[0]) paintWall(draw(mesh, ax - dz * turn[0], az + dx * turn[0], dz, -dx), 0, turn[0], h, look, tint, seed + 2, false);
    if (turn?.[1]) paintWall(draw(mesh, bx, bz, -dz, dx), 0, turn[1], h, look, tint, seed + 3, false);
    yield;
  }
  return mesh.build();
}

const block = new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0);
/**
 * The same walls and gates for who looks from afar, a plain box for each. They are thinner and lower than the full ones and stay
 * hidden inside them, so nothing has to be swapped when those are built.
 */
export function wallsAfar(list: Lot[], material: Material): InstancedMesh {
  const boxes: [matrix: Matrix4, tint: Color][] = [];
  for (const lot of list) {
    const { ax, az, bx, bz, h, look, tint, turn, gate } = lot;
    const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
    // Sheet metal has no thickness to hide in.
    const wall = look === 4 ? [-0.005, 0.006] : [0, 0.18];
    const css = SHADES[look][Math.floor(tint * SHADES[look].length) % SHADES[look].length];
    const stand = (x: number, z: number, ux: number, uz: number, length: number, high: number, [out, thick]: number[], colour: Color) => {
      if (length < 0.05) return;
      boxes.push([new Matrix4().set(ux * length, 0, -uz * thick, x + uz * out, 0, high, 0, 0, uz * length, 0, ux * thick, z - ux * out, 0, 0, 0, 1), colour]);
    };
    const [from, to] = gate.width ? opening(lot) : [size, size];
    const plaster = paint(css, 0.94), top = h - 0.25;
    stand(ax, az, dx, dz, from, top, wall, plaster);
    stand(ax + dx * to, az + dz * to, dx, dz, size - to, top, wall, plaster);
    if (gate.width) stand(ax + dx * from, az + dz * from, dx, dz, to - from, gate.height - 0.35, [0.03, 0.02], paint(GATE_PAINT[gate.look]));
    if (turn?.[0]) stand(ax - dz * turn[0], az + dx * turn[0], dz, -dx, turn[0], top, wall, plaster);
    if (turn?.[1]) stand(bx, bz, -dz, dx, turn[1], top, wall, plaster);
  }
  const mesh = new InstancedMesh(block, material, boxes.length);
  boxes.forEach(([matrix, tint], i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, tint);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
