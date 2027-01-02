import { type Crashed, HELD, slide, type Wreck, wreck } from './crash.ts';
import type { Mark } from './lanes.ts';
import { Driving, FENCED, halfLength, type Pose, verge } from './driving.ts';
import { PAVEMENT } from '../ground/geometry.ts';
import { along, type Goal, nearestOn, type Network, type Path, type Way } from './net.ts';
import type { Trip } from './trips.ts';

export { nearestOn };

export interface Body {
  x: number;
  z: number;
  heading: number;
  speed: number;
  /** Lower goes first; without one everybody gives way. */
  rank?: number;
  /** Height of the road under it, and how steeply it climbs. */
  y?: number;
  climb?: number;
  /** Metres by which each end of a lorry sticks out further than a car's. */
  long?: number;
  /** Half of its width, metres; that of a common car when missing. */
  wide?: number;
  /** A person rather than a vehicle. */
  slim?: boolean;
  /** Of a bus that stands at a stop: told of everybody who gets on, and asked whether somebody gets off. */
  took?(who: { id: number; look: readonly string[] }): void;
  gives?(): boolean;
  /** Not on the road yet, but with one foot: only those stop who still can without standing on the brake. */
  asks?: boolean;
}

/** Where a car is seen: one that drives back into its lane is still on its way to its place there. */
export function seen({ x, z, heading, rejoins: b }: Agent) {
  if (!b) return { x, z, heading };
  const k = b.left * b.left * (3 - 2 * b.left);
  return { x: x + b.x * k, z: z + b.z * k, heading: heading + b.heading * k };
}
const pairs = (list: number[]) => Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]]);

/** For how many seconds one stands after somebody has run into it. */
export const standsFor = (a: Agent) => 11 + a.taste * 8;

/** Luck that is always the same for the same number. */
export const seeded = (n: number) => () => ((n = (n * 48271) % 2147483647) / 2147483647);

/** Somebody standing somewhere and looking somewhere. */
export type Look = Omit<Body, 'speed'>;

/** A place by the edge of a road where a car can stop for somebody: where they stand, how the cars there drive, and beside which metre of the road it is. */
export interface Kerb { x: number; z: number; heading: number; path: Path; s: number; dir: 1 | -1 }
/** A car on its way to somebody who has waved it down, or to where it lets somebody out. */
export interface Halt extends Kerb {
  car: Agent;
  /** Seconds it has stood there. */
  stood: number;
  /** They are in or out, or nothing has come of it: it drives on. */
  over: boolean;
}

export interface Agent extends Body {
  path: Path | null;
  dir: 1 | -1;
  s: number;
  /** Stays the same for life: lane, side of the street, preferred speed. */
  taste: number;
  /** Metres to the right of the path, seen in the direction of travel. */
  offset: number;
  rank: number;
  /** Seconds spent standing. */
  waited: number;
  /** Indicators, on before the turn begins: -1 left, 1 right. */
  turning: -1 | 0 | 1;
  braking: boolean;
  /** The way ahead, one pose a metre, and where it goes on from its end. */
  track: Pose[];
  pilot: Pose['pilot'];
  /** What it has just driven over, and the metre to which it is backing up. */
  past: Pose[];
  back?: number;
  /** Where it is going and why, the place to stop there when that is near enough, and the roads to it that it has not come to yet. */
  trip: Trip | null;
  goal: Goal | null;
  plan: Way[];
  /** Numbers of the ways it has taken on this trip. */
  passed: Set<number>;
  /** Seconds left to stand where it has arrived. */
  parked: number;
  /** Metres driven since it appeared, and how far the way ahead is taken. */
  done: number;
  taken: number;
  /** Why it could not take more of the way ahead, and seconds until it tries again. */
  why: '' | 'red' | 'yield' | 'full';
  pause: number;
  /** Metre of its track where it has to stop at a light, seconds until it looks again, seconds it has stood there, and the metre up to which it minds none. */
  red: number;
  look: number;
  atRed: number;
  waved: number;
  /** Metre of its track up to which it knows where it can stop next. */
  known: number;
  /** Stands at a red light, or because there is no room behind the crossing. */
  held: boolean;
  /** Seconds before a crossing where others go or stand. */
  blocked: number;
  /** Those whose way ahead lies across the place where it may have to stand. */
  crossed: Set<Agent>;
  /** Somebody ran into it: pushed off its way it slides, then stands for so many seconds while its driver looks at what has happened. */
  loose: Wreck | null;
  /** On its way back into the lane: how far it still is from its place there, metres and radians, and how much of that is left to do, 1 to 0. */
  rejoins: { x: number; z: number; heading: number; left: number } | null;
  /** Where it stops for somebody, and who sits in it since it has: their number and what they may look like. */
  halt: Halt | null;
  fare: { id: number; look: readonly string[] } | null;
  /** Seconds for which its driver, the first at a light, has not noticed that it is green; and for which one behind still flashes the headlights at somebody. */
  dozes: number;
  flashes: number;
  /** Metres to the left of its track, now and wanted. */
  aside: number;
  leans: number;
}

