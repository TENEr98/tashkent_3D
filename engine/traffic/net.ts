import { Queue } from './route.ts';
import type { Points } from '../types.ts';

/** A line things move along, in city metres. */
export interface Path {
  p: Float64Array;
  /** Distance from the start at every point. */
  at: Float64Array;
  length: number;
  /** Height above the ground at every point, on bridges and their ramps. */
  y?: number[];
  width: number;
  oneway: boolean;
  /** People keep beside the road instead of on it. */
  pavement: boolean;
  /** Metres on its left that a one-way road leaves to the opposite one, where the map has them closer than they are wide. */
  tight?: number;
}

export function makePath(points: Points, [ox, oz]: readonly [number, number], width: number, oneway = false, pavement = false, y?: number[]): Path {
  const p = new Float64Array(points.length);
  const at = new Float64Array(points.length / 2);
  for (let i = 0; i < at.length; i++) {
    p[i * 2] = ox + points[i * 2] / 10;
    p[i * 2 + 1] = oz + points[i * 2 + 1] / 10;
    if (i) at[i] = at[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  }
  return { p, at, length: at.at(-1)!, width, oneway, pavement, ...(y && { y: y.map(h => h / 10) }) };
}

export interface Along { x: number; z: number; dx: number; dz: number; y: number; climb: number }
/** Point and unit direction at `s` metres along the path. Whoever asks thousands of times a second brings something to write them `into`. */
export function along({ p, at, length, y }: Path, s: number, into: Along = { x: 0, z: 0, dx: 0, dz: 0, y: 0, climb: 0 }): Along {
  const d = Math.max(0, Math.min(length, s));
  let low = 0;
  let high = at.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (at[middle] <= d) low = middle;
    else high = middle;
  }
  const span = at[high] - at[low] || 1;
  const t = (d - at[low]) / span;
  const ax = p[low * 2], az = p[low * 2 + 1], bx = p[high * 2], bz = p[high * 2 + 1];
  into.x = ax + (bx - ax) * t;
  into.z = az + (bz - az) * t;
  into.dx = (bx - ax) / span;
  into.dz = (bz - az) / span;
  into.y = y ? y[low] + (y[high] - y[low]) * t : 0;
  into.climb = y ? (y[high] - y[low]) / span : 0;
  return into;
}

/** Nearest point along the path. Distance is Infinity if no point is closer than limit metres. */
export function nearestOn(path: Path, x: number, z: number, limit = Infinity) {
  const { p, at } = path;
  const left = x - limit, right = x + limit, top = z - limit, bottom = z + limit;
  // The square of the distance: this runs over every road around, in every frame.
  let s = 0, best = limit * limit, found = false;
  for (let i = 1; i < at.length; i++) {
    const ax = p[i * 2 - 2], az = p[i * 2 - 1], bx = p[i * 2], bz = p[i * 2 + 1];
    // Only skip a segment when both ends lie beyond the same side of the search square.
    if ((ax < left && bx < left) || (ax > right && bx > right) || (az < top && bz < top) || (az > bottom && bz > bottom)) continue;
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const ex = x - ax - dx * t, ez = z - az - dz * t, square = ex * ex + ez * ez;
    if (square >= best) continue;
    best = square;
    found = true;
    s = at[i - 1] + (at[i] - at[i - 1]) * t;
  }
  return { s, distance: found ? Math.sqrt(best) : Infinity };
}

/** Unit direction of travel on the piece of path that ends at point i, or starts there. */
function heading({ p, at }: Path, i: number, dir: 1 | -1, starts = false) {
  const j = Math.max(0, Math.min(at.length - 1, starts ? i + dir : i - dir));
  const [dx, dz] = starts ? [p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]] : [p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1]];
  const length = Math.hypot(dx, dz) || 1;
  return [dx / length, dz / length];
}

/** A way on from a point where paths meet: along `path` from its point i, turning by `angle` (right is positive). */
export interface Way { path: Path; dir: 1 | -1; i: number; angle: number }

/** A place to go to, and once the road to it is known, where on that road one stops. */
export interface Goal { x: number; z: number; path?: Path; s: number; dir: 1 | -1 }

