import { type Building, Kind, type Points } from '../types.ts';

// A typical floor for an outline from the map. Nobody has published the real plans, so everything here is invented:
// sizes follow the common panel and brick series, the outer walls are the real outline.

export type RoomKind = 'landing' | 'stair' | 'corridor' | 'hall' | 'living' | 'bedroom' | 'studio' | 'kitchen' | 'bath' | 'store' | 'loggia' | 'lobby' | 'office' | 'class' | 'wc' | 'open';

export interface Room {
  kind: RoomKind;
  /** Square metres. */
  area: number;
  /** Metres from the origin of the cell, like Building.p but not in decimetres. */
  p: Points;
  /** The same room before the outline cut it: u0, v0, u1, v1 along the axes of the plan. */
  box: Box;
  /** Rooms with the same number belong to one flat. */
  flat?: number;
}
export interface Opening {
  kind: 'door' | 'entrance' | 'window' | 'gap';
  /** Middle, metres from the start of the wall. */
  at: number;
  width: number;
  /** The leaf of a door opens to this side of the wall: 1 is a quarter turn from its direction, from x towards z. */
  swing?: 1 | -1;
}
export interface Wall {
  a: [x: number, z: number];
  b: [x: number, z: number];
  /** Stands wholly outdoors, beside the line from a to b; inner walls stand on the line. */
  outer: boolean;
  openings: Opening[];
}
export interface Door { rooms: [number, number]; x: number; z: number }
export interface Layout {
  /** The whole floor; courtyards hang on cuts of no width. */
  ring: Points;
  rooms: Room[];
  walls: Wall[];
  doors: Door[];
  /** Where people come from: stairwells, or the room with the front door. */
  starts: number[];
  /** Direction of the axis u; v is a quarter turn further. */
  angle: number;
  mosque: boolean;
}

export type Box = [u0: number, v0: number, u1: number, v1: number];
interface Plan { rooms: { kind: RoomKind; box: Box; flat?: number }[]; links: [number, number, 'door' | 'gap'][] }
type Style = 'flats' | 'house' | 'offices' | 'classes';

const DOOR = 0.9;
const STAIR = 2.8;
const SCHOOL = /школ|лице|универс|институт|колледж|академ|гимназ|техникум|maktab|litsey|kollej|universit|institut|akadem|school|college/i;
const BUSINESS = /бизнес|офис|банк|гостин|отель|business|office|bank|hotel|plaza|центр|center/i;

export const levelsOf = (b: Building) => b.l ?? Math.max(1, Math.round((b.h - (b.m ?? 0) - (b.r ?? 0)) / 31));

export function areaOf(p: Points) {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(sum) / 2;
}
export function inside(p: Points, x: number, z: number) {
  let within = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) within = !within;
  }
  return within;
}
/** Turns points by an angle about the origin. */
export function turn(p: Points, angle: number): Points {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return p.map((_, i) => (i % 2 ? p[i - 1] * s + p[i] * c : p[i] * c - p[i + 1] * s));
}

/** The part of a polygon inside a box. A polygon that falls apart keeps bridges of no width along the box. */
function clip(p: Points, box: Box): Points {
  for (let side = 0; side < 4 && p.length; side++) {
    const [axis, limit, sign] = [side % 2, box[side], side < 2 ? 1 : -1];
    const out: Points = [];
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [from, to] = [(p[j + axis] - limit) * sign, (p[i + axis] - limit) * sign];
      if (from >= 0 !== to >= 0) {
        const t = from / (from - to);
        const cut = [p[j] + (p[i] - p[j]) * t, p[j + 1] + (p[i + 1] - p[j + 1]) * t];
        cut[axis] = limit;
        out.push(...cut);
      }
      if (to >= 0) out.push(p[i], p[i + 1]);
    }
    p = out;
  }
  return p;
}