/** Bodies by square, to find who is in the way. */
export class Neighbours {
  private grid = new Map<number, Body[]>();
  private size: number;
  constructor(size = 12) {
    this.size = size;
  }
  private cell = (x: number, z: number) => Math.floor(x / this.size) * 100_003 + Math.floor(z / this.size);
  add(body: Body) {
    const k = this.cell(body.x, body.z);
    const list = this.grid.get(k);
    if (list) list.push(body);
    else this.grid.set(k, [body]);
  }
  around(x: number, z: number) {
    const found: Body[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = this.grid.get(this.cell(x + i * this.size, z + j * this.size));
      if (list) for (const body of list) found.push(body);
    }
    return found;
  }
  occupied(x: number, z: number, radius: number) {
    for (const other of this.around(x, z)) if (Math.hypot(other.x - x, other.z - z) < radius) return true;
    return false;
  }
  /**
   * Free metres ahead of a car: up to the one it follows, or to somebody crossing its way.
   * Of two cars whose ways cross, the one with the higher rank waits, so they never wait for each other.
   */
  gap(me: Agent) {
    const [fx, fz] = [Math.cos(me.heading), Math.sin(me.heading)];
    let best = Infinity;
    for (const other of this.around(me.x, me.z)) {
      if (other === me) continue;
      if (Math.abs((other.y ?? 0) - (me.y ?? 0)) > 3) continue; // on another level
      const [dx, dz] = [other.x - me.x, other.z - me.z];
      const ahead = dx * fx + dz * fz;
      const aside = Math.abs(dz * fx - dx * fz);
      const longer = (me.long ?? 0) + (other.long ?? 0);
      if (ahead - longer >= best) continue;
      const together = fx * Math.cos(other.heading) + fz * Math.sin(other.heading) > 0.6;
      const first = (other.rank ?? -1) < me.rank;
      // Side by side in one lane: the lower rank goes first.
      const inTheWay = together ? aside < 1.9 && (ahead > 1 || (ahead > -4.5 - longer && first)) : ahead > 0 && ((first && ahead < 10 + longer && aside < (other.slim ? 1.5 : 3)) || (ahead < 5.5 + longer && aside < 1.9));
      if (inTheWay) best = Math.max(0, ahead - longer);
    }
    return best;
  }
}

function footOffset(path: Path, dir: 1 | -1, taste: number) {
  if (!path.pavement) return (taste - 0.5) * path.width * 0.7;
  const right = path.oneway || (taste * 53) % 1 < 0.5;
  return (right ? dir : -dir) * (path.width / 2 + 0.4 + taste * (PAVEMENT - 0.8));
}

/** How far off cars come and go, as a share of the radius. */
const EDGE = 0.86;

/** A road every thirty metres, s, x and z by turns, and the box it lies in. Kept: the same roads are asked again wherever the viewer goes. */
const samples = new WeakMap<Path, { points: number[]; box: [x0: number, z0: number, x1: number, z1: number] }>();
export function sampled(path: Path) {
  let found = samples.get(path);
  if (!found) {
    const points: number[] = [], box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let s = Math.min(15, path.length / 2); s < path.length; s += 30) {
      const { x, z } = along(path, s);
      points.push(s, x, z);
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
    }
    samples.set(path, (found = { points, box }));
  }
  return found;
}