interface Facts {
  /** Which of its points are ends or shared with other paths, and the next such point against and along the path. */
  meets: boolean[];
  ends: number[][];
  ways: Way[][];
  /** Roads that meet at a crossing, and how far from it before and behind they come into the way of those on this path. */
  joints: { s: number; legs: { path: Path; i: number; d: 1 | -1; reach: number[] }[] }[];
  /** Number of its first way: every way of the network has one of its own. */
  first: number;
  /** What survey() found out: ways that lead nowhere, and stretches where a car would stand in others' way. */
  dead: Set<number>;
  busy: number[];
}

const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

/** Paths joined wherever they share a point, as roads do in OpenStreetMap. */
export class Network {
  paths = new Set<Path>();
  private nodes = new Map<string, { path: Path; i: number }[]>();

  add(path: Path) {
    if (path.length < 1) return;
    this.paths.add(path);
    for (let i = 0; i < path.at.length; i++) {
      const k = key(path.p[i * 2], path.p[i * 2 + 1]);
      const node = this.nodes.get(k);
      node?.forEach(n => this.facts.delete(n.path));
      if (node) node.push({ path, i });
      else this.nodes.set(k, [{ path, i }]);
    }
  }

  remove(path: Path) {
    if (!this.paths.delete(path)) return;
    this.facts.delete(path);
    for (let i = 0; i < path.at.length; i++) {
      const k = key(path.p[i * 2], path.p[i * 2 + 1]);
      const rest = this.nodes.get(k)?.filter(n => n.path !== path);
      rest?.forEach(n => this.facts.delete(n.path));
      if (rest?.length) this.nodes.set(k, rest);
      else this.nodes.delete(k);
    }
  }

  private meeting({ p }: Path, i: number) {
    return this.nodes.get(key(p[i * 2], p[i * 2 + 1])) ?? [];
  }
  private onward(path: Path, i: number, dir: 1 | -1) {
    const from = heading(path, i, dir);
    const result: Way[] = [];
    for (const n of this.meeting(path, i)) for (const d of [1, -1] as const) {
      if (n.path === path && n.i === i && d !== dir) continue;
      if (n.i + d < 0 || n.i + d >= n.path.at.length || (d < 0 && n.path.oneway)) continue;
      const to = heading(n.path, n.i, d, true);
      result.push({ path: n.path, dir: d, i: n.i, angle: Math.atan2(from[0] * to[1] - from[1] * to[0], from[0] * to[0] + from[1] * to[1]) });
    }
    // Nobody turns back on the spot where there is another way on.
    const list = result.filter(w => Math.cos(w.angle) > -0.75);
    return list.length ? list : result;
  }

  private numbers = 0;
  private facts = new Map<Path, Facts>();
  /** Worked out once for every path, and again when others join it. */
  private about(path: Path): Facts {
    let facts = this.facts.get(path);
    if (facts) return facts;
    const n = path.at.length;
    const meets = Array.from({ length: n }, (_, i) => i === 0 || i === n - 1 || this.meeting(path, i).length > 1);
    const ends = [-1, 1].map(dir => meets.map((yes, i) => {
      if (!yes || i + dir < 0 || i + dir >= n) return -1;
      do i += dir; while (!meets[i]);
      return i;
    }));
    this.facts.set(path, (facts = { meets, ends, ways: [], joints: [], first: this.numbers, dead: new Set(), busy: [] }));
    this.numbers += n * 2;
    const half = (p: Path) => (p.oneway ? p.width / 2 : Math.max(2.1, p.width / 2));
    meets.forEach((yes, i) => {
      const others = yes ? this.meeting(path, i) : [];
      if (others.length < 2) return;
      const legs = others.flatMap(o => ([1, -1] as const).filter(d => o.i + d >= 0 && o.i + d < o.path.at.length).map(d => {
        const to = heading(o.path, o.i, d, true);
        const reach = ([-1, 1] as const).map(side => {
          if (i + side < 0 || i + side >= n || (o.path === path && o.i === i)) return 0;
          const own = heading(path, i, side, true);
          const cos = own[0] * to[0] + own[1] * to[1];
          const sin = Math.abs(own[0] * to[1] - own[1] * to[0]);
          // Where roads part at a small angle cars line up one after another as in a lane.
          if (cos > 0.8) return 0;
          const swing = path.oneway ? 0 : 3 + 5 * Math.max(0, cos); // those who turn in cut across the other lane, the sharper the more
          return swing + (cos > 0 ? (half(o.path) + half(path) * cos) / sin : half(o.path) * sin);
        });
        return { path: o.path, i: o.i, d, reach };
      }));
      if (legs.length > 2) facts.joints.push({ s: path.at[i], legs });
    });
    return facts;
  }
  /** The next point where paths meet. */
  until = (path: Path, i: number, dir: 1 | -1) => this.about(path).ends[dir > 0 ? 1 : 0][i];
  private on(path: Path, i: number, dir: 1 | -1) {
    return (this.about(path).ways[this.code(i, dir)] ??= this.onward(path, i, dir));
  }
  /** A number of its own for every way. */
  id = ({ path, i, dir }: Pick<Way, 'path' | 'i' | 'dir'>) => this.about(path).first + this.code(i, dir);
  private code = (i: number, dir: 1 | -1) => i * 2 + (dir > 0 ? 1 : 0);