/** Stretches of an axis-parallel line inside the polygon: u = at when axis is 0, v = at when it is 1. */
function stretches(p: Points, axis: number, at: number): [number, number][] {
  const cuts: number[] = [];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [a, b] = [p[j + axis] - at, p[i + axis] - at];
    if (a > 0 !== b > 0) cuts.push(p[j + 1 - axis] + ((p[i + 1 - axis] - p[j + 1 - axis]) * a) / (a - b));
  }
  cuts.sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.02) out.push([cuts[i], cuts[i + 1]]);
  return out;
}

/** Joins the courtyards to the outline by cuts of no width, so that one ring describes it all. */
function keyhole(outer: Points, holes: Points[]) {
  let ring = outer;
  for (const hole of holes) {
    let best = [Infinity, 0, 0];
    for (let i = 0; i < ring.length; i += 2) {
      for (let j = 0; j < hole.length; j += 2) {
        const d = Math.hypot(ring[i] - hole[j], ring[i + 1] - hole[j + 1]);
        if (d < best[0]) best = [d, i, j];
      }
    }
    const [, i, j] = best;
    ring = [...ring.slice(0, i + 2), ...hole.slice(j), ...hole.slice(0, j + 2), ...ring.slice(i)];
  }
  return ring;
}

const signed = (p: Points) => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return sum;
};
/** Drops repeated points and winds the ring: positive area outside, negative for holes. */
function tidy(p: Points, hole: boolean) {
  const out: Points = [];
  for (let i = 0; i < p.length; i += 2) if (p[i] !== p.at(i - 2) || p[i + 1] !== p.at(i - 1)) out.push(p[i] / 10, p[i + 1] / 10);
  if (signed(out) > 0 !== hole) return out;
  const back: Points = [];
  for (let i = out.length - 2; i >= 0; i -= 2) back.push(out[i], out[i + 1]);
  return back;
}

/** The direction most of the walls agree on, a quarter turn apart. */
function mainAngle(p: Points) {
  let [x, y] = [0, 0];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [dx, dz] = [p[i] - p[j], p[i + 1] - p[j + 1]];
    const a = Math.atan2(dz, dx) * 4;
    x += Math.cos(a) * Math.hypot(dx, dz);
    y += Math.sin(a) * Math.hypot(dx, dz);
  }
  return Math.atan2(y, x) / 4;
}

function bounds(p: Points): Box {
  const us = p.filter((_, i) => i % 2 === 0);
  const vs = p.filter((_, i) => i % 2);
  // A hair wider than the outline, so that no inner wall ever lies in an outer one.
  return [Math.min(...us) - 0.01, Math.min(...vs) - 0.01, Math.max(...us) + 0.01, Math.max(...vs) + 0.01];
}

/** Cuts an outline into boxes, the largest first. */
function wings(p: Points): Box[] {
  const lines = (axis: number) => {
    const all = p.filter((_, i) => i % 2 === axis).sort((a, b) => a - b);
    const groups: number[][] = [];
    for (const v of all) if (groups.length && v - groups.at(-1)![0] < 1.1) groups.at(-1)!.push(v); else groups.push([v]);
    return groups.map((g, i) => (i === 0 ? g[0] - 0.01 : i === groups.length - 1 ? g.at(-1)! + 0.01 : g.reduce((s, v) => s + v, 0) / g.length));
  };
  const [us, vs] = [lines(0), lines(1)];
  // shortcut: an outline with more steps than this gets a simpler plan, raise it if real buildings suffer
  if (us.length > 40 || vs.length > 40) return [];
  const free = us.slice(1).map((u1, i) => vs.slice(1).map((v1, j) => areaOf(clip(p, [us[i], vs[j], u1, v1])) > 0.5 * (u1 - us[i]) * (v1 - vs[j])));
  const out: Box[] = [];
  for (;;) {
    let best: number[] | null = null;
    let most = 0;
    for (let i = 0; i < free.length; i++) {
      for (let j = 0; j < free[i].length; j++) {
        let height = vs.length;
        for (let k = i; k < free.length && free[k][j]; k++) {
          let n = j;
          while (n < height && free[k][n]) n++;
          height = n;
          const size = (us[k + 1] - us[i]) * (vs[n] - vs[j]);
          if (size > most) [most, best] = [size, [i, j, k, n]];
        }
      }
    }
    if (!best) return out;
    const [i, j, k, n] = best;
    for (let a = i; a <= k; a++) for (let b = j; b < n; b++) free[a][b] = false;
    out.push([us[i], vs[j], us[k + 1], vs[n]]);
  }
}

