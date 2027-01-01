import { along, type Network, type Path } from './net.ts';
import { PAVEMENT } from '../ground/geometry.ts';
import { laneCount } from './lanes.ts';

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
  /** A person rather than a vehicle. */
  slim?: boolean;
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
  /** How sharply it is turning towards its lane, radians. */
  bend: number;
  /** Seconds spent standing. */
  waited: number;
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
  *around(x: number, z: number) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) yield* this.grid.get(this.cell(x + i * this.size, z + j * this.size)) ?? [];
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
  /** Would a car standing at `to` be deeper inside another one than it was at `from`? */
  collides(to: Agent, from: { x: number; z: number }) {
    const [fx, fz] = [Math.cos(to.heading), Math.sin(to.heading)];
    for (const other of this.around(to.x, to.z)) {
      if (other === to || other.slim || Math.abs((other.y ?? 0) - (to.y ?? 0)) > 3) continue;
      const [dx, dz] = [other.x - to.x, other.z - to.z];
      if (Math.abs(dx * fx + dz * fz) < 4.6 + (to.long ?? 0) + (other.long ?? 0) && Math.abs(dz * fx - dx * fz) < 1.95 && Math.hypot(dx, dz) < Math.hypot(other.x - from.x, other.z - from.z)) return true;
    }
    return false;
  }
}

/** Middles of the lanes of one direction, metres to the right of the path, from left to right. */
function laneOffsets(path: Path) {
  const usable = path.oneway ? path.width : path.width / 2;
  const lanes = laneCount(path.width, path.oneway);
  return Array.from({ length: lanes }, (_, i) => (i + 0.5) * (usable / lanes) - (path.oneway ? usable / 2 : 0));
}
function footOffset(path: Path, dir: 1 | -1, taste: number) {
  if (!path.pavement) return (taste - 0.5) * path.width * 0.7;
  const right = path.oneway || (taste * 53) % 1 < 0.5;
  return (right ? dir : -dir) * (path.width / 2 + 0.4 + taste * (PAVEMENT - 0.8));
}

/** Distance from the middle of a fenced place at which a car passes it, metres. */
const ROUND = 4.8;

/** Cars or pedestrians wandering over a network near the point of interest. */
export class Crowd {
  agents: Agent[];
  /** What stands on the road and has to be driven round: x, z, x, z, ... */
  obstacles: number[] = [];
  /** How many of them are out: fewer at night. */
  active = Infinity;
  private near: { path: Path; s: number }[] = [];
  private nearAt = [Infinity, Infinity, 0];
  private net: Network;
  private kind: 'car' | 'foot';
  private random: () => number;

  constructor(net: Network, kind: 'car' | 'foot', count: number, random: () => number = Math.random) {
    this.net = net;
    this.kind = kind;
    this.random = random;
    this.agents = Array.from({ length: count }, (_, rank) => ({ rank, waited: 0, bend: 0, slim: kind === 'foot', path: null, dir: 1, s: 0, taste: random(), offset: 0, x: 0, z: 0, heading: 0, speed: 0 }));
  }

  /** Ambulances, police and fire engines hurry, and do not wait at red lights. */
  urgent = (a: Agent) => a.rank % 13 === 6;

  /** The network changed: look for places to appear again. */
  refresh() {
    this.nearAt = [Infinity, Infinity, 0];
  }

