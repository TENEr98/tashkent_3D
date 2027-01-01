// A bicycle route: avenues cost more, one-way streets are ridden only the way they go, and stairs are not ridden.
// The map has no tags for bicycles (no cycle lanes, no bans): what is not in the data is not guessed, and the screen says so.
import type { WalkEdge } from '../types.ts';
import { WALK } from '../types.ts';
import { type Route, Walkways } from './route.ts';
import type { Streets } from './streets.ts';

/** Kilometres in an hour for a bicycle in the city. */
export const BIKE_KMH = 15;
/** A piece that runs mostly along an avenue costs this many times its length. Not banned: the map does not say it is. */
const AVENUE = 4;
/** A footpath may be a cycle lane or a footway: the map cannot tell, so it costs a bit more. */
const FOOTPATH = 1.5;
/** A ramp beside stairs is ridden, a little dearer. */
const RAMP = 2;

export interface BikeWay {
  route: Route;
  minutes: number;
  /** Share of the way along avenues, by length. */
  avenue: number;
}

/** Metres of a route beside avenues, as a share of its length. */
export function avenueShare(route: Route, streets: Streets): number {
  if (!route.length) return 0;
  return streets.along(pairs(route)) / route.length;
}

/** Route points as pairs of metres. */
export const pairs = (route: Route): [number, number][] => Array.from({ length: route.points.length / 2 }, (_, i) => [route.points[i * 2], route.points[i * 2 + 1]] as [number, number]);

/**
 * The way on a bicycle between two places; null when the streets give none. `shortest` keeps the same rules (one-way streets,
 * stairs) but does not make avenues dearer: the fairest reference for the share of avenues on the bicycle way.
 */
export function bikeWay(ways: Walkways, walk: WalkEdge[], streets: Streets, from: { x: number; z: number }, to: { x: number; z: number }, shortest = false): BikeWay | null {
  const share = new Map<number, number>();
  const avenueOf = (edge: number) => {
    let found = share.get(edge);
    if (found === undefined) {
      const p = walk[edge].p;
      const pts: [number, number][] = [];
      for (let i = 0; i + 1 < p.length; i += 2) pts.push([p[i] / 10, p[i + 1] / 10]);
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      found = length ? streets.along(pts) / length : 0;
      share.set(edge, found);
    }
    return found;
  };
  // A piece that lies along a one-way street is ridden only the way it goes, footpaths included: the map does not say which it is.
  // Each piece is checked part by part in the order it is walked, since a curved piece can run with a street at one end only.
  const wrong = new Map<number, boolean>();
  const against = (edge: number, p: number[], forward: boolean) => {
    const key = edge * 2 + (forward ? 1 : 0);
    let found = wrong.get(key);
    if (found === undefined) {
      const pts: [number, number][] = [];
      for (let i = 0; i + 1 < p.length; i += 2) pts.push([p[i] / 10, p[i + 1] / 10]);
      if (!forward) pts.reverse();
      found = false;
      for (let i = 1; i < pts.length && !found; i++) {
        const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]];
        const way = streets.direction((ax + bx) / 2, (az + bz) / 2, bx - ax, bz - az);
        if (way && (bx - ax) * way[0] + (bz - az) * way[1] < 0) found = true;
      }
      wrong.set(key, found);
    }
    return found;
  };
  const route = ways.find(from, to, 'feet', (p, edge, forward) => {
    const { f } = walk[edge];
    if (f & WALK.closed || (f & WALK.steps && !(f & WALK.ramp))) return Infinity;
    if (against(edge, p, forward)) return Infinity;
    if (f & WALK.ramp) return RAMP;
    if (avenueOf(edge) > 0.5) return shortest ? 1 : AVENUE;
    return f & WALK.road ? 1 : FOOTPATH;
  });
  if (!route) return null;
  return { route, minutes: route.length / (BIKE_KMH * 1000 / 60), avenue: avenueShare(route, streets) };
}