// ---------- typical plans of one wing ----------
// s runs along the wing from 0 to `long`, t across it from 0 to `deep`.

interface Wing { long: number; deep: number; add(kind: RoomKind, s0: number, t0: number, s1: number, t1: number, flat?: number): number; link(a: number, b: number, kind?: 'gap'): void }

/** Equal rooms side by side between s0 and s1, each at least `least` wide. */
function split(s0: number, s1: number, wish: number, least = 0) {
  const n = Math.max(1, Math.min(Math.round(Math.abs(s1 - s0) / wish), least ? Math.floor(Math.abs(s1 - s0) / least) : Infinity));
  return Array.from({ length: n }, (_, i): [number, number] => [s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n]);
}

/** Panel sections: a stairwell with a landing and a flat through the whole depth on each side. */
function sections(w: Wing, flats: () => number) {
  const mid = 1.5;
  const front = (w.deep - mid) / 2;
  const back = front + mid;
  for (const [a, b] of split(0, w.long, 15)) {
    const both = b - a >= 10.6;
    const core = both ? (a + b - STAIR) / 2 : a;
    const stair = w.add('stair', core, back, core + STAIR, w.deep);
    const landing = w.add('landing', core, front, core + STAIR, back);
    w.link(stair, landing, 'gap');
    // near: the edge at the stairs, far: the other end, over: how far the front rooms reach past the landing.
    const flat = (near: number, far: number, over: number) => {
      const id = flats();
      const way = Math.sign(far - near);
      const wet = far - way * 2.1;
      const hall = w.add('hall', near, front, wet, back, id);
      w.link(landing, hall);
      w.link(hall, w.add('bath', wet, front, far, back, id));
      split(over, far, 4, 3.25).forEach(([p, q], i) => w.link(hall, w.add(i ? 'bedroom' : 'living', p, 0, q, front, id)));
      const wide = Math.abs(far - near);
      const [cook, rest]: [number[], number[]] = wide >= 5.9 ? [[near, near + way * 2.6], [near + way * 2.6, far]] : wide >= 4.4 ? [[far - way * 3.3, far], [near, far - way * 3.3]] : [[near, far], []];
      w.link(hall, w.add('kitchen', cook[0], back, cook[1], w.deep, id));
      if (rest.length) for (const [p, q] of split(rest[0], rest[1], 4, 3.3)) w.link(hall, w.add(Math.abs(q - p) < 2.2 ? 'store' : 'bedroom', p, back, q, w.deep, id));
    };
    if (both) flat(core, a, (a + b) / 2);
    flat(core + STAIR, b, both ? (a + b) / 2 : a);
  }
}

/** A corridor with flats on one side or on both. */
function gallery(w: Wing, flats: () => number) {
  const double = w.deep > 13;
  const deep = double ? Math.min(9, (w.deep - 1.8) / 2) : w.deep - 1.4;
  const corridor = w.add('corridor', 0, deep, w.long, double ? w.deep - deep : w.deep);
  const row = (s0: number, s1: number, inner: number, outer: number) => {
    if (s1 - s0 < 3) return void w.link(corridor, w.add('store', s0, inner, s1, outer));
    const wet = inner + Math.sign(outer - inner) * 1.9;
    for (const [a, b] of split(s0, s1, 10, 6.2)) {
      const id = flats();
      const hall = w.add('hall', a + 2, inner, b, wet, id);
      w.link(corridor, hall);
      w.link(hall, w.add('bath', a, inner, a + 2, wet, id));
      if (b - a < 6.2) w.link(hall, w.add('studio', a, wet, b, outer, id));
      else {
        w.link(hall, w.add('kitchen', b - 2.8, wet, b, outer, id));
        split(a, b - 2.8, 3.8, 3.3).forEach(([p, q], i) => w.link(hall, w.add(i ? 'bedroom' : 'living', p, wet, q, outer, id)));
      }
    }
  };
  const wells = split(0, w.long, 35);
  let from = 0;
  for (const [a, b] of wells) {
    const at = (a + b - STAIR) / 2;
    w.link(w.add('stair', at, 0, at + STAIR, deep), corridor, 'gap');
    row(from, at, deep, 0);
    from = at + STAIR;
  }
  row(from, w.long, deep, 0);
  if (double) row(0, w.long, w.deep - deep, w.deep);
}