/** Cars or pedestrians wandering over a network near the point of interest. */
export class Crowd {
  agents: Agent[];
  /** How many of them are out: fewer at night. */
  active = Infinity;
  /** A developer's own share of them out on the streets, whatever the hour. */
  forced?: number;
  /** The visitor's settings: so many of those the hour would bring. */
  many = 1;
  private near: { path: Path; s: number; far: boolean }[] = [];
  private edge: typeof this.near = [];
  private nearAt = [Infinity, Infinity, 0];
  private stale = true;
  /** Seconds left in which cars may appear anywhere: the viewer has only just arrived. */
  private fresh = 0;
  private step = 0;
  private net: Network;
  private kind: 'car' | 'foot';
  private random: () => number;
  private driving: Driving;

  constructor(net: Network, kind: 'car' | 'foot', count: number, random: () => number = Math.random) {
    this.net = net;
    this.kind = kind;
    this.random = random;
    this.driving = new Driving(net, random);
    this.agents = Array.from({ length: count }, (_, rank) => ({ rank, waited: 0, turning: 0, braking: false, track: [], pilot: { route: [], s: 0, since: 0, offset: 0, hold: 0, turned: 0 }, done: 0, taken: 0, why: '', pause: 0, red: Infinity, look: 0, atRed: 0, waved: 0, known: 0, past: [], trip: null, goal: null, plan: [], passed: new Set<number>(), parked: 0, held: false, blocked: 0, crossed: new Set<Agent>(), loose: null, rejoins: null, halt: null, fare: null, dozes: 0, flashes: 0, aside: 0, leans: 0, slim: kind === 'foot', path: null, dir: 1, s: 0, taste: random(), offset: 0, x: 0, z: 0, heading: 0, speed: 0 }));
  }

  /** Where to go: for somebody passing here, or starting out from here. Without it cars wander. */
  aim: ((a: Agent, at: { x: number; z: number }, starts: boolean) => Trip | null) | null = null;
  /** Is there a wall or a parked car at this point? */
  solid: ((x: number, z: number) => boolean) | null = null;

  /** What nobody stops on at crossings with lights, see Driving. */
  keepFree(walks: number[], stops: number[]) {
    this.driving.keepFree(walks, stops);
  }
  /** The arrows on the roads of a square of the city, see Driving. */
  paint(square: string, marks?: Mark[]) {
    this.driving.paint(square, marks);
  }
  /** What stands on the road and has to be driven round: x, z, x, z, ... */
  set obstacles(list: number[]) {
    this.works = list;
    this.bar();
  }
  private works: number[] = [];
  private bar() {
    const wrecks = [...this.wrecks, ...this.agents.flatMap(a => a.loose ?? [])].filter(m => m.stood > 1);
    this.driving.obstacles = [...pairs(this.works).flatMap(([x, z]) => [x, z, FENCED]), ...wrecks.flatMap(m => [m.x, m.z, m.long + 0.9])];
  }
  /** Parked cars that somebody has pushed: they may stand on the road now. */
  wrecks: Wreck[] = [];
  /** Slides on after a blow. Once it stands the others find their way round it. */
  private settle(m: Wreck, dt: number) {
    const before = m.stood;
    slide(m, dt, HELD);
    m.stood = m.vx || m.vz || m.spin ? 0 : before + dt;
    if (before > 1 || m.stood <= 1) return;
    this.bar();
    this.driving.relay(this.agents, m);
  }

