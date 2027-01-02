import { PAVEMENT } from '../ground/geometry.ts';
import type { Path } from '../traffic/net.ts';
import { Queue } from '../traffic/route.ts';
import type { Cell, Points } from '../types.ts';

/** What lies at a spot. The later ones are painted over the earlier; one walks on the first three. */
export const [FREE, /** A footpath level with the ground. */ PATH, /** Raised by the height of a kerb. */ PAVED, WATER, /** A quiet street, crossed anywhere. */ LANE, /** Crossed on a zebra only. */ ROAD, /** A tree, a post, a parked car: roughly, see Ground.stand. */ THING, WALL, /** Part of the model of a famous place. */ MODEL] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const STEP = 0.5;
const square = (x: number, z: number) => Math.floor(x / 8) * 100_003 + Math.floor(z / 8);
/** A trunk, a lamp, a post of the lights. */
export const TRUNK = [-0.15, 0.15, -0.15, 0.15] as const;
/** The middle of somebody who walks and both elbows. */
const ELBOWS = [0, -0.4, 0.4];
/** From the middle of somebody who squeezes past a thing to its edge. */
const SHOULDER = 0.18;
/** Plan of a square of the city in cells of half a metre: what one may walk on. */
export class Ground {
  readonly n: number;
  private x0: number;
  private z0: number;
  private cells: Uint8Array;
  /** What stands about, by squares of eight metres: x, z, direction, back, front, left and right edge by turns. */
  private things = new Map<number, number[]>();
  constructor(x: number, z: number, half: number) {
    this.n = Math.ceil((half * 2) / STEP);
    // On a grid of its own, or the same tree would fall into another cell every time.
    [this.x0, this.z0] = [x - half, z - half].map(v => Math.floor(v / STEP) * STEP);
    this.cells = new Uint8Array(this.n * this.n);
  }
  at(x: number, z: number) {
    const i = Math.floor((x - this.x0) / STEP), j = Math.floor((z - this.z0) / STEP);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? WALL : this.cells[j * this.n + i];
  }
  /** Puts down a thing that people walk round: exactly in the list, roughly on the plan. */
  stand(x: number, z: number, angle: number, edges: readonly [back: number, front: number, left: number, right: number]) {
    const size = this.n * STEP;
    if (x < this.x0 || z < this.z0 || x > this.x0 + size || z > this.z0 + size) return;
    const k = square(x, z);
    const list = this.things.get(k);
    if (list) list.push(x, z, angle, ...edges);
    else this.things.set(k, [x, z, angle, ...edges]);
    if (edges[1] - edges[0] > 0.5) return this.box(x, z, angle, [edges[0], edges[1], edges[2] + 0.15, edges[3] - 0.15], THING);
    // A trunk or a post: the four cells around it.
    const [i, j] = [Math.round((x - this.x0) / STEP), Math.round((z - this.z0) / STEP)];
    if (i < 1 || j < 1 || i >= this.n || j >= this.n) return;
    for (const c of [j * this.n + i, (j - 1) * this.n + i]) this.cells[c] = this.cells[c - 1] = THING;
  }
  /** Things within a few metres of a place, each as in stand(). */
  about(x: number, z: number) {
    const found: number[][] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = this.things.get(square(x + i * 8, z + j * 8)) ?? [];
      for (let k = 0; k < list.length; k += 7) if (Math.abs(list[k] - x) < 7 && Math.abs(list[k + 1] - z) < 7) found.push(list.slice(k, k + 7));
    }
    return found;
  }
  /** Rings in metres, a flat list each; the inner ones are holes. */
  fill(rings: number[][], value: number) {
    let low = Infinity, high = -Infinity;
    for (const p of rings) for (let i = 1; i < p.length; i += 2) {
      if (p[i] < low) low = p[i];
      if (p[i] > high) high = p[i];
    }
    const last = Math.min(this.n - 1, Math.floor((high - this.z0) / STEP - 0.5));
    const xs: number[] = [];
    for (let row = Math.max(0, Math.ceil((low - this.z0) / STEP - 0.5)); row <= last; row++) {
      const z = this.z0 + (row + 0.5) * STEP;
      xs.length = 0;
      for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if (p[i + 1] > z !== p[j + 1] > z) xs.push(p[i] + ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]));
      }
      // Mostly two numbers: sorted by hand, for there are hundreds of thousands of rows.
      for (let k = 1; k < xs.length; k++) {
        const v = xs[k];
        let m = k - 1;
        for (; m >= 0 && xs[m] > v; m--) xs[m + 1] = xs[m];
        xs[m + 1] = v;
      }
      for (let k = 1; k < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil((xs[k - 1] - this.x0) / STEP - 0.5));
        const to = Math.min(this.n, Math.floor((xs[k] - this.x0) / STEP - 0.5) + 1);
        if (from < to) this.cells.fill(value, row * this.n + from, row * this.n + to);
      }
    }
  }
  /** Every cell an outline passes through, so that whoever is on a free one is outside. */
  rim(p: number[], value: number) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const parts = Math.ceil(Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) / 0.35);
      for (let k = 0; k < parts; k++) this.dot(p[j] + ((p[i] - p[j]) * k) / parts, p[j + 1] + ((p[i + 1] - p[j + 1]) * k) / parts, value);
    }
  }
  dot(x: number, z: number, value: number) {
    const [i, j] = [Math.floor((x - this.x0) / STEP), Math.floor((z - this.z0) / STEP)];
    if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.cells[j * this.n + i] = value;
  }
  strip(ax: number, az: number, bx: number, bz: number, half: number, value: number) {
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const [nx, nz] = [(-(bz - az) / length) * half, ((bx - ax) / length) * half];
    this.fill([[ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]], value);
  }
  disc(x: number, z: number, r: number, value: number) {
    this.fill([Array.from({ length: 24 }, (_, i) => (i % 2 ? z + Math.sin(((i - 1) * Math.PI) / 12) * r : x + Math.cos((i * Math.PI) / 12) * r))], value);
  }
  box(x: number, z: number, angle: number, [back, front, left, right]: readonly [number, number, number, number], value: number) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.fill([[[back, left], [front, left], [front, right], [back, right]].flatMap(([u, v]) => [x + c * u - s * v, z + s * u + c * v])], value);
  }
  /** How much longer a straight line feels than a path: up to a quarter where it leads over grass and streets. */
  rough(ax: number, az: number, bx: number, bz: number) {
    let off = 0;
    for (let k = 0; k < 8; k++) {
      const what = this.at(ax + ((bx - ax) * (k + 0.5)) / 8, az + ((bz - az) * (k + 0.5)) / 8);
      if (what !== PATH && what !== PAVED) off++;
    }
    return 1 + off / 32;
  }
  /** Which way a quiet street runs at a point, radians: where one sees most of it. */
  private axis(x: number, z: number) {
    let [best, most] = [0, -1];
    for (let a = 0; a < Math.PI; a += Math.PI / 16) {
      const [ux, uz] = [Math.cos(a), Math.sin(a)];
      let sum = 0;
      for (const way of [-0.5, 0.5]) for (let k = 1; k < 25 && this.at(x + ux * k * way, z + uz * k * way) === LANE; k++) sum++;
      if (sum > most) [best, most] = [a, sum];
    }
    return best;
  }
  /** Can a person go straight from a to b? 0 yes, 1 square across a quiet street, Infinity no. */
  straight(ax: number, az: number, bx: number, bz: number) {
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.05) return 0;
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
    let [first, last] = [-1, 0];
    for (let d = 0; d <= length; d += 0.4) for (const side of ELBOWS) {
      const what = this.at(ax + ux * d - uz * side, az + uz * d + ux * side);
      if (what >= WALL || what === WATER || what === ROAD || (what === THING && d > 0.35 && d < length - 0.35)) return Infinity;
      if (side || what !== LANE) continue;
      if (first < 0) first = d;
      last = d;
    }
    if (first < 0) return 0;
    if (last - first < 2) return 1; // a corner, or the very end of a lane
    const street = this.axis(ax + (ux * (first + last)) / 2, az + (uz * (first + last)) / 2);
    return last - first < 8 && Math.abs(ux * Math.sin(street) - uz * Math.cos(street)) > 0.75 ? 1 : Infinity;
  }
}