/** Offices or classrooms along a corridor. */
function institution(w: Wing, kind: 'office' | 'class', stairs: boolean) {
  const double = w.deep > 11;
  const deep = double ? Math.min(7.5, (w.deep - 2.4) / 2) : w.deep - 1.9;
  const corridor = w.add('corridor', 0, deep, w.long, double ? w.deep - deep : w.deep);
  const wish = kind === 'class' ? 8 : 4.5;
  const row = (s0: number, s1: number, t0: number, t1: number) => split(s0, s1, wish, 2.6).forEach(([a, b]) => w.link(corridor, w.add(b - a < 2.6 ? 'store' : kind, a, t0, b, t1)));
  // Stairs and toilets at the ends, the entrance hall in the middle.
  let [from, to] = [0, w.long];
  if (stairs) w.link(w.add('stair', 0, 0, (from = STAIR), deep), corridor, 'gap');
  if (w.long > 12) w.link(corridor, w.add('wc', (to = w.long - 2.8), 0, w.long, deep));
  const lobby = w.long > 14 ? [(w.long - 5) / 2, (w.long + 5) / 2] : null;
  if (!double && lobby) {
    row(from, lobby[0], 0, deep);
    w.link(corridor, w.add('lobby', lobby[0], 0, lobby[1], deep), 'gap');
    row(lobby[1], to, 0, deep);
  } else row(from, to, 0, deep);
  if (!double) return;
  if (lobby) {
    row(0, lobby[0], w.deep, w.deep - deep);
    w.link(corridor, w.add('lobby', lobby[0], w.deep - deep, lobby[1], w.deep), 'gap');
    row(lobby[1], w.long, w.deep, w.deep - deep);
  } else row(0, w.long, w.deep, w.deep - deep);
}

/** A private house: rooms on both sides of a hall, or a chain of rooms when it is small. */
function cottage(w: Wing, stairs: boolean, upper: boolean) {
  const [living, kitchen]: RoomKind[] = upper ? ['bedroom', 'bedroom'] : ['living', 'kitchen'];
  if (w.deep >= 6.6 && w.long >= 6.8) {
    const side = Math.min(6, (w.deep - 1.8) / 2);
    const hall = w.add('hall', 0, side, w.long, w.deep - side);
    split(0, w.long, 4.6, 3).forEach(([a, b], i) => w.link(hall, w.add(i ? 'bedroom' : living, a, 0, b, side)));
    const well = stairs && w.long >= 8 ? 2.4 : 0;
    if (well) w.link(w.add('stair', 0, w.deep - side, well, w.deep), hall, 'gap');
    const rest = w.long - well - 2.2;
    const cook = rest >= 6.4 ? 3.4 : rest;
    w.link(hall, w.add(kitchen, well, w.deep - side, well + cook, w.deep));
    w.link(hall, w.add('bath', well + cook, w.deep - side, well + cook + 2.2, w.deep));
    if (cook < rest) for (const [a, b] of split(well + cook + 2.2, w.long, 4.2, 3)) w.link(hall, w.add('bedroom', a, w.deep - side, b, w.deep));
    return;
  }
  const chain = (rooms: number[]) => rooms.slice(1).forEach((r, i) => w.link(rooms[i], r));
  if (w.long >= 7.4 && w.deep >= 3.8) {
    const from = (w.long - 2.2) * 0.55;
    const hall = w.add('hall', from, 0, from + 2.2, w.deep - 1.9);
    w.link(hall, w.add('bath', from, w.deep - 1.9, from + 2.2, w.deep));
    chain([hall, ...split(from, 0, 4.6, 2.8).map(([a, b], i) => w.add(i ? 'bedroom' : living, b, 0, a, w.deep))]);
    chain([hall, ...split(from + 2.2, w.long, 4.2, 2.8).map(([a, b], i) => w.add(i ? 'bedroom' : kitchen, a, 0, b, w.deep))]);
  } else if (w.long * w.deep < 16) w.add(upper ? 'bedroom' : 'studio', 0, 0, w.long, w.deep);
  else {
    const cut = w.long * 0.42;
    w.link(w.add(kitchen, 0, 0, cut, w.deep), w.add(living, cut, 0, w.long, w.deep));
  }
}

