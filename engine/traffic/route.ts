import { type Points, WALK, type WalkEdge } from '../types.ts';

export type Walker = 'wheels' | 'feet';
export interface Route {
  /** Metres, x and z in turn. */
  points: Points;
  length: number;
  /** Share of the way about whose surface or access the map says anything. */
  known: number;
  steps: number;
  ramps: number;
  /** Numbers of the pieces walked. */
  edges: number[];
}

/** How much longer a metre of this path feels; infinite when it cannot be passed. */
export function effort(f: number, who: Walker) {
  if (who === 'feet') return f & WALK.steps ? 1.3 : f & WALK.road ? 1.1 : 1;
  if (f & WALK.closed) return Infinity;
  if (f & WALK.steps) return f & WALK.ramp ? 2 : Infinity;
  return (f & WALK.rough ? 3 : 1) * (f & WALK.road ? 1.25 : 1);
}

/** Smallest first: a binary heap of costs and the node of each. Two lists of numbers and no pairs, for a way through a district puts in tens of thousands. */
export class Queue {
  private costs: number[] = [];
  private nodes: number[] = [];
  /** What the one that was taken out last costs. */
  cost = 0;
  get size() {
    return this.costs.length;
  }
  push(cost: number, node: number) {
    const { costs, nodes } = this;
    let i = costs.length;
    for (let up = (i - 1) >> 1; i && costs[up] > cost; up = (i - 1) >> 1) {
      costs[i] = costs[up];
      nodes[i] = nodes[up];
      i = up;
    }
    costs[i] = cost;
    nodes[i] = node;
  }
  /** Takes out the node that costs least. */
  pop() {
    const { costs, nodes } = this, top = nodes[0];
    this.cost = costs[0];
    const cost = costs.pop()!, node = nodes.pop()!, { length } = costs;
    if (!length) return top;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let least = i, smallest = cost;
      if (l < length && costs[l] < smallest) {
        least = l;
        smallest = costs[l];
      }
      if (r < length && costs[r] < smallest) least = r;
      if (least === i) break;
      costs[i] = costs[least];
      nodes[i] = nodes[least];
      i = least;
    }
    costs[i] = cost;
    nodes[i] = node;
    return top;
  }
}

/** The point of a path nearest to a place: which piece, how far along it from its first end, and how far the place is from it. */
export interface Snap { edge: number; along: number; gap: number; x: number; z: number }

/** Where one gets on foot from one place: see Walkways.reach. */
export interface Reach {
  /** Metres walked to every junction; Infinity beyond the limit. */
  at: Float64Array;
  /** The pieces of paths got to, each x and z in turn, metres; the last of a way is cut where the limit is. */
  lines: Points[];
  /** The way to a place, door to door: metres, and the line of it. Null when no path leads there within the limit. */
  to(x: number, z: number): { metres: number; points: Points } | null;
}

const GRID = 100;

/** Every path of the city for people on foot or on wheels. */
export class Walkways {
  private nodes: [number, number][] = [];
  private ends: { edge: number; to: number }[][] = [];
  private lengths: number[];
  /** The junction each piece starts at. */
  private tips: number[] = [];
  /** The pieces themselves, as walk.json has them: for the functions that look at what a piece is. */
  readonly edges: WalkEdge[];
  /** Which island of connected paths a node belongs to, for each kind of walker. */
  private islands = new Map<Walker, { of: Int32Array; largest: number }>();

  constructor(edges: WalkEdge[]) {
    this.edges = edges;
    const index = new Map<string, number>();
    const node = (x: number, z: number) => {
      const key = `${x},${z}`;
      let i = index.get(key);
      if (i === undefined) {
        index.set(key, (i = this.nodes.push([x / 10, z / 10]) - 1));
        this.ends.push([]);
      }
      return i;
    };
    this.lengths = edges.map(({ p }, edge) => {
      const [a, b] = [node(p[0], p[1]), node(p.at(-2)!, p.at(-1)!)];
      this.ends[a].push({ edge, to: b });
      this.ends[b].push({ edge, to: a });
      this.tips[edge] = a;
      let length = 0;
      for (let i = 2; i < p.length; i += 2) length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 10;
      return length;
    });
  }