/** Data of one square kilometre with the place of its corner. */
export interface Quarter { ox: number; oz: number; cell: Pick<Cell, 'roads' | 'buildings' | 'pavements' | 'crossings' | 'trees' | 'parked' | 'lamps' | 'fences' | 'waterways' | 'areas'> }

/** A road that lies on the ground, rather than on a bridge above it. */
const low = (y: number[] | undefined, i: number) => !y || Math.min(y[i - 1], y[i]) < 25;
const metres = (p: Points, ox: number, oz: number) => p.map((v, i) => (i % 2 ? oz : ox) + v / 10);

/** Every way one can go on foot around a place: pavements, footpaths, edges of lanes, zebras, and straight across the open ground between them. */
export class Ways {
  readonly x: number;
  readonly z: number;
  readonly half: number;
  readonly ground: Ground;
  xs: number[] = [];
  zs: number[] = [];
  ys: number[] = [];
  /** Neighbour and how much longer a metre feels on the way there, by turns. */
  readonly links: number[][] = [];
  private grid = new Map<number, number[]>();
  private islands = new Int32Array(0);
  private sizes = new Map<number, number>();
  private cost = new Float64Array(0);
  private came = new Int32Array(0);

  constructor(x: number, z: number, half: number) {
    this.x = x;
    this.z = z;
    this.half = half;
    this.ground = new Ground(x, z, half);
  }