/** What is left beside the main part: a chain of rooms, or a loggia when it is narrow. */
function annex(w: Wing, kind: RoomKind) {
  if (w.deep < 2.4) return void w.add(w.long * w.deep < 3 ? 'store' : 'loggia', 0, 0, w.long, w.deep);
  split(0, w.long, 4.6, 2.6).map(([a, b]) => w.add(kind, a, 0, b, w.deep)).forEach((r, i) => i && w.link(r - 1, r));
}

function draft(boxes: Box[], style: Style, levels: number, floor: number): Plan {
  const plan: Plan = { rooms: [], links: [] };
  let flat = 0;
  const flats = () => ++flat;
  boxes.forEach(([u0, v0, u1, v1], i) => {
    const across = v1 - v0 > u1 - u0;
    const w: Wing = {
      long: Math.max(u1 - u0, v1 - v0),
      deep: Math.min(u1 - u0, v1 - v0),
      add(kind, s0, t0, s1, t1, id) {
        const [a, b, c, d] = [Math.min(s0, s1), Math.min(t0, t1), Math.max(s0, s1), Math.max(t0, t1)];
        return plan.rooms.push({ kind, flat: id, box: across ? [u0 + b, v0 + a, u0 + d, v0 + c] : [u0 + a, v0 + b, u0 + c, v0 + d] }) - 1;
      },
      link: (a, b, kind) => void plan.links.push([a, b, kind ?? 'door']),
    };
    if (style === 'flats' && w.deep >= 8.2 && w.deep <= 14 && w.long >= 7) sections(w, flats);
    else if (style === 'flats' && w.deep >= 6.2 && w.long >= 9) gallery(w, flats);
    else if ((style === 'offices' || style === 'classes') && w.deep >= 5.5 && w.long >= 8) institution(w, style === 'classes' ? 'class' : 'office', levels > 1);
    else if (i === 0 && (style === 'house' || style === 'flats')) cottage(w, levels > 1, floor > 0);
    else if (style === 'house' && w.deep >= 6.6 && w.long >= 6.8) cottage(w, false, true);
    else annex(w, style === 'offices' ? 'office' : style === 'classes' ? 'class' : 'bedroom');
  });
  return plan;
}

// ---------- from a plan to rooms, walls and doors ----------

const PASSAGES: RoomKind[] = ['corridor', 'landing', 'hall', 'lobby'];

/** The shared wall of two boxes: axis it is constant on, where, from, to. */
function shared(a: Box, b: Box): [axis: number, at: number, from: number, to: number] | null {
  for (const axis of [0, 1]) {
    const other = 1 - axis;
    const at = Math.abs(a[axis + 2] - b[axis]) < 1e-6 ? b[axis] : Math.abs(b[axis + 2] - a[axis]) < 1e-6 ? a[axis] : null;
    const [from, to] = [Math.max(a[other], b[other]), Math.min(a[other + 2], b[other + 2])];
    if (at !== null && to - from > 0.3) return [axis, at, from, to];
  }
  return null;
}

