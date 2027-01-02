import { ARROW, laneCount, LETS, type Mark } from './lanes.ts';
import { along, type Goal, type Network, type Path, type Way } from './net.ts';
import type { Agent, Body, Halt, Kerb, Look } from './traffic.ts';

/**
 * How cars share the road. Every car lays its track some way ahead, one pose a metre, and takes poses before it drives over them:
 * - it only ever takes as far as a pose where it may stand, so a crossing is taken whole or not at all, and only when there is room behind it;
 * - a pose where somebody else may stand cannot be taken; one that somebody else will only pass can, and is driven after them.
 * Whoever took first goes first, so those who have taken their way never wait for each other in a ring, and two cars are never in one place.
 * Whoever is held up after that, by somebody on foot or by one who is stuck himself, gives the way back: no crossing is kept empty for nothing.
 */
export interface Pose {
  owner: Agent;
  /** Its number on the track: metres since the car appeared. */
  n: number;
  x: number;
  z: number;
  y: number;
  climb: number;
  heading: number;
  fx: number;
  fz: number;
  /** How sharply the track bends here, radians a metre. */
  bend: number;
  /** Speed at which it can be passed with all that follows. */
  limit: number;
  /** Others cross or join the road here. */
  crossing: boolean;
  /** Nobody else's way is blocked by a car standing here. */
  free: boolean;
  /** A zebra with lights, or the room behind the line before a crossing: nobody stops there, however long he has waited. */
  kept: boolean;
  /** Where the turn it is about to make leads: -1 left, 1 right. */
  turn: -1 | 0 | 1;
  /** The road by which the crossing it lies on was reached. */
  entry: Entry;
  state: 'planned' | 'taken' | 'gone';
  /** Its car may have to stand here. */
  stand: boolean;
  /** The order in which places are taken. */
  ticket: number;
  /** Others who took this place earlier. */
  after: Pose[];
  /** Where the pilot was, to lay another track from here. */
  pilot: Pilot;
}
interface Entry { path: Path; dir: 1 | -1; fx: number; fz: number; rank: number; turn: -1 | 0 | 1 }
/** A road between two crossings: indices of points on its path. */
interface Leg { path: Path; dir: 1 | -1; from: number; to: number; turn: -1 | 0 | 1; angle: number }
/** The point the track is steered to, and the roads it follows after that. */
export interface Pilot { route: Leg[]; s: number; /** Where on the road it is on it came in. */ since: number; offset: number; /** Metres in which it does not change lanes. */ hold: number; /** It came onto this one-way road out of one for both directions. */ forked?: boolean; /** Metre of the track where it last turned into another road. */ turned: number; /** The track ends at the goal. */ over?: boolean }

/** Metres from the middle of a narrow street at which two cars still pass each other, with the outer wheels on the verge. */
const SQUEEZE = 1.3;
const REACH = 4.5;
const TIGHTEST = 1 / 4.5;
const HORIZON = 34;
const BRAKING = 3.5;
/** Distance from the middle of a fenced place at which a car passes it, metres. */
export const FENCED = 4.8;
/** How far to the right of its line each half of a divided road lies where they part, metres. */
const FORK = 2;
const CELL = 8;

export const halfLength = (a: Body) => 2.3 + (a.long ?? 0);
export const halfWidth = (a: Body) => a.wide ?? 0.9;
const girth = (a: Body) => Math.min(SQUEEZE - 0.09, halfWidth(a) + 0.05);

/** Middles of the lanes of one direction, metres to the right of the path, from left to right. */
const lanesOf = new WeakMap<Path, { tight: number; lanes: number[] }>();
export function laneOffsets(path: Path) {
  const { tight = 0 } = path;
  let known = lanesOf.get(path);
  if (known?.tight !== tight) lanesOf.set(path, (known = { tight, lanes: layLanes(path, tight) }));
  return known.lanes;
}
function layLanes(path: Path, tight: number) {
  const usable = path.oneway ? path.width - tight : path.width / 2;
  const lanes = laneCount(path.oneway ? usable : path.width, path.oneway);
  if (!path.oneway && lanes === 1) return [Math.max(SQUEEZE, path.width / 4)];
  return Array.from({ length: lanes }, (_, i) => (i + 0.5) * (usable / lanes) - (path.oneway ? path.width / 2 - tight : 0));
}
/** How many seconds a driver waits at most for somebody to get in, and by how much he keeps nearer to the kerb there. */
const [PATIENCE, NEARER] = [25, 0.25];
/** For how many seconds the first at a light looks at the phone after it has turned green: most do not, and whoever does, does so only now and then. */
const sleeps = ({ taste, done }: Agent) => ((taste * 997 + Math.floor(done) * 0.618) % 1 < 0.13 ? 2.2 + taste * 1.8 : 0);
/** After so many of them whoever is behind has had enough. */
const ENOUGH = 1.2;
/** Metres to the line at which a car has to stop for whoever stands at this kerb to be at its front window; as of a light, see light(). */
function beside({ x, z, heading }: Kerb, at: Look) {
  const [fx, fz, dx, dz] = [Math.cos(heading), Math.sin(heading), x - at.x, z - at.z], ahead = dx * fx + dz * fz;
  return Math.cos(at.heading - heading) > 0.9 && Math.abs(dz * fx - dx * fz) < 6 && ahead > -2 ? ahead + 3.1 : Infinity;
}
/** Where one parks: beside the road, clear of those who drive past. */
export const verge = (path: Path) => Math.max(path.width / 2, SQUEEZE + 1.2) + 1.5;
const nearest = (list: number[], to: number) => list.reduce((best, l) => (Math.abs(l - to) < Math.abs(best - to) ? l : best));

const sideOf = (angle: number) => (angle > 0.6 ? 1 : angle < -0.6 ? -1 : 0);

/** Do two boxes overlap, seen from above? */
export function boxes(ax: number, az: number, afx: number, afz: number, al: number, aw: number, bx: number, bz: number, bfx: number, bfz: number, bl: number, bw: number) {
  const [dx, dz] = [bx - ax, bz - az];
  const reach = al + bl + 1.5;
  if (dx * dx + dz * dz > reach * reach) return false;
  const c = Math.abs(afx * bfx + afz * bfz);
  const s = Math.abs(afx * bfz - afz * bfx);
  return (
    Math.abs(dx * afx + dz * afz) < al + bl * c + bw * s &&
    Math.abs(dz * afx - dx * afz) < aw + bl * s + bw * c &&
    Math.abs(dx * bfx + dz * bfz) < bl + al * c + aw * s &&
    Math.abs(dz * bfx - dx * bfz) < bw + al * s + aw * c
  );
}
/** So many metres more than its own length a car keeps from a sharp bend, and what is not one: the cosine of its angle. */
const [CORNER, STRAIGHT] = [4, 0.93];
/** Room kept at each end of a car: half the step between poses and half the distance between bumpers in a queue. */
const SPARE = 1.1;
const meet = (a: Pose, b: Pose) => Math.abs(a.y - b.y) < 2.5 && boxes(a.x, a.z, a.fx, a.fz, halfLength(a.owner) + SPARE, girth(a.owner), b.x, b.z, b.fx, b.fz, halfLength(b.owner) + SPARE, girth(b.owner));