  /** Somebody has run into this car: from now on it can be pushed, and for a while it stands where the blow has left it. */
  knock(a: Agent): Crashed {
    if (!a.loose) {
      const at = { ...a, ...seen(a) };
      this.driving.vanish(a);
      a.fare = at.fare;
      a.loose = wreck(at, Math.cos(at.heading) * a.speed, Math.sin(at.heading) * a.speed);
      a.rejoins = null;
    }
    a.loose.stood = 0;
    return a.loose;
  }
  private recover(a: Agent, dt: number) {
    const m = a.loose!, before = m.stood;
    this.settle(m, dt);
    Object.assign(a, { x: m.x, z: m.z, heading: m.heading, speed: Math.hypot(m.vx, m.vz), braking: true, turning: 0, waited: 0 });
    // Then the driver gets in again and looks for a gap, once a second.
    if (m.stood < standsFor(a) || Math.floor(m.stood) === Math.floor(before)) return;
    let best: { path: Path; s: number; distance: number } | null = null;
    for (const path of this.net.paths) {
      const near = nearestOn(path, m.x, m.z);
      if (!best || near.distance < best.distance) best = { path, ...near };
    }
    if (!best || best.distance > 25) return;
    const { path, s } = best, at = along(path, s), dir = path.oneway || Math.cos(m.heading) * at.dx + Math.sin(m.heading) * at.dz >= 0 ? 1 : -1;
    a.loose = null;
    for (const ahead of [9, 14, 6, 20]) {
      const place = s + dir * ahead;
      if (place < 1 || place > path.length - 1 || !this.driving.appear(a, path, dir, place)) continue;
      a.rejoins = { x: m.x - a.x, z: m.z - a.z, heading: Math.atan2(Math.sin(m.heading - a.heading), Math.cos(m.heading - a.heading)), left: 1 };
      a.speed = 0;
      this.bar();
      return;
    }
    Object.assign(a, { loose: m, x: m.x, z: m.z, heading: m.heading, path: null });
  }

  /** Where somebody on foot at x, z would stand to be picked up, at most so many metres away: where cars drive past in the lane by the edge of the road, and hold up no crossing. */
  kerb(x: number, z: number, most = 9): Kerb | null {
    let [best, least] = [null as Kerb | null, most];
    for (const path of this.net.paths) {
      if (path.width < 6) continue;
      const near = nearestOn(path, x, z, path.width / 2 + least), { s } = near;
      if (near.distance === Infinity || near.distance < path.width / 2 - 0.2 || s < 12 || s > path.length - 12 || this.net.busy(path, s, 30)) continue;
      const at = along(path, s), dir = (z - at.z) * at.dx - (x - at.x) * at.dz > 0 ? 1 : -1;
      if (Math.abs(at.y) > 0.3 || (dir < 0 && path.oneway) || !this.driving.pulls(path, dir, at)) continue;
      const [fx, fz, off] = [at.dx * dir, at.dz * dir, path.width / 2 + 0.6], place = { x: at.x - fz * off, z: at.z + fx * off };
      if (this.solid?.(place.x, place.z) || this.agents.some(a => a.halt && Math.hypot(a.halt.x - place.x, a.halt.z - place.z) < 14)) continue;
      [best, least] = [{ ...place, heading: Math.atan2(fz, fx), path, s, dir }, near.distance - path.width / 2];
    }
    return best;
  }
  /** Whoever has no seat for somebody else. */
  full = (_a: Agent) => false;
  /** Somebody at the kerb raises a hand, or wants to get out there: the next car that passes and can stop in time will. */
  call(kerb: Kerb, may: (a: Agent) => boolean = () => true): Halt | null {
    let [car, least] = [null as Agent | null, 170];
    for (const a of this.agents) {
      if (!a.path || a.halt || a.fare || a.rejoins || a.parked > 0 || a.back !== undefined || a.speed < 3 || this.urgent(a) || this.full(a) || !may(a)) continue;
      const far = this.driving.until(a, kerb);
      if (far < least) [car, least] = [a, far];
    }
    return car && (car.halt = { ...kerb, car, stood: 0, over: false });
  }