/** Lays the plan inside the ring, all along the axes of the plan. Null when too much of the building is left over. */
function build(plan: Plan, ring: Points, rings: Points[], floor: number) {
  const cut = plan.rooms.map(r => clip(ring, r.box));
  const kept = plan.rooms.map((_, i) => i).filter(i => areaOf(cut[i]) > 1.2);
  if (!kept.length) return null;
  let rooms = kept.map(i => ({ ...plan.rooms[i], p: cut[i], area: areaOf(cut[i]) }));

  let doors: { rooms: [number, number]; axis: number; at: number; middle: number; width: number; kind: 'door' | 'gap' }[] = [];
  const next: number[][] = rooms.map(() => []);
  const connect = (i: number, j: number, kind: 'door' | 'gap') => {
    const edge = shared(rooms[i].box, rooms[j].box);
    if (!edge) return false;
    const [axis, at, from, to] = edge;
    // The wall counts only where both sides of it are indoors.
    let best: [number, number] = [0, 0];
    for (const [a, b] of stretches(ring, axis, at)) {
      const free: [number, number] = [Math.max(a, from), Math.min(b, to)];
      if (free[1] - free[0] > best[1] - best[0]) best = free;
    }
    const wide = best[1] - best[0];
    if (wide < DOOR + 0.2) return false;
    const door = { rooms: [i, j] as [number, number], axis, at, kind };
    if (kind === 'gap') doors.push({ ...door, middle: (best[0] + best[1]) / 2, width: wide - 0.12 });
    else doors.push({ ...door, middle: wide > 2.4 ? best[0] + 0.8 : (best[0] + best[1]) / 2, width: DOOR });
    next[i].push(j);
    next[j].push(i);
    return true;
  };
  for (const [a, b, kind] of plan.links) if (kept.includes(a) && kept.includes(b)) connect(kept.indexOf(a), kept.indexOf(b), kind);

  const sides = facades(rooms.map(r => r.box), rings);
  const lit = new Set(sides.flatMap(s => s.runs.map(r => r.room)));
  for (const [i, r] of rooms.entries()) if (!lit.has(i) && ['living', 'bedroom', 'studio', 'office', 'class', 'loggia'].includes(r.kind)) r.kind = r.area > 9 ? 'hall' : 'store'; // no window, no living in it

  const first = (['stair', 'lobby', 'corridor', 'hall', 'kitchen'] as RoomKind[]).map(k => rooms.findIndex(r => r.kind === k)).find(i => i >= 0) ?? 0;
  const wells = rooms.flatMap((r, i) => (r.kind === 'stair' && next[i].length ? [i] : []));
  const starts = wells.length ? wells : [first];
  const reached = new Set<number>();
  const visit = (i: number) => {
    if (reached.has(i)) return;
    reached.add(i);
    next[i].forEach(visit);
  };
  starts.forEach(visit);
  // Rooms the plan could not link get a door to a neighbour, from a passage if there is one, never through a bathroom.
  for (let found = true; found; ) {
    found = false;
    const from = [...reached].filter(i => !['bath', 'wc', 'stair'].includes(rooms[i].kind)).sort((a, b) => Number(PASSAGES.includes(rooms[b].kind)) - Number(PASSAGES.includes(rooms[a].kind)));
    for (let i = 0; i < rooms.length && !found; i++) {
      if (reached.has(i)) continue;
      const j = from.find(k => (!rooms[i].flat || !rooms[k].flat || rooms[i].flat === rooms[k].flat) && connect(k, i, 'door'));
      if (j !== undefined) {
        visit(i);
        found = true;
      }
    }
  }
  const covered = rooms.reduce((sum, r, i) => sum + (reached.has(i) ? r.area : 0), 0);
  if (covered < 0.82 * areaOf(ring)) return null;

  // Unreachable corners are walled off.
  const names = rooms.map((_, i) => [...reached].sort((a, b) => a - b).indexOf(i));
  rooms = rooms.filter((_, i) => reached.has(i));
  doors = doors.filter(d => reached.has(d.rooms[0]));
  for (const d of doors) d.rooms = [names[d.rooms[0]], names[d.rooms[1]]];
  const entries = starts.map(i => names[i]);

  const walls: Wall[] = partitions(rooms.map(r => r.box), ring).map(([axis, at, from, to]) => ({
    a: axis ? [from, at] : [at, from],
    b: axis ? [to, at] : [at, to],
    outer: false,
    openings: doors.filter(d => d.axis === axis && Math.abs(d.at - at) < 1e-4 && d.middle > from && d.middle < to).map(d => {
      // Into the room, not into the passage.
      const box = rooms[d.rooms[1]].box;
      return { kind: d.kind, at: d.middle - from, width: d.width, swing: (box[axis] + box[axis + 2]) / 2 > at === Boolean(axis) ? 1 : -1 };
    }),
  }));

  // One front door per start, where that room has an outer wall.
  const waiting = new Set(floor ? [] : entries);
  if (!floor) for (const [i, r] of rooms.entries()) if (r.kind === 'lobby') waiting.add(i);
  for (const { a, b, length, runs } of facades(rooms.map(r => r.box), rings)) {
    const openings: Opening[] = [];
    for (const { room, from, to } of runs) {
      const { kind } = rooms[room];
      const wide = to - from;
      if (waiting.has(room) && wide > 1.5) {
        waiting.delete(room);
        openings.push({ kind: 'entrance', at: (from + to) / 2, width: Math.min(1.2, wide - 0.3) });
      } else if (kind !== 'bath' && kind !== 'store' && wide > 1.3) {
        const pane = kind === 'stair' || kind === 'hall' || kind === 'corridor' || kind === 'wc' ? 1 : kind === 'loggia' ? wide - 0.4 : 1.6;
        for (const [p, q] of kind === 'loggia' ? [[from, to]] : split(from, to, 3.2)) openings.push({ kind: 'window', at: (p + q) / 2, width: Math.min(pane, q - p - 0.5) });
      }
    }
    if (length > 0.05) walls.push({ a, b, outer: true, openings });
  }
  return { rooms, walls, doors: doors.map(d => ({ rooms: d.rooms, x: d.axis ? d.middle : d.at, z: d.axis ? d.at : d.middle })), starts: entries };
}