  add(x: number, z: number, y = 0) {
    const i = this.xs.push(x) - 1;
    this.zs.push(z);
    this.ys.push(y);
    this.links.push([]);
    const k = square(x, z);
    const list = this.grid.get(k);
    if (list) list.push(i);
    else this.grid.set(k, [i]);
    return i;
  }
  join(a: number, b: number, feels = 1) {
    if (a === b) return;
    this.links[a].push(b, feels);
    this.links[b].push(a, feels);
  }
  /** Nodes within so many metres, nearest first. */
  around(x: number, z: number, reach: number) {
    const found: number[] = [], far: number[] = [], n = Math.ceil(reach / 8);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const list = this.grid.get(square(x + i * 8, z + j * 8));
      if (list) for (const k of list) {
        const d = Math.hypot(this.xs[k] - x, this.zs[k] - z);
        if (d > reach) continue;
        // Each goes to its place at once: there are a dozen of them, and a hundred thousand times.
        let at = found.length;
        for (; at && far[at - 1] > d; at--) {
          far[at] = far[at - 1];
          found[at] = found[at - 1];
        }
        far[at] = d;
        found[at] = k;
      }
    }
    return found;
  }
  /** Can one go straight from here to some way? A lonely node is none. */
  leads = (x: number, z: number, reach: number) => this.around(x, z, reach).some(k => this.links[k].length && this.ground.straight(x, z, this.xs[k], this.zs[k]) < Infinity);
  /** Ties a node to the nearest ones it can be left for, at most one on each side. */
  tie(i: number, reach: number, most = 6) {
    const [x, z] = [this.xs[i], this.zs[i]];
    const sides = new Set<number>();
    let made = 0;
    for (const k of this.around(x, z, reach)) {
      if (k === i || Math.abs(this.ys[k] - this.ys[i]) > 0.6) continue;
      const side = Math.floor(((Math.atan2(this.zs[k] - z, this.xs[k] - x) / Math.PI + 1) * 4) % 8);
      if (sides.has(side)) continue;
      const across = this.ground.straight(x, z, this.xs[k], this.zs[k]);
      if (across === Infinity) continue;
      sides.add(side);
      if (!this.links[i].some((v, n) => n % 2 === 0 && v === k)) this.join(i, k, this.ground.rough(x, z, this.xs[k], this.zs[k]));
      if (++made >= most) break;
    }
    return made;
  }

  /** Lays a line through the points where `ok`, with a node every few metres; returns the nodes, null where it breaks. */
  private lay(line: number[], y: (i: number, t: number) => number, ok: (x: number, z: number, y: number) => boolean, known?: Map<string, number>, step = 5) {
    const nodes: (number | null)[] = [];
    let last: number | null = null;
    const put = (x: number, z: number, h: number, corner: boolean) => {
      if (!ok(x, z, h)) {
        if (last !== null) nodes.push((last = null));
        return;
      }
      const key = corner && known ? `${Math.round(x * 10)},${Math.round(z * 10)}` : '';
      let node = key ? known!.get(key) : undefined;
      if (node === undefined) {
        node = this.add(x, z, h);
        if (key) known!.set(key, node);
      }
      let feels = 1;
      if (last !== null) {
        const [fx, fz] = [this.xs[last], this.zs[last]];
        const parts = Math.ceil(Math.hypot(x - fx, z - fz) / 0.5);
        for (let k = 1; k < parts && last !== null; k++) {
          const [px, pz] = [fx + ((x - fx) * k) / parts, fz + ((z - fz) * k) / parts];
          // Something may stand between two nodes as well: a wall ends the line, a car on the pavement makes another way welcome.
          if (!ok(px, pz, h)) nodes.push((last = null));
          else if (this.ground.at(px, pz) === THING) feels = 1.25;
        }
      }
      if (last !== null) this.join(last, node, feels);
      nodes.push((last = node));
    };
    put(line[0], line[1], y(1, 0), true);
    for (let i = 2; i < line.length; i += 2) {
      const [ax, az, bx, bz] = line.slice(i - 2, i + 2);
      const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
      for (let k = 1; k <= parts; k++) put(ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts, y(i / 2, k / parts), k === parts);
    }
    return nodes;
  }

  /**
   * Does the work bit by bit, so that no frame waits for it. `paint` adds whatever else nobody walks through,
   * `entrances` are those of the metro as in Transport.
   */
  *build(quarters: Quarter[], paint: (ground: Ground) => void, entrances: number[]) {
    const { ground, x, z, half } = this;
    const near = (px: number, pz: number, more = 0) => Math.abs(px - x) < half + more && Math.abs(pz - z) < half + more;
    const segments = function* (p: Points, ox: number, oz: number) {
      for (let i = 2; i < p.length; i += 2) {
        const [ax, az, bx, bz] = [ox + p[i - 2] / 10, oz + p[i - 1] / 10, ox + p[i] / 10, oz + p[i + 1] / 10];
        if (Math.min(ax, bx) < x + half + 20 && Math.max(ax, bx) > x - half - 20 && Math.min(az, bz) < z + half + 20 && Math.max(az, bz) > z - half - 20) yield [ax, az, bx, bz, i / 2] as const;
      }
    };
    for (const { ox, oz, cell } of quarters) {
      for (const { p, w } of cell.waterways) for (const [ax, az, bx, bz] of segments(p, ox, oz)) ground.strip(ax, az, bx, bz, w / 20 + 0.5, WATER);
      for (const { p, k } of cell.areas) if (k === 'water') ground.fill([metres(p, ox, oz)], WATER);
      yield;
      for (const { p, c, w, y } of cell.roads) if (c === 3 && !y) for (const [ax, az, bx, bz] of segments(p, ox, oz)) ground.strip(ax, az, bx, bz, w / 20, PATH);
      for (const p of cell.pavements) {
        for (const [ax, az, bx, bz] of segments(p, ox, oz)) ground.strip(ax, az, bx, bz, PAVEMENT / 2, PAVED);
        // Both ends come down to the road over the last metre.
        for (const [i, j] of [[0, 2], [p.length - 2, p.length - 4]]) {
          const share = Math.min(1, 5 / (Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]) || 1));
          const [ax, az, dx, dz] = [ox + p[i] / 10, oz + p[i + 1] / 10, ((p[j] - p[i]) / 10) * share, ((p[j + 1] - p[i + 1]) / 10) * share];
          ground.strip(ax, az, ax + dx, az + dz, PAVEMENT / 2, PATH);
        }
      }
      yield;
    }
    for (const main of [false, true]) for (const { ox, oz, cell } of quarters) {
      let count = 0;
      for (const { p, w, c, y } of cell.roads) {
        if (c === 3 || (c === 0) === main) continue;
        for (const [ax, az, bx, bz, i] of segments(p, ox, oz)) {
          if (!low(y, i)) continue;
          // A little wider than it is: no cell that is partly asphalt counts as free.
          ground.strip(ax, az, bx, bz, w / 20 + 0.15, main ? ROAD : LANE);
          for (const [cx, cz] of [[ax, az], [bx, bz]]) ground.disc(cx, cz, w / 20 + 0.15, main ? ROAD : LANE);
        }
        if (++count % 40 === 0) yield;
      }
    }
    for (const { ox, oz, cell } of quarters) {
      for (let i = 0; i < cell.trees.length; i += 2) ground.stand(ox + cell.trees[i] / 10, oz + cell.trees[i + 1] / 10, 0, TRUNK);
      for (let i = 0; i < cell.lamps.length; i += 3) ground.stand(ox + cell.lamps[i] / 10, oz + cell.lamps[i + 1] / 10, 0, TRUNK);
      yield;
      for (let i = 0; i < cell.parked.length; i += 3) ground.stand(ox + cell.parked[i] / 10, oz + cell.parked[i + 1] / 10, (cell.parked[i + 2] * Math.PI) / 180, [-2.3, 2.3, -0.9, 0.9]);
      yield;
      for (const p of cell.fences) for (const [ax, az, bx, bz] of segments(p, ox, oz)) ground.strip(ax, az, bx, bz, 0.4, WALL);
      let count = 0;
      for (const b of cell.buildings) {
        if ((b.m ?? 0) >= 22 || !near(ox + b.p[0] / 10, oz + b.p[1] / 10, 150)) continue;
        const rings = [b.p, ...(b.o ?? [])].map(p => metres(p, ox, oz));
        ground.fill(rings, WALL);
        for (const p of rings) ground.rim(p, WALL);
        if (++count % 40 === 0) yield;
      }
    }
    paint(ground);
    yield;

    /** Whose nodes have to be tied to the rest. */
    const loose: number[] = [];
    const ends = (nodes: (number | null)[], every: number) => {
      nodes.forEach((n, i) => n !== null && (i === 0 || i === nodes.length - 1 || nodes[i - 1] === null || nodes[i + 1] === null || (every && i % every === 0)) && loose.push(n));
    };
    for (const { ox, oz, cell } of quarters) {
      for (const p of cell.pavements) if (near(ox + p[0] / 10, oz + p[1] / 10, 100)) ends(this.lay(metres(p, ox, oz), () => 0, (px, pz) => near(px, pz) && ground.at(px, pz) !== WALL), 4);
      yield;
    }
    const known = new Map<string, number>();
    let count = 0;
    for (const { ox, oz, cell } of quarters) for (const { p, c, y, w, s } of cell.roads) {
      if (++count % 25 === 0) yield;
      if (!near(ox + p[0] / 10, oz + p[1] / 10, 300)) continue;
      const height = (i: number, t: number) => (y ? (y[i - 1] + (y[i] - y[i - 1]) * t) / 10 : 0);
      if (c === 3) {
        ends(this.lay(metres(p, ox, oz), height, (px, pz, h) => near(px, pz) && (Math.abs(h) > 2.2 || ground.at(px, pz) <= WATER), known), 6);
        continue;
      }
      if (c !== 0 || s) continue;
      // Nobody has laid a pavement here: people keep to the edge.
      const edges = [-1, 1].map(side => this.lay(beside(metres(p, ox, oz), side * (w / 20 + 0.5)), height, (px, pz, h) => near(px, pz) && h < 0.5 && ground.at(px, pz) <= WATER));
      for (const e of edges) ends(e, 0);
      if (edges[0].length === edges[1].length) for (let i = 2; i < edges[0].length; i += 5) {
        const [a, b] = [edges[0][i], edges[1][i]];
        if (a !== null && b !== null && ground.straight(this.xs[a], this.zs[a], this.xs[b], this.zs[b]) === 1) this.join(a, b, 1.2);
      }
    }
    const kerbs = new Set<number>();
    for (const { ox, oz, cell } of quarters) for (let i = 0; i < cell.crossings.length; i += 4) {
      const [px, pz, angle] = [ox + cell.crossings[i] / 10, oz + cell.crossings[i + 1] / 10, (cell.crossings[i + 2] * Math.PI) / 180];
      if (!near(px, pz) || ground.at(px, pz) !== ROAD && ground.at(px, pz) !== LANE) continue;
      const reach = cell.crossings[i + 3] / 20 + 0.6;
      const [a, b] = [-1, 1].map(side => this.add(px - Math.sin(angle) * reach * side, pz + Math.cos(angle) * reach * side));
      this.join(a, b, 1.1);
      kerbs.add(a).add(b);
    }
    // Two carriageways side by side: the zebras meet between them.
    for (const a of kerbs) for (const b of this.around(this.xs[a], this.zs[a], 4)) if (b < a && kerbs.has(b)) this.join(a, b, 1.1);
    loose.push(...kerbs);
    yield;
    for (let i = 0; i < entrances.length; i += 3) {
      const [ex, ez, degrees] = entrances.slice(i, i + 3);
      if (!near(ex, ez, -20)) continue;
      const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      // Four corners to walk round the stairs.
      const ring = [[-5.4, -3.3], [5.6, -3.3], [5.6, 3.3], [-5.4, 3.3]].map(([u, v]) => this.add(ex + c * u - s * v, ez + s * u + c * v));
      ring.forEach((a, k) => {
        const b = ring[(k + 1) % 4];
        if (ground.straight(this.xs[a], this.zs[a], this.xs[b], this.zs[b]) < Infinity) this.join(a, b, 1.1);
      });
      loose.push(...ring);
    }
    for (const [i, n] of loose.entries()) {
      this.tie(n, 17);
      if (i % 12 === 0) yield;
    }
  }

  /** To be called when all nodes are there: finds out what is connected with what. */
  settle() {
    const n = this.xs.length;
    this.islands = new Int32Array(n).fill(-1);
    this.sizes.clear();
    this.cost = new Float64Array(n).fill(Infinity);
    this.came = new Int32Array(n);
    for (let start = 0; start < n; start++) {
      if (this.islands[start] >= 0) continue;
      const stack = [start];
      let size = 0;
      this.islands[start] = start;
      while (stack.length) {
        this.sizes.set(start, ++size);
        const links = this.links[stack.pop()!];
        for (let i = 0; i < links.length; i += 2) if (this.islands[links[i]] < 0) {
          this.islands[links[i]] = start;
          stack.push(links[i]);
        }
      }
    }
  }
  /** Yards and squares that were left apart are tied to the rest by the shortest straight line there is. */
  *bridge(): Generator<void> {
    this.settle();
    const apart = new Map<number, number[]>();
    for (let i = 0; i < this.xs.length; i++) {
      const { id, size } = this.island(i);
      if (size > 1 && size < 150) apart.set(id, [...(apart.get(id) ?? []), i]);
    }
    for (const nodes of apart.values()) {
      let [from, to, least] = [-1, -1, 45];
      for (let n = 0; n < nodes.length; n += Math.ceil(nodes.length / 12)) {
        const i = nodes[n];
        const [x, z] = [this.xs[i], this.zs[i]];
        const k = this.around(x, z, least).find(k => !this.connected(i, k) && this.links[k].length && this.ground.straight(x, z, this.xs[k], this.zs[k]) < Infinity);
        if (k !== undefined) [from, to, least] = [i, k, Math.hypot(this.xs[k] - x, this.zs[k] - z)];
        yield;
      }
      if (to >= 0) this.join(from, to, this.ground.rough(this.xs[from], this.zs[from], this.xs[to], this.zs[to]));
    }
    this.settle();
  }
  connected = (a: number, b: number) => this.islands[a] === this.islands[b];
  /** Which connected part of the city a node is in, and how many nodes that has. */
  island = (node: number) => ({ id: this.islands[node], size: this.sizes.get(this.islands[node]) ?? 0 });

  /** Nodes on the way from a to b. No metre feels longer than 1.25, so the way is never longer than the shortest one by more than a quarter. */
  find(a: number, b: number): number[] | null {
    if (!this.connected(a, b)) return null;
    const { xs, zs, cost, came } = this;
    const ahead = (i: number) => Math.hypot(xs[i] - xs[b], zs[i] - zs[b]);
    const touched = [a];
    const queue = new Queue();
    cost[a] = 0;
    queue.push(ahead(a), a);
    while (queue.size) {
      const at = queue.pop(), estimate = queue.cost;
      if (at === b) break;
      if (estimate > cost[at] + ahead(at) + 1e-6) continue;
      const links = this.links[at];
      for (let i = 0; i < links.length; i += 2) {
        const next = links[i];
        const total = cost[at] + Math.hypot(xs[next] - xs[at], zs[next] - zs[at]) * links[i + 1];
        if (total >= cost[next]) continue;
        if (cost[next] === Infinity) touched.push(next);
        cost[next] = total;
        came[next] = at;
        queue.push(total + ahead(next), next);
      }
    }
    const nodes = [b];
    while (nodes.at(-1) !== a) nodes.push(came[nodes.at(-1)!]);
    for (const i of touched) cost[i] = Infinity;
    return nodes.reverse();
  }
  /** A line to walk along, x, z, y by turns, with what lies beside it. */
  way(points: number[]): Way {
    const { ground } = this;
    const n = points.length / 3;
    const [p, at, y] = [new Float64Array(n * 2), new Float64Array(n), new Array<number>(n)];
    for (let i = 0; i < n; i++) {
      [p[i * 2], p[i * 2 + 1], y[i]] = [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
      if (i) at[i] = at[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    }
    const path: Path = { p, at, length: at[n - 1], y, width: PAVEMENT, oneway: false, pavement: false };
    const free = new Uint16Array(Math.ceil(path.length) + 1);
    const crossings: Crossing[] = [];
    let open: Crossing | null = null;
    let near: number[][] = [];
    for (let s = 0, i = 1; s <= path.length; s += 0.5) {
      while (i < n - 1 && at[i] < s) i++;
      const span = at[i] - at[i - 1] || 1;
      const [ux, uz] = [(p[i * 2] - p[i * 2 - 2]) / span, (p[i * 2 + 1] - p[i * 2 - 1]) / span];
      const [x, z] = [p[i * 2 - 2] + ux * (s - at[i - 1]), p[i * 2 - 1] + uz * (s - at[i - 1])];
      const high = Math.abs(y[i - 1] + ((y[i] - y[i - 1]) * (s - at[i - 1])) / span) > 1;
      const here = high ? PATH : ground.at(x, z);
      const crosses = here === LANE || here === ROAD;
      if (crosses) {
        open ??= { from: s, to: s, main: false };
        open.to = s;
        open.main ||= here === ROAD;
      } else if (open && s - open.to > 1) {
        crossings.push(open);
        open = null;
      }
      // Bits as in Way.free: where a wall is, a road, a thing.
      let [walls, models, roads, things] = [0, 0, 0, 0];
      if (!high) {
        SIDES.forEach((side, k) => {
          const what = ground.at(x - uz * side, z + ux * side);
          if (what === MODEL) models |= 1 << k;
          else if (what === WALL || what === WATER) walls |= 1 << k;
          // A zebra is wide, a quiet street is crossed behind one another.
          else if ((what === ROAD && !crosses) || (what === LANE && !(crosses && Math.abs(side) < 0.5))) roads |= 1 << k;
        });
        if (s % 4 === 0) near = ground.about(x, z);
        for (const [tx, tz, angle, back, front, left, right] of near) {
          const [c, d] = [Math.cos(angle), Math.sin(angle)];
          SIDES.forEach((side, k) => {
            const [px, pz] = [x - uz * side - tx, z + ux * side - tz];
            const [u, v] = [px * c + pz * d, pz * c - px * d];
            if (u > back - 0.3 && u < front + 0.3 && v > left - SHOULDER && v < right + SHOULDER) things |= 1 << k;
          });
        }
      }
      // Of a model only points are known, so more room is kept from them than from a wall.
      walls |= models | (models << 1) | (models >> 1);
      const shut = walls | (walls << 1) | (walls >> 1) | things;
      // Between a car and the kerb the very edge of the street will do; where there is no room at all one keeps to the line.
      const bits = EVERY & ~(shut | roads) || EVERY & roads & ~shut & ~((roads << 1) & (roads >> 1)) || 1 << 5;
      free[Math.floor(s)] = s % 1 ? free[Math.floor(s)] & bits || bits : bits;
    }
    if (open) crossings.push(open);
    return { path, free, crossings };
  }
  /** Without the hooks a way gets where one line passes into another. */
  straighten(nodes: number[]) {
    const { xs, zs, ys } = this;
    const result = [nodes[0]];
    for (let i = 1; i < nodes.length; i++) {
      const [a, b, c] = [result.at(-1)!, nodes[i], nodes[i + 1]];
      if (c !== undefined) {
        const [ux, uz, vx, vz] = [xs[b] - xs[a], zs[b] - zs[a], xs[c] - xs[b], zs[c] - zs[b]];
        const [u, v] = [Math.hypot(ux, uz), Math.hypot(vx, vz)];
        if (ux * vx + uz * vz < 0.75 * u * v && u + v < 14 && ys[a] === ys[c] && this.ground.straight(xs[a], zs[a], xs[c], zs[c]) === 0) continue;
      }
      result.push(b);
    }
    return result;
  }
}

/** The line moved sideways, to the right when `by` is positive. */
function beside(p: number[], by: number) {
  const result: number[] = [];
  const side = (i: number) => {
    const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]];
    const length = Math.hypot(dx, dz) || 1;
    return [-dz / length, dx / length];
  };
  for (let i = 0; i < p.length; i += 2) {
    const [a, b] = [side(Math.max(0, i - 2)), side(Math.min(p.length - 4, i))];
    const k = by / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    result.push(p[i] + (a[0] + b[0]) * k, p[i + 1] + (a[1] + b[1]) * k);
  }
  return result;
}

/** Room to step aside, by fifths of a metre: from a metre to the left to a metre to the right. */
export const SIDES = Array.from({ length: 11 }, (_, i) => (i - 5) / 5);
const EVERY = 0x7ff;

export interface Crossing { from: number; to: number; /** Needs a zebra. */ main: boolean }
export interface Way {
  path: Path;
  /** For every metre: bit i is set when one may walk SIDES[i] beside the line. At least one always is. */
  free: Uint16Array;
  crossings: Crossing[];
}
