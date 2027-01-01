// The way of a child to school: a crossing of an avenue is made only at a light. Where the foot network offers no such way,
// the pieces that meet the avenue at that crossing are closed and the way is looked for again.
import type { WalkEdge } from '../types.ts';
import { type Route, Walkways } from './route.ts';
import { type Crossing, type Streets } from './streets.ts';

/** A child walks slower than a grown-up: kilometres in an hour. */
export const CHILD_PACE = 4;
/** Searches for a way without the crossings that have no light. */
const PASSES = 25;
/** A piece within this many metres of an unlit crossing is closed for a child, unless it runs along the avenue. */
const AT_CROSSING = 3;
const PARALLEL = Math.cos((20 * Math.PI) / 180);
const SQUARE = 50;

export interface ChildWay {
  route: Route;
  /** Every crossing of an avenue on the way, and whether it has a light. */
  crossings: Crossing[];
  /** Crossings without a light left on the way. Zero when a safe way exists. */
  unlit: number;
  /** Metres of the way that run beside an avenue. */
  along: number;
}

/** The pieces of the foot network by the squares they pass through. Made once for one network. */
export class PieceIndex {
  private cells = new Map<string, number[]>();
  constructor(walk: WalkEdge[]) {
    walk.forEach(({ p }, edge) => {
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [x0, x1] = [Math.floor(Math.min(p[i], p[i + 2]) / 10 / SQUARE), Math.floor(Math.max(p[i], p[i + 2]) / 10 / SQUARE)];
        const [z0, z1] = [Math.floor(Math.min(p[i + 1], p[i + 3]) / 10 / SQUARE), Math.floor(Math.max(p[i + 1], p[i + 3]) / 10 / SQUARE)];
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const k = `${x}_${z}`;
          const list = this.cells.get(k);
          if (!list) this.cells.set(k, [edge]);
          else if (list.at(-1) !== edge) list.push(edge);
        }
      }
    });
  }
  /** Pieces that pass within `reach` metres of a point. */
  near(x: number, z: number, reach: number): number[] {
    const out = new Set<number>();
    for (let i = Math.floor((x - reach) / SQUARE); i <= Math.floor((x + reach) / SQUARE); i++) for (let j = Math.floor((z - reach) / SQUARE); j <= Math.floor((z + reach) / SQUARE); j++) {
      for (const edge of this.cells.get(`${i}_${j}`) ?? []) out.add(edge);
    }
    return [...out];
  }
}
const indexes = new WeakMap<WalkEdge[], PieceIndex>();
const indexOf = (walk: WalkEdge[]) => indexes.get(walk) ?? (indexes.set(walk, new PieceIndex(walk)), indexes.get(walk)!);

/** The points of a route in metres, as pairs. */
export const pairsOf = (route: Route): [number, number][] => Array.from({ length: route.points.length / 2 }, (_, i) => [route.points[i * 2], route.points[i * 2 + 1]] as [number, number]);

/** Does a piece of the foot network touch the avenue at this crossing without running along it? Those pieces are closed. */
function meetsAcross(walk: WalkEdge[], edge: number, c: Crossing, streets: Streets) {
  const axis = streets.axisAt(c.x, c.z, AT_CROSSING + 20);
  if (!axis) return false;
  const p = walk[edge].p;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i] / 10, p[i + 1] / 10, p[i + 2] / 10, p[i + 3] / 10];
    const [dx, dz] = [bx - ax, bz - az];
    const long = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (long * long)));
    if (Math.hypot(ax + dx * t - c.x, az + dz * t - c.z) > AT_CROSSING) continue;
    if (Math.abs((dx / long) * axis[0] + (dz / long) * axis[1]) < PARALLEL) return true;
  }
  return false;
}

/** The way from one place to another for a child on foot. Null when no way at all. */
export function childWay(ways: Walkways, walk: WalkEdge[], streets: Streets, from: { x: number; z: number }, to: { x: number; z: number }): ChildWay | null {
  const index = indexOf(walk);
  const closed = new Set<number>();
  let best: { route: Route; crossings: Crossing[]; unlit: number } | null = null;
  for (let pass = 0; pass < PASSES; pass++) {
    const route = ways.find(from, to, 'feet', (_, edge) => (closed.has(edge) ? Infinity : 1));
    if (!route) break;
    const crossings = streets.crossings(pairsOf(route));
    const unlit = crossings.filter(c => !c.light).length;
    if (!best || unlit < best.unlit) best = { route, crossings, unlit };
    if (!unlit) break;
    let added = 0;
    for (const c of crossings) {
      if (c.light) continue;
      for (const edge of index.near(c.x, c.z, AT_CROSSING)) {
        if (!closed.has(edge) && meetsAcross(walk, edge, c, streets)) {
          closed.add(edge);
          added++;
        }
      }
    }
    if (!added) break;
  }
  if (!best) return null;
  return { route: best.route, crossings: best.crossings, unlit: best.unlit, along: streets.along(pairsOf(best.route)) };
}