  /** Those who have just sounded the horn, until somebody has listened. */
  honks: Agent[] = [];
  /** Whoever waits right behind somebody flashes the headlights and sounds the horn. */
  urge({ x, z, heading }: Look) {
    const behind = this.agents.find(b => {
      const [fx, fz, dx, dz] = [Math.cos(b.heading), Math.sin(b.heading), x - b.x, z - b.z], ahead = dx * fx + dz * fz;
      return b.path && b.speed < 0.5 && b.waited > 1 && ahead > 3 && ahead < 14 && Math.abs(dz * fx - dx * fz) < 1.8 && Math.cos(heading - b.heading) > 0.8;
    });
    if (!behind) return;
    behind.flashes = 0.9;
    this.honks.push(behind);
  }

  /** Called when a car comes into the city anew. */
  born = (_a: Agent) => {};
  /** Ambulances, police and fire engines hurry, and do not wait at red lights. */
  urgent = (a: Agent) => a.rank % 13 === 6;

  /** The network changed: look for places to appear again. */
  refresh() {
    this.stale = true;
  }

  private enter(a: Agent, path: Path, dir: 1 | -1, s: number) {
    a.path = path;
    a.dir = dir;
    a.s = s;
    a.offset = footOffset(path, dir, a.taste);
  }

  private place(a: Agent, blend: number) {
    const at = along(a.path!, a.s);
    const [dx, dz] = [at.dx * a.dir, at.dz * a.dir];
    a.x += (at.x - dz * a.offset - a.x) * blend;
    a.z += (at.z + dx * a.offset - a.z) * blend;
    a.y = at.y;
    a.climb = at.climb * a.dir;
    const turn = Math.atan2(dz, dx) - a.heading;
    a.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
  }

  /** Places to appear at: sampled every 30 m, so long roads get their fair share. */
  private look(x: number, z: number, radius: number) {
    const moved = Math.hypot(x - this.nearAt[0], z - this.nearAt[1]);
    if (!this.stale && moved <= radius / 5 && Math.abs(radius - this.nearAt[2]) <= radius / 5) return;
    if (!(moved < radius / 2) || !this.near.length) this.fresh = 3;
    this.stale = false;
    this.nearAt = [x, z, radius];
    this.near = [];
    const car = this.kind === 'car';
    if (car) this.net.survey(x, z, radius * 1.25 + 300);
    for (const path of this.net.paths) {
      const { box: [x0, z0, x1, z1], points } = sampled(path);
      if (x0 > x + radius || z0 > z + radius || x1 < x - radius || z1 < z - radius) continue;
      for (let i = 0; i < points.length; i += 3) {
        const distance = Math.hypot(points[i + 1] - x, points[i + 2] - z);
        if (distance < radius) this.near.push({ path, s: points[i], far: distance > radius * EDGE });
      }
    }
    if (!car) return;
    const live = this.near.filter(({ path, s }) => this.net.leads(path, s, 1) || this.net.leads(path, s, -1));
    if (live.length) this.near = live;
    this.edge = this.near.filter(n => n.far);
    // Goals that were beyond the horizon and have come near.
    for (const a of this.agents) {
      if (!a.goal || (a.goal.path ? this.net.paths.has(a.goal.path) : Math.hypot(a.goal.x - x, a.goal.z - z) > radius)) continue;
      a.goal = this.spot(a, a.goal.x, a.goal.z) ?? a.goal;
      a.plan = [];
    }
  }