/** Which rooms stand along every outer wall, and from where to where. */
function facades(boxes: Box[], rings: Points[]) {
  const roomAt = (u: number, v: number) => boxes.findIndex(b => u > b[0] && u < b[2] && v > b[1] && v < b[3]);
  return rings.flatMap(ring => Array.from({ length: ring.length / 2 }, (_, k) => {
    const [a, b]: [number, number][] = [[ring[k * 2], ring[k * 2 + 1]], [ring[(k * 2 + 2) % ring.length], ring[(k * 2 + 3) % ring.length]]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [du, dv] = [(b[0] - a[0]) / (length || 1), (b[1] - a[1]) / (length || 1)];
    const runs: { room: number; from: number; to: number }[] = [];
    const STEP = 0.1;
    for (let s = STEP / 2; s < length; s += STEP) {
      // The grid of the plan may leave a crack of up to a metre along a wall that is not quite straight.
      const room = [0.15, 0.6, 1.1].map(d => roomAt(a[0] + du * s - dv * d, a[1] + dv * s + du * d)).find(i => i >= 0) ?? -1;
      if (room < 0) continue;
      const last = runs.at(-1);
      if (last?.room === room && s - last.to < STEP) last.to = s + STEP / 2;
      else runs.push({ room, from: s - STEP / 2, to: s + STEP / 2 });
    }
    return { a, b, length, runs };
  }));
}

/** Inner walls: every line that borders a room, joined into the longest possible pieces. */
function partitions(boxes: Box[], ring: Points) {
  const out: [axis: number, at: number, from: number, to: number][] = [];
  for (const axis of [0, 1]) {
    const lines = new Map<string, Box[]>();
    for (const b of boxes) for (const at of [b[axis], b[axis + 2]]) lines.set(at.toFixed(5), [...(lines.get(at.toFixed(5)) ?? []), b]);
    for (const [key, beside] of lines) {
      const at = Number(key);
      const marks = [...new Set(beside.flatMap(b => [b[1 - axis], b[3 - axis]]))].sort((a, b) => a - b);
      const indoors = stretches(ring, axis, at);
      const touches = (t: number, side: number) => beside.some(b => t > b[1 - axis] && t < b[3 - axis] && Math.abs(b[side < 0 ? axis + 2 : axis] - at) < 1e-4);
      for (let i = 0; i + 1 < marks.length; i++) {
        const t = (marks[i] + marks[i + 1]) / 2;
        const [before, after] = [touches(t, -1), touches(t, 1)];
        if (!before && !after) continue;
        if (before !== after) {
          // A wall right behind an outer one would only hide its windows.
          const beyond = at + (before ? 1.1 : -1.1);
          if (!inside(ring, axis ? t : beyond, axis ? beyond : t)) continue;
        }
        for (const [a, b] of indoors) {
          const [from, to] = [Math.max(a, marks[i]), Math.min(b, marks[i + 1])];
          if (to - from < 0.02) continue;
          const last = out.at(-1);
          if (last && last[0] === axis && last[1] === at && Math.abs(last[3] - from) < 1e-6) last[3] = to;
          else out.push([axis, at, from, to]);
        }
      }
    }
  }
  return out;
}

/** One floor of a building, 0 is the ground floor. The same building always gets the same plan. */
export function layout(b: Building, floor = 0): Layout {
  const outer = tidy(b.p, false);
  const holes = (b.o ?? []).map(o => tidy(o, true)).filter(o => o.length >= 6);
  const angle = mainAngle(outer);
  const rings = [outer, ...holes].map(r => turn(r, -angle));
  const ring = keyhole(rings[0], rings.slice(1));
  const levels = levelsOf(b);
  const whole = bounds(rings[0]);
  const size = areaOf(rings[0]);
  const hash = Math.abs(b.p[0] * 31 + b.p[1] * 17 + b.p.length);
  const style: Style =
    b.k === Kind.public || b.u ? (b.u || SCHOOL.test(b.n ?? '') ? 'classes' : 'offices')
    : b.k === Kind.house ? (size > 350 && levels > 1 ? 'flats' : size > 350 ? 'offices' : 'house')
    : BUSINESS.test(b.n ?? '') ? 'offices' : 'flats';

  const attempts: Box[][] = [];
  if (!b.w && !b.rs) {
    attempts.push(wings(ring), [whole]);
    if (!holes.length && size > 0.93 * (whole[2] - whole[0]) * (whole[3] - whole[1])) attempts.reverse();
  }
  let done: ReturnType<typeof build> = null;
  for (const boxes of attempts) if (!done && boxes.length) done = build(draft(boxes, style, levels, floor), ring, rings, floor);
  if (!done) {
    done = build({ rooms: [{ kind: 'open', box: whole }], links: [] }, ring, rings, floor);
    // Outlines too small even for a cupboard.
    done ??= { rooms: [{ kind: 'open', box: whole, p: ring, area: areaOf(ring) }], walls: [], doors: [], starts: [0] };
  }
  const world = ([x, z]: [number, number]) => turn([x, z], angle) as [number, number];
  return {
    ring: turn(ring, angle),
    rooms: done.rooms.map(r => ({ ...r, p: turn(r.p, angle) })),
    walls: done.walls.map(w => ({ ...w, a: world(w.a), b: world(w.b) })),
    doors: done.doors.map(d => { const [x, z] = world([d.x, d.z]); return { rooms: d.rooms, x, z }; }),
    starts: hash % 2 ? done.starts.toReversed() : done.starts,
    angle,
    mosque: b.w === 'mosque',
  };
}