/** Is this car a whole length ahead of one that stands beside it and looks the same way? Where two lanes become one each of them would wait for the other. */
const past = (me: Pose, other: Pose) => me.fx * other.fx + me.fz * other.fz > 0.8 && (me.x - other.x) * other.fx + (me.z - other.z) * other.fz > halfLength(me.owner) + halfLength(other.owner) - 0.3;

/** Does the one who came by `other` go before the one who came by `mine`: main road, oncoming before a left turn, straight before a merge, from the right. */
export function goesFirst(other: Pick<Entry, 'fx' | 'fz' | 'rank' | 'turn'>, mine: Pick<Entry, 'fx' | 'fz' | 'rank' | 'turn'>) {
  if (Math.abs(other.rank - mine.rank) > 1.5) return other.rank > mine.rank;
  const facing = other.fx * mine.fx + other.fz * mine.fz;
  if (facing < -0.5) return mine.turn < 0 && other.turn >= 0;
  if (facing > 0.5) return mine.turn !== 0 && other.turn === 0;
  return mine.fx * other.fz - mine.fz * other.fx < 0;
}

/** Time to drive so many metres from this speed, gathering speed up to `top`. */
function seconds(speed: number, metres: number, top: number) {
  const gain = Math.max(0, top - speed) / 2.2;
  const till = ((speed + Math.max(speed, top)) / 2) * gain;
  return metres < till ? (Math.sqrt(speed * speed + 4.4 * metres) - speed) / 2.2 : gain + (metres - till) / Math.max(speed, top);
}
const NOBODY: readonly Pose[] = [];
/** From how far drivers look for arrows before a crossing, and how far apart its two halves may be, metres. */
const [SIGHT, BOX] = [110, 35];
/** Half a zebra along the road and a step more, and how far behind the line where one stops the crossing begins; metres. */
const [ZEBRA, BEHIND] = [2.2, 8];
const metres = ({ path, from, to }: Leg) => Math.abs(path.at[to] - path.at[from]);
/** The point a car steers after and the road under it, see lay(). */
const AIM = { x: 0, z: 0, dx: 0, dz: 0, y: 0, climb: 0 }, UNDER = { ...AIM };

export class Driving {
  /** What stands on the road and has to be driven round: x, z and how far from its middle a car passes it, one after another. */
  obstacles: number[] = [];
  /** Those who still stand though it has been green for a while, until somebody has looked. */
  asleep: Agent[] = [];
  private grid = { planned: new Map<number, Pose[]>(), taken: new Map<number, Pose[]>() };
  private tickets = 0;
  private net: Network;
  private random: () => number;
  constructor(net: Network, random: () => number) {
    this.net = net;
    this.random = random;
  }