  /** A place to park near x, z: beside a quiet road, clear of walls, crossings and others. */
  private spot(a: Agent, x: number, z: number): Goal | null {
    const near: { path: Path; s: number; far: number }[] = [];
    for (const { path, s } of this.near) {
      if (path.width > 8 || path.length < 45 || path.pavement || path.y) continue;
      const at = along(path, s);
      const far = (at.x - x) ** 2 + (at.z - z) ** 2;
      if (far < 150 ** 2) near.push({ path, s, far });
    }
    const half = halfLength(a);
    for (const { path, s } of near.sort((p, q) => p.far - q.far).slice(0, 20)) for (const dir of [1, -1] as const) {
      // A road out of a dead end cannot be reached by those who do not go into dead ends.
      if ((dir < 0 && path.oneway) || s < 15 || s > path.length - 15 || !this.net.leads(path, s, dir) || (!path.oneway && !this.net.leads(path, s, -dir as 1 | -1)) || this.net.busy(path, s, half + 1)) continue;
      const at = along(path, s);
      const [fx, fz] = [at.dx * dir, at.dz * dir];
      const [px, pz] = [at.x - fz * verge(path), at.z + fx * verge(path)];
      if (this.agents.some(b => b !== a && ((b.goal?.path === path && Math.abs(b.goal.s - s) < half + halfLength(b) + 2) || (b.parked > 0 && Math.hypot(b.x - px, b.z - pz) < half + halfLength(b) + 1)))) continue;
      // It pulls over before the place and drives off past it, see Driving: the verge has to be clear there too.
      if ([-half - 9, -half - 4, -half, 0, half, half + 5, half + 10].some(l => [-1.1, 1.1].some(w => this.solid?.(px + fx * l - fz * w, pz + fz * l + fx * w)))) continue;
      return { x: px, z: pz, path, s, dir };
    }
    return null;
  }
  /** A new trip for a car, and the place to go to; null when nothing suitable has come up. */
  private errand(a: Agent, at: { x: number; z: number }, starts: boolean): Goal | null {
    const [x, z, radius] = this.nearAt;
    for (let tries = 0; tries < 4; tries++) {
      a.trip = this.aim!(a, at, starts);
      if (!a.trip) return null;
      if (Math.hypot(a.trip.x - at.x, a.trip.z - at.z) < 100) continue;
      const away = Math.hypot(a.trip.x - x, a.trip.z - z);
      if (away > radius * 1.3) return { x: a.trip.x, z: a.trip.z, s: 0, dir: 1 };
      const goal = away < radius ? this.spot(a, a.trip.x, a.trip.z) : null;
      if (goal) return goal;
    }
    return null;
  }

  /** Takes away whoever is nearer than `reach` metres to a place. */
  clear({ x, z }: { x: number; z: number }, reach: number) {
    for (const a of this.agents) if (a.path && Math.hypot(a.x - x, a.z - z) < reach + (a.long ?? 0)) this.driving.vanish(a);
  }

  update(dt: number, x: number, z: number, radius: number, around?: Neighbours, stop?: (a: Look) => number) {
    this.look(x, z, radius);
    // A lone path should not carry a procession.
    const room = Math.min(this.active, this.near.length * (this.kind === 'car' ? 1.5 : 0.6));
    if (this.kind === 'car') return this.drive(dt, x, z, radius, room, around, stop);
    for (const [i, a] of this.agents.entries()) {
      if (i >= room) {
        a.path = null;
        continue;
      }
      if (a.path && !this.net.paths.has(a.path)) a.path = null;
      if (!a.path || Math.hypot(a.x - x, a.z - z) > radius * 1.25) {
        a.path = null;
        const spot = this.near[Math.floor(this.random() * this.near.length)];
        if (!spot) continue;
        this.enter(a, spot.path, this.random() < 0.5 ? 1 : -1, spot.s + this.random() * 20);
        this.place(a, 1);
        a.speed = 0;
        if (around?.occupied(a.x, a.z, 1)) {
          a.path = null; // taken: try elsewhere on the next frame
          continue;
        }
        around?.add(a);
      }
      a.speed = (stop?.(a) ?? Infinity) < 1.5 ? 0 : 1.1 + a.taste * 0.6;
      a.s += a.dir * a.speed * dt;
      if (a.s < 0 || a.s > a.path!.length) {
        const next = this.net.next(a.path!, a.dir, this.random);
        if (!next) {
          a.path = null;
          continue;
        }
        this.enter(a, next.path, next.dir, next.s);
      }
      this.place(a, Math.min(1, dt * 2.5));
      if (around) {
        // People step aside for one another.
        for (const other of around.around(a.x, a.z)) {
          if (other === a) continue;
          const [dx, dz] = [a.x - other.x, a.z - other.z];
          const distance = Math.hypot(dx, dz);
          if (distance >= 0.75) continue;
          const push = (0.75 - distance) * 0.5;
          a.x += (distance ? dx / distance : Math.cos(a.rank)) * push;
          a.z += (distance ? dz / distance : Math.sin(a.rank)) * push;
        }
      }
    }
  }