  private island(who: Walker) {
    const ready = this.islands.get(who);
    if (ready) return ready;
    const of = new Int32Array(this.nodes.length).fill(-1);
    let [largest, most] = [0, 0];
    for (let start = 0; start < of.length; start++) {
      if (of[start] >= 0) continue;
      const stack = [start];
      let size = 0;
      of[start] = start;
      while (stack.length) {
        const at = stack.pop()!;
        size++;
        for (const { edge, to } of this.ends[at]) if (of[to] < 0 && effort(this.edges[edge].f, who) < Infinity) {
          of[to] = start;
          stack.push(to);
        }
      }
      if (size > most) [largest, most] = [start, size];
    }
    const result = { of, largest };
    this.islands.set(who, result);
    return result;
  }

  /** Nearest junction from which most of the city can be reached. */
  private nearest(x: number, z: number, who: Walker) {
    const { of, largest } = this.island(who);
    let [best, least] = [-1, Infinity];
    this.nodes.forEach(([nx, nz], i) => {
      const d = (nx - x) ** 2 + (nz - z) ** 2;
      if (d < least && of[i] === largest) [best, least] = [i, d];
    });
    return best;
  }

  /** `price` makes a metre of a piece dearer, never cheaper than one: for those who would rather walk elsewhere. `forward` says the piece is walked in the order of its points. */
  find(from: { x: number; z: number }, to: { x: number; z: number }, who: Walker, price?: (p: Points, edge: number, forward: boolean) => number): Route | null {
    const [start, goal] = [this.nearest(from.x, from.z, who), this.nearest(to.x, to.z, who)];
    if (start < 0 || goal < 0) return null;
    const cost = new Float64Array(this.nodes.length).fill(Infinity);
    const came = new Map<number, { edge: number; from: number }>();
    const [gx, gz] = this.nodes[goal];
    // No path is easier than a metre per metre, so the straight distance never promises too much.
    const ahead = (i: number) => Math.hypot(this.nodes[i][0] - gx, this.nodes[i][1] - gz);
    const queue = new Queue();
    cost[start] = 0;
    queue.push(ahead(start), start);
    while (queue.size) {
      const at = queue.pop(), estimate = queue.cost;
      if (at === goal) break;
      if (estimate > cost[at] + ahead(at) + 1e-6) continue;
      for (const { edge, to: next } of this.ends[at]) {
        const total = cost[at] + this.lengths[edge] * effort(this.edges[edge].f, who) * (price?.(this.edges[edge].p, edge, this.tips[edge] === at) ?? 1);
        if (total < cost[next]) {
          cost[next] = total;
          came.set(next, { edge, from: at });
          queue.push(total + ahead(next), next);
        }
      }
    }
    if (cost[goal] === Infinity) return null;
    const pieces: Points[] = [];
    const walked: number[] = [];
    let [length, known, steps, ramps] = [0, 0, 0, 0];
    for (let at = goal; at !== start; ) {
      const { edge, from: before } = came.get(at)!;
      const { p, f } = this.edges[edge];
      const forward = this.nodes[before][0] * 10 === p[0] && this.nodes[before][1] * 10 === p[1];
      const line: Points = [];
      for (let i = 0; i < p.length; i += 2) {
        const k = forward ? i : p.length - 2 - i;
        line.push(p[k] / 10, p[k + 1] / 10);
      }
      pieces.unshift(line);
      walked.unshift(edge);
      length += this.lengths[edge];
      if (f & WALK.known) known += this.lengths[edge];
      if (f & WALK.steps) f & WALK.ramp ? ramps++ : steps++;
      at = before;
    }
    return { points: pieces.flat(), length, known: length ? known / length : 0, steps, ramps, edges: walked };
  }