  private cell = (x: number, z: number) => Math.floor(x / CELL) * 100_003 + Math.floor(z / CELL);
  private set(pose: Pose, state: Pose['state']) {
    const k = this.cell(pose.x, pose.z);
    if (pose.state !== 'gone') {
      const list = this.grid[pose.state].get(k)!;
      list[list.indexOf(pose)] = list.at(-1)!;
      list.pop();
      if (!list.length) this.grid[pose.state].delete(k);
    }
    pose.state = state;
    pose.after = [];
    if (state === 'gone') return;
    const list = this.grid[state].get(k);
    if (list) list.push(pose);
    else this.grid[state].set(k, [pose]);
  }
  /** Poses of others that lie across this one. */
  private across(pose: Pose, state: 'planned' | 'taken'): readonly Pose[] {
    // Mostly there is nobody, and it is asked thousands of times a second.
    let found: Pose[] | null = null;
    const { x, z, owner } = pose;
    const reach = halfLength(owner) + SPARE + 5.1;
    const [left, right, top, bottom] = [Math.floor((x - reach) / CELL), Math.floor((x + reach) / CELL), Math.floor((z - reach) / CELL), Math.floor((z + reach) / CELL)];
    const grid = this.grid[state];
    for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) {
      const list = grid.get(i * 100_003 + j);
      if (list) for (let k = 0; k < list.length; k++) {
        const other = list[k];
        const dx = other.x - x;
        const dz = other.z - z;
        if (dx * dx + dz * dz < reach * reach && other.owner !== owner && meet(pose, other)) (found ??= []).push(other);
      }
    }
    return found ?? NOBODY;
  }

  /** Puts a car on the road; false where there is no room for it. */
  appear(a: Agent, path: Path, dir: 1 | -1, s: number, goal: Goal | null = null) {
    const lanes = this.open({ path, dir });
    const offset = lanes[Math.floor(a.taste * 97) % lanes.length];
    let to = dir > 0 ? path.at.findIndex(d => d > s) : path.at.findLastIndex(d => d < s);
    if (to < 0) return false;
    while (!this.net.joins(path, to)) to += dir;
    const at = along(path, s);
    const [fx, fz] = [at.dx * dir, at.dz * dir];
    Object.assign(a, { path, dir, s, offset, x: at.x - fz * offset, z: at.z + fx * offset, y: at.y, climb: at.climb * dir, heading: Math.atan2(fz, fx), speed: 0, waited: 0, blocked: 0, aside: 0, leans: 0, turning: 0, braking: false, why: '', pause: 0, look: 0, red: Infinity, atRed: 0, waved: 0, known: 0, past: [], back: undefined, goal, plan: [], passed: new Set(), parked: 0 });
    a.pilot = { route: [{ path, dir, from: to, to, turn: 0, angle: 0 }], s, since: s - dir * REACH, offset, hold: 0, turned: -99 };
    a.done = 0;
    const entry: Entry = { path, dir, fx, fz, rank: 0, turn: 0 };
    const pose: Pose = { owner: a, n: 0, x: a.x, z: a.z, y: at.y, climb: a.climb!, heading: a.heading, fx, fz, bend: 0, limit: 10, crossing: false, free: !this.net.busy(path, s, halfLength(a) + SPARE) && this.stands(a.x, a.z, fx, fz, halfLength(a)) !== false, kept: false, turn: 0, entry, state: 'gone', stand: true, ticket: 0, after: [], pilot: { ...a.pilot, route: [...a.pilot.route] } };
    if (!pose.free || this.across(pose, 'taken').length || !this.stops(pose)) {
      a.path = null;
      return false;
    }
    a.track = [pose];
    a.taken = 0;
    if (!this.plan(a)) {
      a.path = null;
      a.track = [];
      return false;
    }
    this.set(pose, 'taken');
    a.crossed = this.blocks(pose);
    this.explore(a, pose);
    if (this.locks(a, a.crossed, true)) {
      this.vanish(a);
      return false;
    }
    this.take(a, 8, Infinity);
    a.speed = Math.min(6, pose.limit, Math.sqrt(2 * BRAKING * this.room(a)));
    return true;
  }
  vanish(a: Agent) {
    for (const p of a.track) this.set(p, 'gone');
    a.track = [];
    a.path = null;
    if (a.halt) a.halt.over = true;
    a.goal = a.trip = a.halt = a.fare = null;
  }
  /** Can one pull up to the edge of the road here: no lane for buses lies there, no crossing with lights? */
  pulls(path: Path, dir: 1 | -1, { x, z, dx, dz }: { x: number; z: number; dx: number; dz: number }) {
    const [lane, fx, fz] = [laneOffsets(path).at(-1)!, dx * dir, dz * dir];
    return this.open({ path, dir }).at(-1) === lane && this.stands(x - fz * lane, z + fx * lane, fx, fz, 4) === null;
  }
  /** Metres to a kerb on the way a car has chosen; Infinity when it does not come by there, or has no room left to change into that lane and to stop. */
  until({ pilot: { route, s, offset }, track, done }: Agent, { path, s: at, dir }: Kerb) {
    let far = track.at(-1)!.n - done;
    for (const [i, leg] of route.entries()) {
      const [from, to] = [i ? leg.path.at[leg.from] : s, leg.path.at[leg.to]], left = (at - from) * dir, lanes = laneOffsets(path);
      if (leg.path === path && leg.dir === dir && left > 0 && (to - at) * dir > 0) return left > 10 + (i ? lanes.at(-1)! - lanes[0] : Math.abs(lanes.at(-1)! - offset)) / 0.12 ? far + left : Infinity;
      far += Math.abs(to - from);
    }
    return Infinity;
  }
  /** Sets off from where it is parked; false when there is no way there. */
  leave(a: Agent, goal: Goal) {
    const { pilot } = a.track[0];
    a.goal = goal;
    a.passed = new Set();
    a.pilot = { ...pilot, route: [pilot.route[0]], over: false };
    a.known = 0;
    if (this.plan(a)) return true;
    a.goal = null;
    return false;
  }

  /** Cars that stand on each road: drivers go round a jam when there is another way. */
  jams = new Map<Path, number>();
  /** How much longer a metre of a road feels. */
  private ease = (a: Agent) => (path: Path) => (path.width > 12 ? 0.9 : path.oneway || path.width > 5 ? 1 : halfWidth(a) > 1.15 ? 6 : 1.25) + ((this.jams.get(path) ?? 0) * 25) / Math.max(60, path.length);
  /** Is this the road it is going to, with the place still ahead? */
  private last = ({ goal }: Agent, { path, dir }: Leg, s: number) => goal?.path === path && goal.dir === dir && (goal.s - s) * dir >= 0;
  /** Finds the way to where the car is going. */
  plan(a: Agent, other = false) {
    const leg = a.pilot.route.at(-1)!;
    a.plan = [];
    if (!a.goal || this.last(a, leg, a.pilot.route.length > 1 ? leg.path.at[leg.from] : a.pilot.s)) return true;
    const found = this.net.route(leg.path, leg.to, leg.dir, a.goal, this.ease(a), other ? id => a.passed.has(id) : undefined);
    if (found) a.plan = found.ways;
    return !!found;
  }
  /** Chooses roads for the next two hundred metres and more: on an avenue it takes that long to get from the left lane to the right one. */
  private choose(a: Agent, not?: Leg) {
    const { route, s } = a.pilot;
    let length = (route[0].path.at[route[0].to] - s) * route[0].dir;
    for (let i = 1; i < route.length; i++) length += Math.abs(route[i].path.at[route[i].to] - route[i].path.at[route[i].from]);
    while (length < 240 && route.length < 14) {
      const leg = route.at(-1)!;
      const { path, dir, to } = leg;
      if (this.last(a, leg, route.length > 1 ? path.at[leg.from] : s - dir * (REACH + 1))) return true;
      if (a.goal && !a.plan.length) this.plan(a);
      const ways = this.net.ways(path, to, dir);
      if (!ways.length) return false;
      // Where the map gives no way to the goal it just drives on.
      const way = a.plan.shift() ?? this.wander(a, ways.filter(w => w.path !== not?.path || w.dir !== not.dir));
      if (!way) return false;
      const end = this.net.until(way.path, way.i, way.dir);
      length += Math.abs(way.path.at[end] - way.path.at[way.i]);
      a.passed.add(this.net.id(way));
      route.push({ path: way.path, dir: way.dir, from: way.i, to: end, turn: sideOf(way.angle), angle: way.angle });
      not = undefined;
    }
    return true;
  }
  private wander(a: Agent, ways: Way[]): Way | undefined {
    // Most go straight on, and along the bigger roads.
    const weights = ways.map(({ path, angle }) => ((Math.abs(angle) < 0.6 ? 3 : 1) * Math.min(14, path.width)) / this.ease(a)(path));
    let ticket = this.random() * weights.reduce((x, y) => x + y, 0);
    return ways[weights.findIndex(w => (ticket -= w) <= 0)] ?? ways[0];
  }
  private arrows = new Map<string, Mark[]>();
  private marks = new Map<number, Mark[]>();
  /** What has been read from the arrows so far, by road; the lanes for everybody, and those for every way on from every crossing. */
  private read = new WeakMap<Path, Map<number, number[] | null>>();
  /** The arrows in a square of the city; without any it is left behind. Drivers choose their lanes by them. */
  paint(square: string, marks?: Mark[]) {
    if (!marks?.length && !this.arrows.has(square)) return;
    if (marks?.length) this.arrows.set(square, marks);
    else this.arrows.delete(square);
    this.marks.clear();
    for (const mark of [...this.arrows.values()].flat()) {
      const k = this.cell(mark.x, mark.z), list = this.marks.get(k);
      if (list) list.push(mark);
      else this.marks.set(k, [mark]);
    }
    this.read = new WeakMap();
  }
  /** Where nobody stops: from so many metres before a place to so many behind it, in the direction dx, dz, or in both. */
  private clear = new Map<number, { x: number; z: number; dx: number; dz: number; half: number; from: number; to: number; both: boolean }[]>();
  /**
   * What cars leave free at crossings with lights, `walks` and `stops` as in Transport: the zebras, or those on foot would have green for nothing, and the
   * room behind the line: who cannot get over the crossing waits before it.
   */
  keepFree(walks: number[], stops: number[]) {
    this.clear.clear();
    for (const list of [walks, stops]) for (let i = 0; i < list.length; i += 5) {
      const [x, z, degrees, width] = list.slice(i, i + 4), k = this.cell(x, z), angle = (degrees * Math.PI) / 180, both = list === walks;
      this.clear.set(k, [...(this.clear.get(k) ?? []), { x, z, dx: Math.cos(angle), dz: Math.sin(angle), half: width / 20, from: both ? ZEBRA : -0.4, to: both ? ZEBRA : BEHIND, both }]);
    }
  }
  /** May a car stand here, so many metres from its middle to its bumpers? Right before the line of a light always; not where others are to go; null where nothing is said. */
  private stands(x: number, z: number, fx: number, fz: number, long: number): boolean | null {
    if (!this.clear.size) return null;
    let may: boolean | null = null;
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)], reach = Math.ceil(16 / CELL);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const o of this.clear.get((cx + i) * 100_003 + cz + j) ?? []) {
      const [dx, dz] = [x - o.x, z - o.z], way = fx * o.dx + fz * o.dz, ahead = (dx * o.dx + dz * o.dz) * (way < 0 ? -1 : 1);
      if ((o.both ? Math.abs(way) : way) < 0.6 || Math.abs(dz * o.dx - dx * o.dz) > o.half + 0.5) continue;
      // Behind somebody who has stopped short one stands up to a metre before the place one has chosen.
      if (ahead > -long - o.from && ahead < long + o.to + 1) may ??= false;
      else if (!o.both && ahead > -long - 2.6 && ahead < 0) may = true;
    }
    return may;
  }
  private known(path: Path, key: number, find: () => number[] | null) {
    let known = this.read.get(path);
    if (!known) this.read.set(path, (known = new Map()));
    let lanes = known.get(key);
    if (lanes === undefined) known.set(key, (lanes = find()));
    return lanes;
  }
  /** The arrows in the lanes of a road near `s`, for those who drive that way: the lane and what its arrow says. */
  private *around({ path, dir }: Pick<Leg, 'path' | 'dir'>, s: number): Generator<[lane: number, kind: number]> {
    const at = along(path, s), lanes = laneOffsets(path), half = (lanes[1] - lanes[0] || 3.4) * 0.45, [cx, cz] = [Math.floor(at.x / CELL), Math.floor(at.z / CELL)], reach = Math.ceil(path.width / CELL);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const { x, z, fx, fz, kind } of this.marks.get((cx + i) * 100_003 + cz + j) ?? []) {
      const [dx, dz] = [x - at.x, z - at.z];
      if ((fx * at.dx + fz * at.dz) * dir < 0.9 || Math.abs(dx * at.dx + dz * at.dz) > 2.5) continue;
      const aside = (dz * at.dx - dx * at.dz) * dir, lane = lanes.findIndex(o => Math.abs(o - aside) < half);
      if (lane >= 0) yield [lane, kind];
    }
  }
  /** The lanes of a road that are not for buses. */
  private open(leg: Pick<Leg, 'path' | 'dir'>): number[] {
    const { path, dir } = leg, lanes = laneOffsets(path);
    if (lanes.length < 2 || !this.marks.size) return lanes;
    return this.known(path, dir, () => {
      for (let s = 2; s < Math.min(path.length, 400); s += 4) for (const [lane, kind] of this.around(leg, s)) if (kind === ARROW.bus && lane === lanes.length - 1) return lanes.slice(0, -1);
      return lanes;
    })!;
  }
  /** From which lanes the arrows let one go on that way at the crossing where this leg ends. Null where there are none. */
  private painted(leg: Leg, turn: number): number[] | null {
    const { path, dir, to } = leg;
    return this.known(path, (to + 1) * 8 + (dir > 0 ? 4 : 0) + turn + 1, () => {
      const lanes = laneOffsets(path), says = new Map<number, number>();
      for (let back = 6; back < 80 && says.size < lanes.length; back += 4) {
        const s = path.at[to] - dir * back;
        if (s < 0 || s > path.length) break;
        for (const [lane, kind] of this.around(leg, s)) if (!says.has(lane) && kind !== ARROW.bus) says.set(lane, kind);
      }
      const may = [...says].filter(([, kind]) => LETS[kind].includes(turn)).map(([lane]) => lanes[lane]).sort((a, b) => a - b);
      return may.length ? may : null;
    });
  }
  /** The lanes the arrows before the next crossing leave to somebody on this way, as they are on the road he is on now, and where he goes there. */
  private told({ route, s }: Pilot, from: number): { may: number[]; turn: number } | null {
    if (!this.marks.size) return null;
    let far = from ? metres(route[from]) : Math.abs(route[0].path.at[route[0].to] - s);
    for (let i = from; i < route.length - 1 && far < SIGHT; i++) {
      // The two halves of an avenue that is crossed count as one crossing.
      let turn = 0;
      for (let k = i + 1, on = 0; route[k] && on < BOX && !turn; k++) {
        turn = route[k].turn;
        on += metres(route[k]);
      }
      const may = this.painted(route[i], turn);
      if (may) {
        const [there, here] = [laneOffsets(route[i].path), laneOffsets(route[from].path)];
        return there.length === here.length ? { may: may.map(o => here[there.indexOf(o)]), turn } : null;
      }
      if (route[i + 1].turn) return null;
      far += metres(route[i + 1]);
    }
    return null;
  }
  /** The lane to be in: where there are arrows, as they say, or else for the first turn ahead; on a wide road one turns from two lanes, each into its own. `side` is the turn that led to leg `from`. */
  private lane(pilot: Pilot, from = 0, side: number = 0) {
    const { route, offset } = pilot, lanes = this.open(route[from]), told = this.told(pilot, from);
    const turn = route.slice(from + 1, from + (from ? 3 : 14)).find(l => l.turn)?.turn ?? side;
    const fit = lanes.length < 3 ? 1 : 2, free = told?.may ?? lanes;
    // Straight on here and off at the next one: in the lane of the two that leads there.
    const wide = told ? (told.turn === turn ? free.length : 1) : fit;
    const list = turn > 0 ? free.slice(-wide) : turn < 0 ? free.slice(0, wide) : free;
    let near = offset;
    if (side) {
      const before = laneOffsets(route[0].path);
      const i = before.indexOf(nearest(before, offset));
      near = side < 0 ? lanes[Math.min(i, lanes.length - 1)] : lanes[Math.max(0, lanes.length - before.length + i)];
    }
    return nearest(list, near);
  }

  /**
   * Metres further to the right near a fork, where a road for both directions divides into two one-way ones: the map has both begin on one line, and those
   * who meet there would drive at each other.
   */
  private apart({ route: [{ path, dir, to }, next], s, since, forked }: Pilot) {
    if (!path.oneway) return 0;
    const ahead = next && !next.turn && !next.path.oneway ? (path.at[to] - s) * dir : Infinity, behind = forked ? (s - since) * dir : Infinity;
    return FORK * Math.max(0, Math.min(1, 1 - Math.min(ahead, behind) / 25));
  }

  /** Lays one more metre of track, steering after a point on the lane that keeps a few metres ahead, as a real car does. False at the end of the road. */
  private lay(a: Agent) {
    const { pilot } = a;
    if (pilot.over) return false;
    const last = a.track.at(-1)!;
    let [x, z, away, y, climb, astray, pushed] = [0, 0, 0, 0, 0, 0, false];
    for (let tries = 0; ; tries++) {
      const { path, dir, to } = pilot.route[0];
      const at = along(path, pilot.s, AIM);
      const [dx, dz] = [at.dx * dir, at.dz * dir];
      const over = dir * (pilot.s < 0 ? pilot.s : Math.max(0, pilot.s - path.length));
      const right = pilot.offset + this.apart(pilot);
      [x, z] = [at.x + dx * over - dz * right - last.x, at.z + dz * over + dx * right - last.z];
      pushed = false;
      for (let i = 0; i < this.obstacles.length; i += 3) {
        // Aim beside it, on the side the lane is on already.
        const [ox, oz] = [last.x + x - this.obstacles[i], last.z + z - this.obstacles[i + 1]];
        const [ahead, aside, round] = [ox * dx + oz * dz, oz * dx - ox * dz, this.obstacles[i + 2]];
        if (Math.abs(ahead) > 12 || Math.abs(aside) > round) continue;
        const sides = (aside < 0 ? [-round, round] : [round, -round]).map(v => v - aside), fits = sides.find(v => Math.abs(right + v) < path.width / 2 - 0.8);
        // Round a car that stands there only on the asphalt: it will drive on, a fenced place will not.
        if (fits === undefined && round < FENCED) continue;
        const push = fits ?? sides[0];
        x -= dz * push;
        z += dx * push;
        pushed = true;
      }
      away = Math.hypot(x, z);
      astray = Math.abs(x * dz - z * dx);
      // As high as the road is here, not as it looks from the point ahead: behind the top of a ramp that would be a jump.
      const back = Math.min(away, REACH);
      const here = (pilot.s - pilot.since) * dir > back ? along(path, pilot.s - dir * back, UNDER) : null;
      climb = (here ?? at).climb * dir;
      y = here?.y ?? at.y - climb * back;
      // The point always moves on, or a car could circle round it for ever.
      if ((away >= REACH && tries) || tries > 60) break;
      const step = tries ? Math.max(0.3, REACH - away) : 0.5;
      pilot.s += dir * step;
      pilot.hold -= step;
      this.choose(a);
      const goal = pilot.route.length === 1 && this.last(a, pilot.route[0], pilot.s - dir * (REACH + 1)) ? a.goal! : null;
      const left = goal ? (goal.s - pilot.s) * dir : Infinity;
      const pull = left < 16;
      const halt = a.halt?.path === path && a.halt.dir === dir ? (a.halt.s - pilot.s) * dir : Infinity;
      const wanted = pull ? verge(path) - pilot.offset : halt > -8 && halt < 80 ? laneOffsets(path).at(-1)! + NEARER - pilot.offset : pilot.hold > 0 ? 0 : this.lane(pilot) - pilot.offset;
      const slope = pull ? 0.25 : 0.12;
      pilot.offset += Math.max(-slope * step, Math.min(slope * step, wanted));
      if (goal) {
        if (left > -REACH) continue;
        last.free = pilot.over = true;
        return false;
      }
      const next = pilot.route[1];
      if (!next) {
        if ((pilot.s - path.at[to]) * dir < 0) continue;
        return false;
      }
      // The lanes of the two roads meet before the middle of the crossing on the way right and behind it on the way left.
      const [sin, cos] = [Math.sin(next.angle), Math.cos(next.angle)];
      const crossing = Math.abs(sin) > 0.3;
      // Straight on at a fork they are the same lanes, counted from another middle.
      const shift = next.turn ? 0 : (path.oneway ? FORK : 0) - (next.path.oneway ? FORK : 0);
      const offset = crossing || cos < 0 ? this.lane({ ...pilot, offset: pilot.offset + shift }, 1, next.turn) : pilot.offset + shift;
      const [before, after] = [pilot.offset + Math.max(0, shift), offset + Math.max(0, -shift)];
      const clip = (v: number) => Math.max(-22, Math.min(22, v));
      const out = crossing ? clip((before * cos - after) / sin) : 0;
      if ((pilot.s - path.at[to]) * dir < out) continue;
      pilot.s = pilot.since = next.path.at[next.from] + next.dir * (crossing ? clip((before - after * cos) / sin) : 0);
      pilot.offset = offset;
      pilot.forked = shift < 0;
      if (next.turn) pilot.turned = last.n;
      pilot.route.shift();
    }
    const { path, dir, to } = pilot.route[0];
    const angle = Math.atan2(z, x) - last.heading;
    const left = Math.atan2(Math.sin(angle), Math.cos(angle));
    const aim = Math.abs(left) > 1.4 ? Math.sign(left) * TIGHTEST : (2 * Math.sin(left)) / away;
    const bend = Math.max(-TIGHTEST, Math.min(TIGHTEST, Math.max(last.bend - 0.12, Math.min(last.bend + 0.12, aim))));
    const heading = last.heading + bend;
    const rest = (path.at[to] - pilot.s) * dir;
    const wanted = this.lane(pilot) - pilot.offset;
    const turn = pilot.route[1]?.turn && rest < 28 ? pilot.route[1].turn : Math.abs(bend) > 0.05 ? (Math.sign(bend) as 1 | -1) : Math.abs(wanted) > 0.8 ? (Math.sign(wanted) as 1 | -1) : 0;
    // Where the other lane is close, only exactly on its own one does it leave room for those coming the other way.
    const straight = path.oneway || path.width > 8 ? Math.abs(bend) < 0.05 : Math.abs(bend) < 0.02 && astray < 0.15;
    const crossing = this.net.busy(path, pilot.s - dir * REACH, halfLength(a) + SPARE);
    // Half on the road and half beside it one stands in the way.
    const aside = pilot.offset > laneOffsets(path).at(-1)! + 0.3;
    const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
    const [nx, nz] = [last.x + Math.cos(last.heading + bend / 2), last.z + Math.sin(last.heading + bend / 2)], may = this.stands(nx, nz, fx, fz, halfLength(a)), free = !pushed && straight && !aside && (may ?? !crossing);
    // Nobody stops with the nose in a sharp bend of a street of two lanes, or with the tail in it: whoever comes the other way needs all of it.
    let clear = free;
    if (!path.oneway && path.width <= 8) for (let k = a.track.length - 1, far = halfLength(a) + SPARE + CORNER; k >= 0 && last.n + 1 - a.track[k].n <= far; k--) {
      const before = a.track[k];
      if (before.fx * fx + before.fz * fz > STRAIGHT) continue;
      clear = false;
      if (before.state === 'planned') before.free = false;
    }
    const top = path.width > 12 ? 15 : !path.oneway && path.width < 5 ? 7.5 : 10;
    const pose: Pose = {
      owner: a, n: last.n + 1, x: nx, z: nz, y, climb, heading, fx, fz, bend, crossing, free: clear, kept: may === false, turn,
      limit: Math.min(top, Math.sqrt(2.4 / Math.max(0.001, Math.abs(bend)))),
      entry: clear ? { path, dir, fx, fz, rank: path.oneway ? path.width : path.width / 2, turn } : last.free ? { ...last.entry, turn } : last.entry,
      state: 'gone', stand: false, ticket: 0, after: [], pilot: { ...pilot, route: [...pilot.route] },
    };
    a.track.push(pose);
    this.set(pose, 'planned');
    for (const o of this.across(pose, 'taken')) if (o.stand) o.owner.crossed.add(a);
    // Slow down in time for a bend.
    for (let i = a.track.length - 2; i >= 0; i--) {
      const most = Math.sqrt(a.track[i + 1].limit ** 2 + 2 * 2.2);
      if (a.track[i].limit <= most) break;
      a.track[i].limit = most;
    }
    return true;
  }
  /** The pose with this number, laid when needed. */
  private pose(a: Agent, n: number): Pose | undefined {
    const first = a.track[0].n, far = Math.ceil(halfLength(a) + SPARE + CORNER);
    // Whether one may stand there is known only when the way is laid past the next bend.
    while (n + far - first >= a.track.length && this.lay(a));
    return a.track[n - first];
  }

  /** Takes the way ahead as far as pose `need`, but not beyond `red`. Says what is in the way. */
  private take(a: Agent, need: number, red: number, patient = true): Agent['why'] {
    const ring = a.blocked > 4 && this.locks(a, a.crossed, true);
    let far = need;
    while (a.taken < far) {
      const run: Pose[] = [];
      const before: (readonly Pose[])[] = [];
      let crossed: Set<Agent> | null = null;
      let edge = 0;
      while (!crossed && run.length < 120) {
        const p = this.pose(a, a.taken + run.length + 1);
        if (!p) {
          // The road ends, or this is where it parks.
          if (run.at(-1)?.free) crossed = this.stops(run.at(-1)!);
          break;
        }
        if (p.n > red) {
          // At the line before a light one may stand though others join close by.
          crossed = run.length ? this.stops(run.at(-1)!) : null;
          if (!crossed || this.locks(a, crossed)) return a.taken < need ? 'red' : '';
          break;
        }
        const all = this.across(p, 'taken'), others = all.length ? all.filter(o => !(o.stand && past(p, o))) : all;
        if (others.some(o => o.stand)) break;
        run.push(p);
        before.push(others);
        // Where crossings follow one another without a break it stops wherever it is in nobody's way just now.
        if (p.free || run.length > 60 || (a.blocked > 4 && !p.kept)) {
          crossed = this.stops(p);
          if (crossed && this.locks(a, crossed)) crossed = null;
        }
        // One of a ring that waits for itself edges forward to where it holds up only those who do not hold it up.
        if (ring && run.length < 40 && !crossed) {
          this.explore(a, p);
          if (!this.locks(a, this.blocks(p), true)) edge = run.length;
        }
      }
      if (!crossed && edge) {
        run.length = before.length = edge;
        crossed = this.blocks(run[edge - 1]);
      }
      if (!crossed) return a.taken < need ? 'full' : '';
      const last = run.at(-1)!;
      this.explore(a, last);
      const crossing = run.length > 1;
      if (crossing && patient && this.gives(a, run)) return a.taken < need ? 'yield' : '';
      a.track[a.taken - a.track[0].n].stand = false;
      const ticket = this.turnOf(a, run, before);
      run.forEach((p, i) => {
        this.set(p, 'taken');
        p.ticket = ticket;
        p.after = before[i].filter(o => o.ticket < ticket);
        for (const o of before[i]) if (o.ticket > ticket) o.after.push(p);
      });
      last.stand = true;
      a.taken = last.n;
      a.crossed = crossed;
      // Behind the crossing it makes room at once for two more, or they would have to wait until it has got there.
      // Where there is no such place behind it, as on a small ring, it would go on taking the way for ever.
      if (crossing && last.free) far = Math.max(far, Math.min(last.n + 16, need + 120));
    }
    return '';
  }

  /**
   * The place in the order in which cars pass: after all who have taken a piece of the same way, but before those of the last of them
   * who will not have come to it by the time this one is through. One order for all, so nobody waits for himself.
   */
  private turnOf(a: Agent, run: Pose[], before: (readonly Pose[])[]) {
    const rivals = new Map<Agent, { first: number; last: number; near: number; through: number }>();
    let least = a.track[a.taken - a.track[0].n].ticket;
    before.forEach((list, i) => {
      for (const o of list) {
        // It leaves this place only when it gets to the next one.
        const last = o.owner.track[o.n + 1 - o.owner.track[0].n].ticket;
        const r = rivals.get(o.owner);
        if (!r) rivals.set(o.owner, { first: o.ticket, last, near: o.n, through: run[i].n });
        else Object.assign(r, { first: Math.min(r.first, o.ticket), last: Math.max(r.last, last), near: Math.min(r.near, o.n), through: run[i].n });
        // Whoever goes over the place where this one will stand goes first.
        if (i === run.length - 1) least = Math.max(least, last);
      }
    });
    const later = [...rivals].filter(([b, r]) => {
      const metres = r.near - b.done;
      const inTime = seconds(a.speed, r.through + 1 - a.done, 6) < seconds(b.speed, metres, 12) + (b.speed < 0.5 ? 2 : 0);
      if (inTime && b.waited < 20 && metres > (b.speed * b.speed) / (2 * BRAKING) + 2) return true;
      least = Math.max(least, r.last);
      return false;
    });
    // Those who go before somebody it has to let through go before it as well.
    for (let i; (i = later.findIndex(([, r]) => r.first <= least)) >= 0; later.splice(i, 1)) least = Math.max(least, later[i][1].last);
    return later.length ? (least + Math.min(...later.map(([, r]) => r.first))) / 2 : ++this.tickets;
  }
  /** Those who would have to wait behind a car standing at this pose; null when it would stand across the way of somebody who comes from the side. */
  private stops(at: Pose) {
    const found = new Set<Agent>();
    for (const p of this.across(at, 'planned')) {
      const along = p.fx * at.fx + p.fz * at.fz;
      if (along < 0.6) return null;
      // Nor before somebody from another lane who has waited longer: it would never get in.
      const { blocked } = p.owner;
      if (blocked > 12 && blocked > at.owner.blocked && (along < 0.94 || Math.abs((p.z - at.z) * at.fx - (p.x - at.x) * at.fz) > 0.7)) return null;
      found.add(p.owner);
    }
    return found;
  }
  /** Whose way is blocked by a car standing at this pose. */
  private blocks(at: Pose) {
    return new Set(this.across(at, 'planned').map(p => p.owner));
  }
  /** Lays the way from one place to stop to the next. Without knowing it two cars could stop across the ways each of them takes from there. */
  private explore(a: Agent, from: Pose) {
    if (a.known >= from.n + 20) return;
    for (let n = from.n + 24; n < from.n + 120; n++) {
      const p = this.pose(a, n);
      if (p && !(p.free && this.stops(p))) continue;
      a.known = n;
      return;
    }
  }
  /** Would the car, having stopped where it blocks these, wait for itself: one of them blocks another who blocks a third who blocks it? */
  private locks(a: Agent, crossed: Set<Agent>, all = false) {
    const seen = new Set<Agent>();
    const list = [...crossed].filter(b => all || !a.crossed.has(b));
    for (let b = list.pop(); b; b = list.pop()) {
      if (b === a) return true;
      if (seen.has(b)) continue;
      seen.add(b);
      list.push(...b.crossed);
    }
    return false;
  }
  /** Must it let somebody pass who is about to drive over this crossing? */
  private gives(a: Agent, run: Pose[]) {
    const mine = run[0].entry;
    const time = (run.at(-1)!.n - a.done) / Math.max(4.5, a.speed) + 1;
    for (const p of run) for (const { owner: b, entry, n } of this.across(p, 'planned')) {
      if (b.speed < 1 || b.held || (entry.path === mine.path && entry.dir === mine.dir)) continue;
      if ((n - b.done) / b.speed < time && goesFirst(entry, mine)) return true;
    }
    return false;
  }
  /**
   * Gives back what it took beyond pose n, if it can stand there. The next ones in the queue behind it, who have taken that place after it, give it back first;
   * nobody from the side does: stopping there he would close its way, and it his.
   */
  private back(a: Agent, n: number, deep = 0): boolean {
    const at = a.track[n - a.track[0].n];
    if (!at) return false;
    for (const o of this.across(at, 'taken')) {
      if (o.state !== 'taken' || (o.ticket <= at.ticket && !o.stand)) continue;
      const b = o.owner, stops = Math.ceil(b.done + (b.speed * b.speed) / 10 - 1e-6);
      const [dx, dz] = [at.x - b.x, at.z - b.z], behind = dx * at.fx + dz * at.fz, aside = Math.abs(dz * at.fx - dx * at.fz);
      const follows = behind > 4 && aside < 0.5 + behind / 5 && o.fx * at.fx + o.fz * at.fz > 0.94;
      if (o.ticket <= at.ticket || !follows || deep > 20 || o.n <= stops || !this.back(b, stops, deep + 1)) return false;
    }
    const crossed = this.blocks(at);
    if (this.locks(a, crossed, true)) return false;
    for (const p of a.track) if (p.n > n && p.state === 'taken') {
      this.set(p, 'planned');
      p.stand = false;
    }
    at.stand = true;
    a.taken = n;
    a.crossed = crossed;
    return true;
  }

  /** Does it stand at pose `here`, before an empty crossing, for the sake of somebody who stands as well and has not come near it yet? */
  private idle(a: Agent, here: number) {
    for (let n = here; n <= Math.min(a.taken, here + 2); n++) {
      if (a.track[n - a.track[0].n].after.some(o => o.state === 'taken' && o.owner.speed < 0.3 && o.n - o.owner.done > 5)) return n > here;
    }
    return false;
  }
  /** Metres it may still drive behind those who go first. */
  private room(a: Agent) {
    const first = a.track[0].n;
    for (let n = Math.floor(a.done) + 1; n <= a.taken; n++) {
      const pose = a.track[n - first];
      if (!pose.after.length) continue;
      pose.after = pose.after.filter(o => o.state === 'taken' && o.ticket < pose.ticket); // it may have been given back and taken again
      let wait = 0;
      for (const o of pose.after) wait = Math.max(wait, o.n + 1 - o.owner.done);
      // The part of the last metre that is already clear: otherwise it would go by jerks.
      if (wait) return Math.max(0, n - Math.min(1, wait) - a.done);
    }
    return a.taken - a.done;
  }
  /** Metres along the track to somebody who does not take part in this: a person, a bus, a train, the visitor. */
  private obstacle(a: Agent, around: Iterable<Body>) {
    const first = a.track[0].n;
    let best = Infinity;
    const far = (a.speed * a.speed) / (2 * BRAKING) + 12;
    for (const o of around) {
      const [dx, dz] = [o.x - a.x, o.z - a.z];
      if (Math.abs(dx) > far + 6 || Math.abs(dz) > far + 6 || o === a || Math.abs((o.y ?? 0) - (a.y ?? 0)) > 3 || ('track' in o && !o.slim)) continue;
      const [fx, fz] = [Math.cos(o.heading), Math.sin(o.heading)];
      const [ahead, aside] = [dx * Math.cos(a.heading) + dz * Math.sin(a.heading), dz * Math.cos(a.heading) - dx * Math.sin(a.heading)];
      if (Math.abs(ahead) > far + halfLength(o) || Math.abs(aside) > far) continue;
      // Somebody who walks past does not hold it up, somebody right before its bumper or under it does.
      if (o.slim ? ahead < -halfLength(a) || (ahead < halfLength(a) && Math.abs(aside) > halfWidth(a) + 0.2) : ahead < 0 && Math.abs(aside) > 1.5) continue;
      // Where somebody on foot is now and in a second.
      for (const soon of o.slim ? [0, 0.5, 1] : [0]) {
        const [x, z] = [o.x + fx * o.speed * soon, o.z + fz * o.speed * soon];
        for (let n = Math.floor(a.done); n < Math.min(best, a.done + far) && n - first < a.track.length; n++) {
          const p = a.track[n - first];
          if (!boxes(p.x, p.z, p.fx, p.fz, halfLength(a) + 0.5, halfWidth(a) + 0.15, x, z, fx, fz, o.slim ? 0.3 : halfLength(o) + 1, o.slim ? 0.3 : halfWidth(o))) continue;
          if (!o.asks || n - 1 - a.done > (a.speed * a.speed) / 6) best = Math.min(best, Math.max(0, n - 1));
          break;
        }
      }
    }
    return best - a.done;
  }

  /** Metres to the light it has to stop at. `stop` tells it for somebody standing somewhere and looking somewhere. */
  private light(a: Agent, stop: (at: Look) => number) {
    const first = a.track[0].n;
    const here = Math.floor(a.done) - first;
    if (a.done < a.waved) return Infinity;
    // Seen from afar round a bend a light may seem to stand on another road: only what the car will see right before it counts.
    let red = Infinity;
    for (let i = here; i < a.track.length && red === Infinity; i += 5) {
      const p = a.track[i], metres = stop(p);
      if (metres < 12) red = p.n - a.done + metres;
    }
    // No light is red for so long: it stands before two that are never green together. When the near one is green, it drives past both.
    if (a.atRed > 34 && red > 12) {
      a.waved = a.done + red + 5;
      return Infinity;
    }
    // The bumper stays short of the line.
    red -= halfLength(a) + 0.8;
    if ((a.speed * a.speed) / 12 > red + 1.2) return Infinity;
    // It changed after the way over the crossing was taken.
    if (a.done + red > a.taken - 1.5) return red;
    // Where it can stop at the earliest: one that stands at the line already, a hand's breadth too far, stays right there.
    const least = Math.max(first, Math.ceil(a.done + (a.speed * a.speed) / 10 - 1e-6));
    for (let n = Math.max(least, Math.floor(a.done + Math.min(red, this.room(a)))); n >= least; n--) if (this.back(a, n)) return Math.max(0, red);
    return Infinity;
  }

  /** Stands at the kerb until they are in or out, and drives on when it takes too long or the place is behind it. */
  private wait(a: Agent, halt: Halt, dt: number) {
    const ahead = (halt.x - a.x) * Math.cos(halt.heading) + (halt.z - a.z) * Math.sin(halt.heading);
    if (a.speed < 0.05 && Math.abs(ahead) < 2) halt.stood += dt;
    halt.over ||= halt.stood > PATIENCE || (ahead < -3 && Math.hypot(halt.x - a.x, halt.z - a.z) < 12);
    if (!halt.over) return;
    a.halt = null;
    a.look = 0;
  }

  /** One step of a car. False when its road has ended. */
  drive(a: Agent, dt: number, stop: ((at: Look) => number) | undefined, urgent: boolean, around: Iterable<Body>) {
    if (a.back !== undefined) {
      this.backUp(a, dt);
      return true;
    }
    if (a.parked > 0) {
      a.parked -= dt;
      return true;
    }
    while (a.track.length < HORIZON && this.lay(a));
    const first = a.track[0].n;
    const stopping = (a.speed * a.speed) / (2 * BRAKING);
    a.look -= dt;
    if (a.look <= 0) {
      a.look = 0.1;
      const { halt } = a, line = halt ? (at: Look) => Math.min(stop?.(at) ?? Infinity, beside(halt, at)) : stop;
      const next = urgent || !line ? Infinity : a.done + this.light(a, line), before = a.dozes;
      a.dozes = next === Infinity && a.atRed > 4 && !halt && before < sleeps(a) ? before + 0.1 : 0;
      if (a.dozes) { if (before < ENOUGH && a.dozes >= ENOUGH) this.asleep.push(a); }
      else {
        a.red = next;
        if (before) a.atRed = 0;
      }
    }
    const red = a.red - a.done;
    if (a.halt) this.wait(a, a.halt, dt);
    // One who found the way taken looks again a little later, not every frame.
    a.pause -= dt;
    if (a.pause <= 0) {
      a.why = this.take(a, a.done + stopping + 3 + a.speed * 0.5, a.red, !urgent && a.blocked < 9);
      if (a.why === 'full' || a.why === 'yield') a.pause = 0.2;
    }
    const { why } = a;
    a.held = why === 'red' || why === 'full';
    // A red light in between does not take away its turn: others would slip in before it at every green.
    a.blocked = a.speed < 0.3 && why ? a.blocked + (why === 'red' ? 0 : dt) : 0;
    if (a.blocked > 9 && why === 'full' && a.blocked % 4 < dt) {
      this.detour(a);
      if (a.blocked > 12 && this.locks(a, a.crossed, true)) this.retreat(a);
      if (a.back !== undefined) return true;
    }
    const second = a.waited > 0 && Math.floor(a.waited) !== Math.floor(a.waited - dt);
    // Others may have laid their way across this place since.
    if (second) a.crossed = this.blocks(a.track[a.taken - first]);
    const room = this.room(a), body = this.obstacle(a, around);
    const free = Math.min(room, red, body);
    // It has taken its way and stands, for somebody who is stuck himself or before somebody on foot, and a crossing stays empty for nothing:
    // it gives the way back and asks again, in the second case a little later.
    if (second && a.waited > 2 && why === '') {
      const foot = body < 3 && body < room, here = Math.ceil(a.done - 1e-6);
      if ((foot || this.idle(a, here)) && this.back(a, here)) a.pause = foot ? 1 : 0;
    }
    const keen = urgent ? 1.5 : 0.85 + a.taste * 0.3;
    const wanted = Math.min(a.track[Math.floor(a.done) - first].limit * keen, Math.sqrt(2 * BRAKING * Math.max(0, free)));
    const change = Math.max(-8 * dt, Math.min(2.5 * dt, wanted - a.speed));
    a.braking = a.speed + change < 0.3 || change < -0.8 * dt;
    a.speed = Math.max(0, a.speed + change);
    const step = Math.min(a.speed * dt, room);
    if (step < a.speed * dt) a.speed = 0;
    a.waited = a.speed < 0.3 ? a.waited + dt : 0;
    a.atRed = a.speed < 0.3 && why === 'red' ? a.atRed + dt : 0;
    a.done += step;
    while (a.track.length > 1 && a.done > a.track[0].n + 1 - 1e-6) {
      const p = a.track.shift()!;
      this.set(p, 'gone');
      a.past = [...a.past.slice(-15), p];
    }
    a.done = Math.max(a.done, a.track[0].n);
    // On a narrow street it keeps to the middle until somebody comes the other way.
    const lean = Math.max(-0.12 * step, Math.min(0.12 * step, (a.track[0].free && room > 14 && a.done > 14 ? a.leans : 0) - a.aside));
    this.show(a, lean, step);
    if (a.track.length > 1 || why !== 'full') return true;
    if (!a.goal?.path) return false;
    // Arrived.
    a.goal = null;
    a.parked = 15 + this.random() * 45;
    Object.assign(a, { speed: 0, waited: 0, blocked: 0, turning: 0, braking: false });
    return true;
  }
  /** Puts the car where it has got to on its track. */
  private show(a: Agent, lean = 0, step = 0) {
    const i = Math.floor(a.done) - a.track[0].n;
    const [p, q] = [a.track[i], a.track[i + 1]];
    const t = a.done - p.n;
    const bend = q ? q.bend * t : 0;
    a.aside += lean;
    a.x = p.x + Math.cos(p.heading + bend / 2) * t + p.fz * a.aside;
    a.z = p.z + Math.sin(p.heading + bend / 2) * t - p.fx * a.aside;
    a.heading = p.heading + bend - (step > 0.001 ? Math.atan(lean / step) : 0);
    a.y = p.y + ((q?.y ?? p.y) - p.y) * t;
    a.climb = p.climb;
    a.turning = p.turn;
    a.path = p.pilot.route[0].path;
    a.dir = p.pilot.route[0].dir;
  }

  /** Nose to nose and neither can go on: one backs up to where it is in nobody's way. */
  private retreat(a: Agent) {
    const free: Pose[] = [];
    for (let i = a.past.length - 1; i >= 0; i--) {
      const p = a.past[i];
      if (this.across(p, 'taken').length) return;
      free.unshift(p);
      const crossed = this.blocks(p);
      if (free.length < 3 || this.locks(a, crossed, true)) continue;
      for (const o of a.track) if (o.n > a.done && o.state === 'taken') this.set(o, 'planned');
      a.track.forEach(o => (o.stand = false));
      this.tickets++;
      for (const o of free) {
        this.set(o, 'taken');
        o.ticket = this.tickets;
      }
      a.track.unshift(...free);
      a.past.length = i;
      p.stand = true;
      a.taken = a.back = p.n;
      a.crossed = crossed;
      return;
    }
  }
  private backUp(a: Agent, dt: number) {
    a.done = Math.max(a.back!, a.done - 1.4 * dt);
    a.speed = a.done > a.back! ? -1.4 : 0;
    a.waited = a.blocked = 0;
    for (const p of a.track) if (p.n > a.done + 1 && p.state === 'taken') this.set(p, 'planned');
    this.show(a);
    if (a.speed) return;
    a.back = undefined;
    a.pause = 4; // the other one goes first
  }

  /** Something stands on the road now: whoever comes here lays the way anew from the last place that is taken, and goes round it. */
  relay(agents: Agent[], { x, z }: { x: number; z: number }) {
    for (const a of agents) {
      if (!a.path || a.parked > 0 || a.back !== undefined || !a.track.some(p => p.n > a.taken && Math.hypot(p.x - x, p.z - z) < 7)) continue;
      const i = a.taken - a.track[0].n, from = a.track[i];
      for (const p of a.track.splice(i + 1)) this.set(p, 'gone');
      a.pilot = { ...from.pilot, route: [...from.pilot.route] };
      a.known = 0;
      if (a.goal) this.plan(a);
    }
  }

  /** The way it chose is full: take another from where it stands, unless that one is no better or leads round in a circle. */
  private detour(a: Agent) {
    const from = a.track[a.taken - a.track[0].n];
    const [leg, next] = from.pilot.route;
    const old = { pilot: a.pilot, plan: a.plan, passed: a.passed, way: a.track.slice(from.n - a.track[0].n + 1) };
    a.pilot = { ...from.pilot, route: [leg], hold: 25 };
    const more = next && this.net.ways(leg.path, leg.to, leg.dir).length > 1;
    if (a.goal && !this.plan(a, more)) return void Object.assign(a, { pilot: old.pilot, plan: old.plan });
    // What it has not come to yet it has not passed.
    a.passed = new Set(a.passed);
    for (const l of old.pilot.route.slice(old.pilot.route.indexOf(leg) + 1)) a.passed.delete(this.net.id({ ...l, i: l.from }));
    a.track.length -= old.way.length;
    for (const p of old.way) this.set(p, 'gone');
    a.known = 0;
    if (!this.choose(a, more ? next : undefined) && next && a.pilot.route.length < 2) a.pilot.route = [leg, next];
    this.explore(a, from);
    if (!this.locks(a, a.crossed, true)) return;
    for (const p of a.track.splice(from.n - a.track[0].n + 1)) this.set(p, 'gone');
    Object.assign(a, { pilot: old.pilot, plan: old.plan, passed: old.passed });
    a.track.push(...old.way);
    for (const p of old.way) this.set(p, 'planned');
  }
}
