// What the foot network of the city does not say: which streets are avenues, where a road is one-way, where the lights are.
// The foot network has every junction (walk.json); the cells of the city have the road classes and the lights.
import { WALK, type WalkEdge } from '../types.ts';

/** Squares of this many metres hold the avenues and the one-way streets, so a lookup is one key. */
const SQUARE = 5;
/** Every two metres of a road is looked at. */
const STEP = 2;
/** A footpath that crosses an avenue without a light is not crossed by a child; with one, it costs this many metres more. */
export const CROSSING_METRES = 60;
/** A light this close to a crossing is the one for it. */
const LIGHT_NEAR = 25;

/** A road of a cell, in decimetres from the origin of the cell, with its class (1 is an avenue) and its one-way mark. */
export interface CellRoad { p: number[]; c: number; o?: 1 }

const key = (x: number, z: number) => `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`;

export class Streets {
  private avenue = new Set<string>();
  private oneway = new Map<string, [number, number]>();
  /** Traffic lights in metres: x and z of each. */
  private lights: [number, number][] = [];

  /** Roads of one cell, whose origin is in metres. Call it for every cell the way may take. */
  add(roads: CellRoad[], ox: number, oz: number) {
    for (const road of roads) {
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const [ax, az, bx, bz] = [ox + road.p[i] / 10, oz + road.p[i + 1] / 10, ox + road.p[i + 2] / 10, oz + road.p[i + 3] / 10];
        const long = Math.hypot(bx - ax, bz - az);
        const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
        for (let s = 0; s <= long; s += STEP) {
          const [x, z] = [ax + dx * s, az + dz * s];
          if (road.c === 1) this.avenue.add(key(x, z));
          if (road.o) this.oneway.set(key(x, z), [dx, dz]);
        }
      }
    }
  }

  /** Traffic lights from transport.json: five numbers each, the first two are x and z in metres. */
  signals(list: number[]) {
    this.lights = [];
    for (let i = 0; i + 4 < list.length; i += 5) this.lights.push([list[i], list[i + 1]]);
  }

  onAvenue(x: number, z: number) {
    return this.avenue.has(key(x, z));
  }
  /** The way a one-way street goes at this point, or null. */
  direction(x: number, z: number): [number, number] | null {
    return this.oneway.get(key(x, z)) ?? null;
  }
  lightNear(x: number, z: number) {
    return this.lights.some(([lx, lz]) => Math.hypot(lx - x, lz - z) <= LIGHT_NEAR);
  }
}

/** What one piece of the foot network is, for those who walk or ride along the city. */
export interface Meeting {
  /** What one metre of the piece costs: 1 for a quiet street, Infinity for a crossing that may not be made. */
  factor: number;
  /** Runs along an avenue. */
  main: boolean;
  /** Where a main road is crossed on foot, and whether a light is there. */
  crossing?: { x: number; z: number; light: boolean };
}

/** Looks at one piece of the foot network: what it runs along and what it crosses. */
function meetingOf(streets: Streets, { p, f }: WalkEdge): Meeting {
  const points: [number, number][] = [];
  let length = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i] / 10, p[i + 1] / 10, p[i + 2] / 10, p[i + 3] / 10];
    const long = Math.hypot(bx - ax, bz - az);
    length += long;
    for (let s = 0; s <= long; s += STEP) points.push([ax + ((bx - ax) * s) / (long || 1), az + ((bz - az) * s) / (long || 1)]);
  }
  const on = points.map(([x, z]) => streets.onAvenue(x, z));
  const inside = on.filter(Boolean).length;
  const share = points.length ? inside / points.length : 0;
  // Where the footpath stands on an avenue away from its ends: a footpath that only reaches an avenue is a junction, not a crossing.
  const at = on.findIndex((v, i) => v && i >= 3 && i < on.length - 3);
  const first = at >= 0 ? points[at] : null;
  // A road of the map meets an avenue at a junction, so it runs along one when most of it lies on one.
  if (f & WALK.road) return { factor: share > 0.5 ? 3 : 1, main: share > 0.5 };
  if (share > 0.5) return { factor: 2, main: true };
  if (!first) return { factor: 1, main: false };
  // A footpath that crosses an avenue: with a light, the crossing costs CROSSING_METRES more; without one, it is not made.
  const crossing = { x: first[0], z: first[1], light: streets.lightNear(first[0], first[1]) };
  const factor = crossing.light ? (length + CROSSING_METRES) / (length || 1) : Infinity;
  return { factor, main: false, crossing };
}

/** The pieces priced once each: an avenue costs more, a crossing without a light is not made. */
export function meeting(streets: Streets, walk: WalkEdge[]) {
  const cache = new Map<number, Meeting>();
  return (edge: number) => {
    let found = cache.get(edge);
    if (!found) cache.set(edge, (found = meetingOf(streets, walk[edge])));
    return found;
  };
}

/** Length of a piece in metres, from its points in decimetres. */
export function lengthOf(p: number[]) {
  let total = 0;
  for (let i = 2; i + 1 < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 10;
  return total;
}
