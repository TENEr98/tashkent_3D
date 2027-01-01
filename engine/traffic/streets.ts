// The streets of the city as lines, for what the foot network does not say: where an avenue is crossed and whether it has a light,
// how far a way runs along an avenue, and which streets are one-way. Roads on bridges and in tunnels (`y`) are left out of crossings.

/** A road of a cell: flat x, z pairs in decimetres from the corner of the cell; the class (0 street, 1 avenue, 2 railway, 4 runway); one-way when `o`; raised or sunk when `y`. */
export interface CellRoad { p: number[]; c: number; o?: 1; y?: number[] }
export interface Crossing { x: number; z: number; light: boolean }

/** Squares of this many metres index the segments, so a query reads a few squares. */
const SQUARE = 50;
/** A path is moved this much so that a point that lies on a road line is not counted twice. */
const NUDGE: [number, number] = [0.31, 0.17];
/** Crossings of one avenue closer than this along the way are one crossing: its carriageways. */
const SAME_CROSSING = 40;
/** A light this close to any point of a crossing is the light of that crossing. */
const LIGHT_NEAR = 40;
/** A way beside an avenue closer than this, and at most this far off parallel, runs along it. */
const BESIDE = 3;
const PARALLEL = Math.cos((20 * Math.PI) / 180);

interface Segment { ax: number; az: number; bx: number; bz: number; c: number; oneway: [number, number] | null; y: boolean }

const square = (v: number) => Math.floor(v / SQUARE);
const key = (x: number, z: number) => `${square(x)}_${square(z)}`;

/** Distance from a point to a segment, and the unit direction of the segment. */
function aside(s: Segment, x: number, z: number): [number, number, number] {
  const [dx, dz] = [s.bx - s.ax, s.bz - s.az];
  const long = Math.hypot(dx, dz) || 1;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (long * long)));
  return [Math.hypot(s.ax + dx * t - x, s.az + dz * t - z), dx / long, dz / long];
}

export class Streets {
  private cells = new Map<string, Segment[]>();
  /** Traffic lights in metres: x and z of each. */
  private lights: [number, number][] = [];

  /** Adds the roads of one cell, whose corner is at (ox, oz) metres. */
  add(roads: CellRoad[], ox: number, oz: number) {
    for (const road of roads) {
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const [ax, az, bx, bz] = [ox + road.p[i] / 10, oz + road.p[i + 1] / 10, ox + road.p[i + 2] / 10, oz + road.p[i + 3] / 10];
        const s: Segment = { ax, az, bx, bz, c: road.c, oneway: null, y: !!road.y };
        if (road.o) {
          const [dx, dz] = [s.bx - s.ax, s.bz - s.az];
          const long = Math.hypot(dx, dz) || 1;
          s.oneway = [dx / long, dz / long];
        }
        const [x0, x1] = [square(Math.min(s.ax, s.bx)), square(Math.max(s.ax, s.bx))];
        const [z0, z1] = [square(Math.min(s.az, s.bz)), square(Math.max(s.az, s.bz))];
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const k = `${x}_${z}`;
          const list = this.cells.get(k);
          if (list) list.push(s);
          else this.cells.set(k, [s]);
        }
      }
    }
  }

  /** Traffic lights from transport.json: five numbers each, the first two are x and z in metres. */
  signals(list: number[]) {
    this.lights = [];
    for (let i = 0; i + 4 < list.length; i += 5) this.lights.push([list[i], list[i + 1]]);
  }

  /** Segments of the squares round a point, within `reach` metres of it. */
  private near(x: number, z: number, reach: number): Segment[] {
    const out = new Set<Segment>();
    for (let i = square(x - reach); i <= square(x + reach); i++) for (let j = square(z - reach); j <= square(z + reach); j++) {
      for (const s of this.cells.get(`${i}_${j}`) ?? []) out.add(s);
    }
    return [...out];
  }

  private avenues(x: number, z: number, reach: number) {
    return this.near(x, z, reach).filter(s => s.c === 1 && !s.y);
  }

  /** The crossings of avenues along a way: where, and whether a light is at it. Avenues on bridges and in tunnels are not crossed. */
  crossings(points: [number, number][]): Crossing[] {
    const hits: { run: number; x: number; z: number }[] = [];
    let run = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = [points[i - 1][0] + NUDGE[0], points[i - 1][1] + NUDGE[1]];
      const [bx, bz] = [points[i][0] + NUDGE[0], points[i][1] + NUDGE[1]];
      const len = Math.hypot(bx - ax, bz - az);
      for (const s of this.avenues((ax + bx) / 2, (az + bz) / 2, len / 2 + 1)) {
        const [cx, cz, dx, dz] = [s.ax, s.az, s.bx, s.bz];
        const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
        if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
        const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
        if (t >= 0 && t < 1 && u >= 0 && u < 1) hits.push({ run: run + t * len, x: ax + (bx - ax) * t, z: az + (bz - az) * t });
      }
      run += len;
    }
    hits.sort((p, q) => p.run - q.run);
    const groups: { run: number; x: number; z: number }[][] = [];
    for (const h of hits) {
      const g = groups.at(-1);
      if (g && h.run - g.at(-1)!.run < SAME_CROSSING) g.push(h);
      else groups.push([h]);
    }
    return groups.map(g => ({
      x: g[0].x,
      z: g[0].z,
      light: g.some(h => this.lights.some(([lx, lz]) => Math.hypot(lx - h.x, lz - h.z) < LIGHT_NEAR)),
    }));
  }

  /** Metres of the way that run beside an avenue, nearly parallel to it. */
  along(points: [number, number][]): number {
    let metres = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az, bx, bz] = [points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]];
      const len = Math.hypot(bx - ax, bz - az);
      const [ux, uz] = [(bx - ax) / (len || 1), (bz - az) / (len || 1)];
      for (let s = 0; s <= len; s += 2) {
        const [x, z] = [ax + ux * s, az + uz * s];
        if (this.avenues(x, z, BESIDE).some(seg => {
          const [dist, sx, sz] = aside(seg, x, z);
          return dist <= BESIDE && Math.abs(sx * ux + sz * uz) >= PARALLEL;
        })) metres += Math.min(2, len - s);
      }
    }
    return metres;
  }

  /** The unit direction of the nearest one-way street within BESIDE metres that runs the same way as (dx, dz), or null. */
  direction(x: number, z: number, dx: number, dz: number): [number, number] | null {
    const long = Math.hypot(dx, dz) || 1;
    let best: [number, number] | null = null;
    let near = BESIDE;
    for (const seg of this.near(x, z, BESIDE)) {
      if (!seg.oneway) continue;
      const [dist, sx, sz] = aside(seg, x, z);
      if (dist > near || Math.abs(sx * dx + sz * dz) / long < PARALLEL) continue;
      near = dist;
      best = seg.oneway;
    }
    return best;
  }

  /** The unit direction of the avenue nearest to a point within `reach` metres, or null. Used to tell a way along it from one that crosses it. */
  axisAt(x: number, z: number, reach: number): [number, number] | null {
    let best: [number, number] | null = null;
    let near = reach;
    for (const seg of this.avenues(x, z, reach)) {
      const [dist, sx, sz] = aside(seg, x, z);
      if (dist <= near) {
        near = dist;
        best = [sx, sz];
      }
    }
    return best;
  }
}