  private known = { x: 0, z: 0, radius: Infinity };
  /** Looks at the roads around a place: which of them only lead to a dead end, and where a car would stand in others' way. */
  survey(x: number, z: number, radius: number) {
    this.known = { x, z, radius };
    const inside = ({ p }: Path, i: number) => (p[i * 2] - x) ** 2 + (p[i * 2 + 1] - z) ** 2 < radius * radius;
    const near: Path[] = [];
    for (const path of this.paths) if (inside(path, 0) || inside(path, path.at.length - 1) || inside(path, path.at.length >> 1)) near.push(path);
    for (const path of near) {
      this.about(path).dead.clear();
      if (path.oneway) path.tight ??= this.overlap(path, near);
    }
    let open: { path: Path; code: number; ways: Way[] }[] = [];
    for (const path of near) this.about(path).ends.forEach((ends, k) => {
      const dir = k ? 1 : -1;
      if (dir > 0 || !path.oneway) ends.forEach((end, i) => end >= 0 && inside(path, end) && open.push({ path, code: this.code(i, dir), ways: this.on(path, end, dir) }));
    });
    for (let before = -1; before !== open.length;) {
      before = open.length;
      open = open.filter(({ path, code, ways }) => ways.some(w => !this.dead(w)) || !this.about(path).dead.add(code));
    }
    const used = (path: Path, i: number, d: 1 | -1) => !this.dead({ path, i, dir: d }) || !this.dead({ path, i: this.until(path, i, d), dir: -d as 1 | -1 });
    for (const path of near) {
      const facts = this.about(path);
      facts.busy = [];
      for (const { s, legs } of facts.joints) {
        const list = legs.filter(l => used(l.path, l.i, l.d));
        if (list.length > 2) facts.busy.push(s - Math.max(...list.map(l => l.reach[0])), s + Math.max(...list.map(l => l.reach[1])));
      }
    }
  }
  private overlap(path: Path, near: Path[]) {
    const middle = along(path, path.length / 2);
    let most = 0;
    for (const other of near) {
      if (!other.oneway || other === path) continue;
      const to = along(other, other.length / 2);
      if (Math.hypot(to.x - middle.x, to.z - middle.z) > (path.length + other.length) / 2 + 20) continue;
      // Not at the ends: there they meet.
      for (let s = 15; s < path.length - 15; s += 15) {
        const at = along(path, s);
        const near = nearestOn(other, at.x, at.z);
        const cover = (path.width + other.width) / 2 - near.distance;
        if (cover <= most || near.s < 10 || near.s > other.length - 10) continue;
        const b = along(other, near.s);
        if (Math.abs(b.y - at.y) < 2 && b.dx * at.dx + b.dz * at.dz < -0.9) most = cover;
      }
    }
    return Math.min(most / 2, path.width * 0.35);
  }
  private dead({ path, i, dir }: Pick<Way, 'path' | 'i' | 'dir'>) {
    return (dir < 0 && path.oneway) || !!this.facts.get(path)?.dead.has(this.code(i, dir));
  }
  /** Does the road at `s` lead anywhere in this direction? */
  leads(path: Path, s: number, dir: 1 | -1) {
    let i = dir > 0 ? path.at.findLastIndex(d => d <= s) : path.at.findIndex(d => d >= s);
    while (i > 0 && i < path.at.length - 1 && !this.joins(path, i)) i -= dir;
    return !this.dead({ path, i, dir });
  }
  /** Is there a choice of ways at point i, or an end? */
  joins(path: Path, i: number) {
    return this.about(path).meets[i] ?? true;
  }
  /** Would a car of this half-length at `s` stand in the way of those who cross or join? */
  busy(path: Path, s: number, half: number) {
    const { busy: list } = this.about(path);
    for (let i = 0; i < list.length; i += 2) if (s + half > list[i] && s - half < list[i + 1]) return true;
    return false;
  }
  /** Where a car can go on from point i, without the ways that only lead to a dead end; turning back only when there is nothing else. */
  ways(path: Path, i: number, dir: 1 | -1): Way[] {
    const all = this.on(path, i, dir);
    const live = all.filter(w => !this.dead(w));
    if (live.length) return live;
    return all.length || path.oneway ? all : [{ path, dir: -dir as 1 | -1, i, angle: Math.PI }];
  }