  private drive(dt: number, x: number, z: number, radius: number, room: number, around?: Neighbours, stop?: (a: Look) => number) {
    this.fresh -= dt;
    this.step++;
    if (this.step % 60 === 1) {
      const { jams } = this.driving;
      jams.clear();
      for (const a of this.agents) if (a.path && a.waited > 5) jams.set(a.path, (jams.get(a.path) ?? 0) + 1);
    }
    const places = this.fresh > 0 || !this.edge.length ? this.near : this.edge;
    // The rest on the next frames.
    let tries = this.fresh > 0 ? 150 : 40;
    let plans = this.fresh > 0 ? 12 : 3;
    const off = (a: Agent, limit: number) => (a.x - x) ** 2 + (a.z - z) ** 2 > limit * limit;
    for (const m of this.wrecks) if (m.stood <= 1) this.settle(m, dt);
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.loose) {
        if (!off(a, radius * 1.25)) {
          this.recover(a, dt);
          continue;
        }
        a.loose = null;
        this.bar();
      }
      if (a.rejoins && (a.rejoins.left -= dt / 3.5) <= 0) a.rejoins = null;
      if (a.flashes > 0) a.flashes -= dt;
      // Nobody disappears before the viewer's eyes.
      if (a.path && (!this.net.paths.has(a.path) || off(a, radius * 1.25) || (i >= room && (this.fresh > 0 || off(a, radius * EDGE))))) this.driving.vanish(a);
      if (!a.path) {
        const spot = i < room && --tries > 0 && places[Math.floor(this.random() * places.length)];
        if (!spot) continue;
        const s = Math.min(spot.path.length, spot.s + this.random() * 20);
        const dirs = ([1, -1] as const).filter(d => d > 0 || !spot.path.oneway);
        const ways = dirs.filter(d => this.net.leads(spot.path, s, d));
        const list = ways.length ? ways : dirs;
        let dir = list[Math.floor(this.random() * list.length)];
        let goal: Goal | null = null;
        if (this.aim) {
          // Most of the traffic is on the main roads, and heading the right way.
          if (this.random() > (spot.path.width * (spot.path.oneway ? 2 : 1)) / 20) continue;
          const at = along(spot.path, s);
          if (plans > 0) {
            if (!(goal = this.errand(a, at, false))) continue;
            const ahead = (goal.x - at.x) * at.dx + (goal.z - at.z) * at.dz;
            if (ahead * dir < 0 && list.length > 1) dir = -dir as 1 | -1;
            if (ahead * dir < -0.3 * Math.hypot(goal.x - at.x, goal.z - at.z)) continue;
            plans--;
          } else if (this.fresh <= 0) continue; // where the viewer has just come the streets fill at once, and their drivers get an aim on the way
        }
        if (!this.driving.appear(a, spot.path, dir, s, goal)) continue;
        // Too close before a red light to stop; or somebody drives in the middle of this street and would not make room in time; or the visitor or a bus
        // is there, who take no part in this.
        if ((stop && stop(a) < 14) || this.agents.some(b => b.path && b.aside > 0.05 && Math.hypot(b.x - a.x, b.z - a.z) < 60)
          || around?.around(a.x, a.z).some(o => o.rank === undefined && !o.slim && Math.hypot(o.x - a.x, o.z - a.z) < 9 + (a.long ?? 0))) {
          this.driving.vanish(a);
          continue;
        }
        this.born(a);
      }
      if (this.aim && !a.goal && a.parked <= 0 && plans-- > 0) {
        const stands = a.track.length < 2;
        const goal = this.errand(a, a, stands);
        if (!stands) a.goal = goal;
        else if (!goal || !this.driving.leave(a, goal)) a.parked = 3;
      }
      if ((i + this.step) % 8 === 0) this.lean(a);
      if (!this.driving.drive(a, dt, stop, this.urgent(a), around?.around(a.x, a.z) ?? [])) this.driving.vanish(a);
    }
    for (const a of this.driving.asleep.splice(0)) this.urge(a);
  }

  /** Alone on a narrow street one keeps nearer to its middle, and makes room for whoever comes the other way. */
  private lean(a: Agent) {
    a.leans = 0;
    if (a.path!.oneway || a.path!.width > 4.8) return;
    const [fx, fz] = [Math.cos(a.heading), Math.sin(a.heading)];
    for (const b of this.agents) {
      if (!b.path || b === a) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      if (Math.abs(dx) < 80 && Math.abs(dz) < 80 && dx * fx + dz * fz > -8 && fx * Math.cos(b.heading) + fz * Math.sin(b.heading) < 0.7) return;
    }
    a.leans = 0.6;
  }
}