  /** Which pieces cross every square of GRID metres: asked once for every place, and there are thousands. */
  private squares?: Map<string, number[]>;
  private grid() {
    if (this.squares) return this.squares;
    const squares = new Map<string, number[]>();
    this.edges.forEach(({ p }, edge) => {
      for (let i = 2; i < p.length; i += 2) {
        const [x0, x1] = [p[i - 2], p[i]].sort((a, b) => a - b).map(v => Math.floor(v / 10 / GRID));
        const [z0, z1] = [p[i - 1], p[i + 1]].sort((a, b) => a - b).map(v => Math.floor(v / 10 / GRID));
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const list = squares.get(`${x}_${z}`) ?? squares.set(`${x}_${z}`, []).get(`${x}_${z}`)!;
          if (list.at(-1) !== edge) list.push(edge);
        }
      }
    });
    return (this.squares = squares);
  }

  /** The nearest point of a path, not only of a junction: half a block is lost otherwise. Only of paths that lead somewhere, and no farther than a kilometre. */
  snap(x: number, z: number): Snap | null {
    const { of, largest } = this.island('feet');
    const squares = this.grid();
    const [cx, cz] = [Math.floor(x / GRID), Math.floor(z / GRID)];
    let best: Snap | null = null;
    let least = Infinity;
    const look = (edge: number) => {
      if (of[this.tips[edge]] !== largest) return;
      const { p } = this.edges[edge];
      let along = 0;
      for (let i = 2; i < p.length; i += 2) {
        const [ax, az, bx, bz] = [p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10];
        const [dx, dz] = [bx - ax, bz - az];
        const long = Math.hypot(dx, dz);
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (long * long || 1)));
        const off = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
        if (off < least) {
          least = off;
          best = { edge, along: along + long * t, gap: Math.sqrt(off), x: ax + dx * t, z: az + dz * t };
        }
        along += long;
      }
    };
    // Rings of squares outwards, until nothing farther can be nearer.
    for (let ring = 0; ring <= 1000 / GRID && !(Math.sqrt(least) <= (ring - 1) * GRID); ring++) {
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) === ring) squares.get(`${cx + i}_${cz + j}`)?.forEach(look);
      }
    }
    return best;
  }

  /** The part of a piece between so many metres from its first end and so many, in that direction. */
  private cut(edge: number, from: number, to: number): Points {
    const { p } = this.edges[edge];
    const [low, high] = from < to ? [from, to] : [to, from];
    const line: [number, number][] = [];
    let along = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10];
      const long = Math.hypot(bx - ax, bz - az);
      const here = (at: number): [number, number] => [ax + ((bx - ax) * (at - along)) / (long || 1), az + ((bz - az) * (at - along)) / (long || 1)];
      if (along + long >= low && along <= high) {
        if (!line.length) line.push(here(Math.max(along, low)));
        line.push(here(Math.min(along + long, high)));
      }
      along += long;
    }
    return (from < to ? line : line.reverse()).flat();
  }

  /** Walking metres from the nearest of many places to every junction, up to `metres`: `reach` for all of them in one pass. */
  spread(from: { x: number; z: number }[], metres: number): Float64Array {
    const at = new Float64Array(this.nodes.length).fill(Infinity);
    const queue = new Queue();
    const offer = (node: number, cost: number) => {
      if (cost >= at[node] || cost > metres) return;
      at[node] = cost;
      queue.push(cost, node);
    };
    for (const point of from) {
      const start = this.snap(point.x, point.z);
      if (!start) continue;
      const a = this.tips[start.edge];
      const b = this.ends[a].find(e => e.edge === start.edge)!.to;
      offer(a, start.gap + start.along);
      offer(b, start.gap + this.lengths[start.edge] - start.along);
    }
    while (queue.size) {
      const node = queue.pop(), { cost } = queue;
      if (cost > at[node]) continue;
      for (const { edge, to } of this.ends[node]) {
        if (effort(this.edges[edge].f, 'feet') === Infinity) continue;
        offer(to, cost + this.lengths[edge]);
      }
    }
    return at;
  }

  /** Every piece of path with one end within `metres` of `around` (straight): its two junctions and its line in metres. */
  pieces(around: { x: number; z: number }, metres: number): { line: Points; a: number; b: number }[] {
    const near = (node: number) => Math.hypot(this.nodes[node][0] - around.x, this.nodes[node][1] - around.z) <= metres;
    const out: { line: Points; a: number; b: number }[] = [];
    this.edges.forEach((_, edge) => {
      const a = this.tips[edge];
      const b = this.ends[a].find(e => e.edge === edge)!.to;
      if (near(a) || near(b)) out.push({ line: this.cut(edge, 0, this.lengths[edge]), a, b });
    });
    return out;
  }

  /** Dijkstra on foot by the length of the paths, starting from the nearest path: the step from the door to it counts. */
  reach(from: { x: number; z: number }, metres: number): Reach {
    const at = new Float64Array(this.nodes.length).fill(Infinity);
    const came = new Map<number, { edge: number; from: number }>();
    const start = this.snap(from.x, from.z);
    const queue = new Queue();
    const offer = (node: number, cost: number, by?: { edge: number; from: number }) => {
      if (cost >= at[node] || cost > metres) return;
      at[node] = cost;
      if (by) came.set(node, by);
      else came.delete(node);
      queue.push(cost, node);
    };
    const ends = (edge: number) => [this.tips[edge], this.ends[this.tips[edge]].find(e => e.edge === edge)!.to] as const;
    if (start) {
      const [a, b] = ends(start.edge);
      offer(a, start.gap + start.along);
      offer(b, start.gap + this.lengths[start.edge] - start.along);
    }
    const touched = new Set<number>();
    while (queue.size) {
      const node = queue.pop(), { cost } = queue;
      if (cost > at[node]) continue;
      for (const { edge, to } of this.ends[node]) {
        if (effort(this.edges[edge].f, 'feet') === Infinity) continue;
        touched.add(edge);
        offer(to, cost + this.lengths[edge], { edge, from: node });
      }
    }
    const lines: Points[] = [];
    const add = (edge: number, a: number, b: number) => b - a > 0.05 && lines.push(this.cut(edge, a, b));
    for (const edge of touched) {
      const [a, b] = ends(edge);
      const long = this.lengths[edge];
      const [fromA, fromB] = [Math.max(0, metres - at[a]), Math.max(0, metres - at[b])];
      if (fromA + fromB >= long) add(edge, 0, long);
      else {
        add(edge, 0, fromA);
        add(edge, long - fromB, long);
      }
    }
    if (start) add(start.edge, Math.max(0, start.along - (metres - start.gap)), Math.min(this.lengths[start.edge], start.along + (metres - start.gap)));

    const to = (x: number, z: number) => {
      const goal = start && this.snap(x, z);
      if (!start || !goal) return null;
      const [a, b] = ends(goal.edge);
      const long = this.lengths[goal.edge];
      const ways = [
        { cost: at[a] + goal.along, node: a, along: 0 },
        { cost: at[b] + long - goal.along, node: b, along: long },
        ...(goal.edge === start.edge ? [{ cost: start.gap + Math.abs(goal.along - start.along), node: -1, along: start.along }] : []),
      ];
      const best = ways.reduce((p, q) => (q.cost < p.cost ? q : p));
      const total = best.cost + goal.gap;
      if (!(total <= metres)) return null;
      const pieces: Points[] = [this.cut(goal.edge, best.along, goal.along)];
      if (best.node >= 0) {
        let node = best.node;
        for (let by = came.get(node); by; by = came.get(node)) {
          const long = this.lengths[by.edge];
          const forward = ends(by.edge)[0] === by.from;
          pieces.unshift(this.cut(by.edge, forward ? 0 : long, forward ? long : 0));
          node = by.from;
        }
        pieces.unshift(this.cut(start.edge, start.along, node === ends(start.edge)[0] ? 0 : this.lengths[start.edge]));
      }
      return { metres: total, points: [from.x, from.z, ...pieces.flat(), x, z] };
    };
    return { at, lines, to };
  }
}