  /**
   * The ways to take from point i of `path` to a goal. One further away than the roads looked at is only approached: the ways end where those roads do.
   * `avoid` names ways not to take, `ease` tells how much longer a metre of a road feels, not less than 0.9; without it and the dislike of turns the way is the shortest.
   */
  route(path: Path, i: number, dir: 1 | -1, goal: Goal, ease?: (path: Path) => number, avoid?: (id: number) => boolean) {
    const { x, z, radius } = this.known;
    const list: { way: Way; end: number; before: number; length: number }[] = [];
    const best = new Map<number, number>();
    const queue = new Queue();
    const go = (way: Way, before: number, cost: number) => {
      const id = this.id(way);
      if (avoid?.(id)) return;
      const end = this.until(way.path, way.i, way.dir);
      const [from, to] = [way.path.at[way.i], way.path.at[end]];
      const here = way.path === goal.path && way.dir === goal.dir && (goal.s - from) * way.dir >= 0 && (to - goal.s) * way.dir >= 0;
      const metres = here ? Math.abs(goal.s - from) : Math.abs(to - from);
      const turn = ease ? Math.abs(way.angle) * (way.angle < 0 ? 14 : 8) : 0;
      const total = cost + metres * (ease?.(way.path) ?? 1) + turn;
      if (!here && total >= (best.get(id) ?? Infinity)) return;
      if (!here) best.set(id, total);
      const [ex, ez] = [way.path.p[end * 2], way.path.p[end * 2 + 1]];
      const out = Math.hypot(ex - x, ez - z) > radius;
      const n = list.push({ way, end: here ? -1 : out ? -2 : end, before, length: (list[before]?.length ?? 0) + metres }) - 1;
      costs[n] = total;
      queue.push(total + (here ? 0 : Math.hypot(ex - goal.x, ez - goal.z) * 0.9), n);
    };
    const costs: number[] = [];
    for (const way of this.ways(path, i, dir)) go(way, -1, 0);
    while (queue.size) {
      const [, n] = queue.pop();
      const { way, end, length } = list[n];
      // At the goal, or leaving the roads looked at towards a goal beyond them.
      if (end === -1 || (end === -2 && !goal.path)) {
        const ways: Way[] = [];
        for (let k = n; k >= 0; k = list[k].before) ways.unshift(list[k].way);
        return { ways, length };
      }
      if (end >= 0) for (const next of this.ways(way.path, end, way.dir)) go(next, n, costs[n]);
    }
    return null;
  }

  /** Where one can go on after reaching the end of `path` in direction `dir`; turning back only at a dead end. */
  next(path: Path, dir: 1 | -1, random: () => number): { path: Path; dir: 1 | -1; s: number } | null {
    const end = dir > 0 ? path.at.length - 1 : 0;
    const options: { path: Path; dir: 1 | -1; s: number }[] = [];
    for (const n of this.nodes.get(key(path.p[end * 2], path.p[end * 2 + 1])) ?? []) {
      if (n.path === path && n.i === end) continue;
      if (n.i < n.path.at.length - 1) options.push({ path: n.path, dir: 1, s: n.path.at[n.i] });
      if (n.i > 0 && !n.path.oneway) options.push({ path: n.path, dir: -1, s: n.path.at[n.i] });
    }
    if (options.length) {
      // Nobody turns back on the spot where there is another way on.
      const from = heading(path, end, dir);
      const onward = options.filter(o => {
        const to = heading(o.path, o.path.at.indexOf(o.s), o.dir, true);
        return from[0] * to[0] + from[1] * to[1] > -0.75;
      });
      const list = onward.length ? onward : options;
      return list[Math.floor(random() * list.length)];
    }
    return path.oneway ? null : { path, dir: -dir as 1 | -1, s: path.at[end] };
  }
}