/** A line served on a fixed interval with a stop at every station, so its position depends on the clock alone. */
export class Service {
  readonly duration: number;
  private marks: { t: number; s: number }[] = [];
  readonly path: Path;
  /** Metres from the start to each. */
  readonly stops: number[];
  readonly interval: number;
  private shift: number;
  constructor(path: Path, stops: number[], speed: number, dwell: number, interval: number, shift = 0) {
    this.path = path;
    this.stops = stops;
    this.interval = interval;
    this.shift = shift;
    let t = 0;
    let s = 0;
    this.marks.push({ t, s });
    for (const stop of [...stops, path.length]) {
      if (stop < s) continue;
      t += (stop - s) / speed;
      this.marks.push({ t, s: stop }, { t: (t += dwell), s: stop });
      s = stop;
    }
    this.duration = t;
  }
  /** Seconds from `clock` till a vehicle comes to the stop `s` metres along, and 0 while one stands there. */
  wait(s: number, clock: number) {
    const i = this.marks.findIndex(m => Math.abs(m.s - s) < 0.01);
    const [comes, leaves] = [this.marks[i].t, this.marks[i + 1].t];
    const since = (((clock + this.shift - comes) % this.interval) + this.interval) % this.interval;
    return since <= leaves - comes ? 0 : this.interval - since;
  }

  /** Every vehicle on the line at `clock` seconds: metres from the start, the number of its run, and for how long it has stood at a stop and will yet; both 0 while it drives. */
  runs(clock: number) {
    const result: { s: number; run: number; since: number; left: number }[] = [];
    for (let t = (clock + this.shift) % this.interval; t < this.duration; t += this.interval) {
      const i = this.marks.findIndex(m => m.t > t);
      if (i < 1) continue;
      const [a, b] = [this.marks[i - 1], this.marks[i]], stands = a.s === b.s;
      result.push({ s: a.s + ((b.s - a.s) * (t - a.t)) / (b.t - a.t), run: Math.round((clock + this.shift - t) / this.interval), since: stands ? t - a.t : 0, left: stands ? b.t - t : 0 });
    }
    return result;
  }
  /** Only the metres. */
  positions(clock: number) {
    return this.runs(clock).map(r => r.s);
  }
}

export interface Deck { path: Path; /** Where an underpass has a ceiling, as in Road. */ cover?: number[] }
/**
 * Height of the road under somebody at height `now`, and its slope along the road: the street, a bridge or an underpass.
 * Null where one would have to fall off a bridge or into a cutting.
 */
export function footing(decks: Deck[], x: number, z: number, now: number) {
  let best: { y: number; climb: number; dx: number; dz: number } | null = null;
  let pit = false;
  for (const { path, cover = [] } of decks) {
    const near = nearestOn(path, x, z, path.width / 2 + 0.3);
    if (near.distance === Infinity) continue;
    const at = along(path, near.s);
    if (Math.abs(at.y - now) < 1.2) {
      if (!best || at.y > best.y) best = at;
    } else if (at.y < -1.2) pit ||= !cover.some((from, i) => i % 2 === 0 && near.s >= from / 10 && near.s <= cover[i + 1] / 10);
  }
  return best ?? (Math.abs(now) < 1.2 && !pit ? { y: 0, climb: 0, dx: 1, dz: 0 } : null);
}
