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
}

/** How much longer a metre of this path feels; infinite when it cannot be passed. */
export function effort(f: number, who: Walker) {
  if (who === 'feet') return f & WALK.steps ? 1.3 : f & WALK.road ? 1.1 : 1;
  if (f & WALK.closed) return Infinity;
  if (f & WALK.steps) return f & WALK.ramp ? 2 : Infinity;
  return (f & WALK.rough ? 3 : 1) * (f & WALK.road ? 1.25 : 1);
}

/** Smallest first; a binary heap of [cost, node]. */
export class Queue {
  private items: [number, number][] = [];
  get size() {
    return this.items.length;
  }
  push(cost: number, node: number) {
    const a = this.items;
    let i = a.push([cost, node]) - 1;
    while (i && a[(i - 1) >> 1][0] > a[i][0]) {
      [a[i], a[(i - 1) >> 1]] = [a[(i - 1) >> 1], a[i]];
      i = (i - 1) >> 1;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const [l, r] = [i * 2 + 1, i * 2 + 2];
        let least = i;
        if (l < a.length && a[l][0] < a[least][0]) least = l;
        if (r < a.length && a[r][0] < a[least][0]) least = r;
        if (least === i) break;
        [a[i], a[least]] = [a[least], a[i]];
        i = least;
      }
    }
    return top;
  }
}

/** Every path of the city for people on foot or on wheels. */
export class Walkways {
  private nodes: [number, number][] = [];
  private ends: { edge: number; to: number }[][] = [];
  private lengths: number[];
  private edges: WalkEdge[];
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

  find(from: { x: number; z: number }, to: { x: number; z: number }, who: Walker): Route | null {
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
      const [estimate, at] = queue.pop();
      if (at === goal) break;
      if (estimate > cost[at] + ahead(at) + 1e-6) continue;
      for (const { edge, to: next } of this.ends[at]) {
        const total = cost[at] + this.lengths[edge] * effort(this.edges[edge].f, who);
        if (total < cost[next]) {
          cost[next] = total;
          came.set(next, { edge, from: at });
          queue.push(total + ahead(next), next);
        }
      }
    }
    if (cost[goal] === Infinity) return null;
    const pieces: Points[] = [];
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
      length += this.lengths[edge];
      if (f & WALK.known) known += this.lengths[edge];
      if (f & WALK.steps) f & WALK.ramp ? ramps++ : steps++;
      at = before;
    }
    return { points: pieces.flat(), length, known: length ? known / length : 0, steps, ramps };
  }
}