  private enter(a: Agent, path: Path, dir: 1 | -1, s: number, going = false) {
    a.path = path;
    a.dir = dir;
    a.s = s;
    if (this.kind === 'foot') {
      a.offset = footOffset(path, dir, a.taste);
      return;
    }
    const lanes = laneOffsets(path);
    a.offset = lanes[Math.floor(a.taste * 97) % lanes.length];
    if (!going) return;
    // Straight on it keeps to its lane, a turn to the left ends in the left one and to the right in the right one.
    const at = along(path, s);
    const [dx, dz] = [at.dx * dir, at.dz * dir];
    const turn = Math.cos(a.heading) * dz - Math.sin(a.heading) * dx;
    const lateral = (a.z - at.z) * dx - (a.x - at.x) * dz;
    a.offset = turn > 0.6 ? lanes.at(-1)! : turn < -0.6 ? lanes[0] : lanes.reduce((best, l) => (Math.abs(l - lateral) < Math.abs(best - lateral) ? l : best));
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

  /** Steers after a point on the lane that keeps a few metres ahead, as a real car does: it never slides sideways. False at the end of the road. */
  private drive(a: Agent, dt: number) {
    const reach = 3.5 + a.speed * 0.3;
    let [x, z, away] = [0, 0, 0];
    for (let tries = 0; tries < 12; tries++) {
      const at = along(a.path!, a.s);
      const [dx, dz] = [at.dx * a.dir, at.dz * a.dir];
      [x, z] = [at.x - dz * a.offset - a.x, at.z + dx * a.offset - a.z];
      for (let i = 0; i < this.obstacles.length; i += 2) {
        // Aim beside it, on the side the lane is on already.
        const [ox, oz] = [a.x + x - this.obstacles[i], a.z + z - this.obstacles[i + 1]];
        const [ahead, aside] = [ox * dx + oz * dz, oz * dx - ox * dz];
        if (Math.abs(ahead) > 12 || Math.abs(aside) > ROUND) continue;
        const push = (aside < 0 ? -ROUND : ROUND) - aside;
        x -= dz * push;
        z += dx * push;
      }
      away = Math.hypot(x, z);
      a.climb = at.climb * a.dir;
      a.y = at.y - a.climb * Math.min(away, reach);
      if (away >= reach) break;
      a.s += a.dir * Math.max(0.3, reach - away);
      if (a.s >= 0 && a.s <= a.path!.length) continue;
      const next = this.net.next(a.path!, a.dir, this.random);
      if (!next) return false;
      this.enter(a, next.path, next.dir, next.s, true);
    }
    const turn = Math.atan2(z, x) - a.heading;
    const left = Math.atan2(Math.sin(turn), Math.cos(turn));
    a.bend = Math.abs(left);
    const most = (a.speed * dt) / 4.5; // the tightest circle it can drive
    a.heading += Math.max(-most, Math.min(most, left));
    a.x += Math.cos(a.heading) * a.speed * dt;
    a.z += Math.sin(a.heading) * a.speed * dt;
    return true;
  }

  update(dt: number, x: number, z: number, radius: number, around?: Neighbours, stop?: (a: Agent) => number) {
    if (Math.hypot(x - this.nearAt[0], z - this.nearAt[1]) > radius / 5 || Math.abs(radius - this.nearAt[2]) > radius / 5) {
      this.nearAt = [x, z, radius];
      this.near = [];
      for (const path of this.net.paths) {
        // Sampled every 30 m, so long roads get their fair share.
        for (let s = Math.min(15, path.length / 2); s < path.length; s += 30) {
          const at = along(path, s);
          if (Math.hypot(at.x - x, at.z - z) < radius) this.near.push({ path, s });
        }
      }
    }
    // A lone path should not carry a procession.
    const room = Math.min(this.active, this.near.length * (this.kind === 'car' ? 1.5 : 0.6));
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
        this.enter(a, spot.path, spot.path.oneway && this.kind === 'car' ? 1 : this.random() < 0.5 ? 1 : -1, spot.s + this.random() * 20);
        this.place(a, 1);
        a.speed = this.kind === 'car' ? 6 : 0;
        a.waited = 0;
        if (around?.occupied(a.x, a.z, this.kind === 'car' ? 9 : 1)) {
          a.path = null; // taken: try elsewhere on the next frame
          continue;
        }
        around?.add(a);
      }
      if (this.kind === 'car') {
        const limit = (a.path!.width > 12 ? 15 : 10) * (this.urgent(a) ? 1.5 : 0.85 + a.taste * 0.3);
        const gap = Math.min(around?.gap(a) ?? Infinity, this.urgent(a) ? Infinity : (stop?.(a) ?? Infinity));
        const wanted = Math.min(a.bend > 0.3 ? 5 : limit, Math.max(0, (gap - 6.5) * 0.9));
        a.speed += Math.max(-14 * dt, Math.min(3.5 * dt, wanted - a.speed));
        if (gap < 5) a.speed = 0;
        a.waited = a.speed < 0.3 ? a.waited + dt : 0;
        // A knot that does not undo itself is cleared away.
        if (a.waited > 45) {
          a.path = null;
          continue;
        }
      } else a.speed = (stop?.(a) ?? Infinity) < 1.5 ? 0 : 1.1 + a.taste * 0.6;
      const before = { path: a.path, dir: a.dir, s: a.s, offset: a.offset, x: a.x, z: a.z, heading: a.heading, y: a.y, climb: a.climb };
      if (this.kind === 'car') {
        if (a.speed > 0 && !this.drive(a, dt)) {
          a.path = null;
          continue;
        }
        if (around?.collides(a, before)) Object.assign(a, before, { speed: 0 });
        continue;
      }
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
}

/** A line served on a fixed interval with a stop at every station, so its position depends on the clock alone. */
export class Service {
  readonly duration: number;
  private marks: { t: number; s: number }[] = [];
  readonly path: Path;
  readonly interval: number;
  private shift: number;
  constructor(path: Path, stops: number[], speed: number, dwell: number, interval: number, shift = 0) {
    this.path = path;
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
  /** Metres from the start for every vehicle on the line at `clock` seconds. */
  positions(clock: number) {
    const result: number[] = [];
    for (let t = (clock + this.shift) % this.interval; t < this.duration; t += this.interval) {
      const i = this.marks.findIndex(m => m.t > t);
      if (i < 1) continue;
      const [a, b] = [this.marks[i - 1], this.marks[i]];
      const f = (t - a.t) / (b.t - a.t);
      result.push(a.s + (b.s - a.s) * f);
    }
    return result;
  }
}

const CYCLE = 56;
/** 0 red, 1 yellow, 2 green for traffic running mostly east-west, or mostly north-south. */
export function signalState(clock: number, eastWest: boolean): 0 | 1 | 2 {
  const t = (((clock + (eastWest ? 0 : CYCLE / 2)) % CYCLE) + CYCLE) % CYCLE;
  return t < 24 ? 2 : t < 27 ? 1 : 0;
}

/** Traffic lights by square, `list` as in Transport. */
export class Signals {
  private grid = new Map<string, { x: number; z: number; /** How far before the light itself the line to stop at is. */ line: number; /** Direction and half the width of the road, or of both roads that cross here. */ roads: number[]; half: number }[]>();
  constructor(list: number[]) {
    for (let i = 0; i < list.length; i += 5) {
      const [angle, half] = [(list[i + 2] * Math.PI) / 180, list[i + 3] / 20];
      const k = `${Math.floor(list[i] / 30)}_${Math.floor(list[i + 1] / 30)}`;
      this.grid.set(k, [...(this.grid.get(k) ?? []), { x: list[i], z: list[i + 1], line: list[i + 4] ? half + 2 : 0, roads: list[i + 4] ? [angle, angle + Math.PI / 2] : [angle], half }]);
    }
  }
  /** Metres to a red or yellow light ahead, for a car that can still stop. */
  ahead(a: Body, clock: number) {
    if (Math.abs(a.y ?? 0) > 2) return Infinity;
    const [fx, fz] = [Math.cos(a.heading), Math.sin(a.heading)];
    if (signalState(clock, Math.abs(fx) > Math.abs(fz)) === 2) return Infinity;
    let best = Infinity;
    for (const { x, z, line } of this.around(a)) {
      const ahead = (x - a.x) * fx + (z - a.z) * fz - line;
      if (ahead > 5 && ahead < best && Math.abs((z - a.z) * fx - (x - a.x) * fz) < 9) best = ahead;
    }
    return best;
  }
  private *around(a: Body) {
    const [cx, cz] = [Math.floor(a.x / 30), Math.floor(a.z / 30)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) yield* this.grid.get(`${cx + i}_${cz + j}`) ?? [];
  }
  /** Metres to the kerb for somebody on foot about to cross a road by these lights whose cars do not stand at red. */
  kerb(a: Body, clock: number) {
    if (Math.abs(a.y ?? 0) > 2) return Infinity;
    const [fx, fz] = [Math.cos(a.heading), Math.sin(a.heading)];
    let best = Infinity;
    for (const { x, z, roads, half } of this.around(a)) for (const road of roads) {
      const [ux, uz] = [Math.cos(road), Math.sin(road)];
      const into = fz * ux - fx * uz;
      if (Math.abs(into) < 0.7 || signalState(clock, Math.abs(ux) > Math.abs(uz)) === 0) continue;
      const [dx, dz] = [x - a.x, z - a.z];
      const ahead = (dz * ux - dx * uz) * Math.sign(into) - half;
      if (ahead > 0 && ahead < best && Math.abs(dx * ux + dz * uz) < 22) best = ahead;
    }
    return best;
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
    const near = nearestOn(path, x, z);
    if (near.distance > path.width / 2 + 0.3) continue;
    const at = along(path, near.s);
    if (Math.abs(at.y - now) < 1.2) {
      if (!best || at.y > best.y) best = at;
    } else if (at.y < -1.2) pit ||= !cover.some((from, i) => i % 2 === 0 && near.s >= from / 10 && near.s <= cover[i + 1] / 10);
  }
  return best ?? (Math.abs(now) < 1.2 && !pit ? { y: 0, climb: 0, dx: 1, dz: 0 } : null);
}

/** Distance along the path of the point nearest to x, z. */
export function nearestOn(path: Path, x: number, z: number) {
  let best = { s: 0, distance: Infinity };
  for (let i = 1; i < path.at.length; i++) {
    const [ax, az, bx, bz] = path.p.subarray(i * 2 - 2, i * 2 + 2);
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const distance = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (distance < best.distance) best = { s: path.at[i - 1] + (path.at[i] - path.at[i - 1]) * t, distance };
  }
  return best;
}
