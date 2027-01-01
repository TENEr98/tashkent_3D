// A bicycle route: along the quiet streets, away from avenues where the map allows, and one-way streets followed.
// The map has no tags for bicycles (no cycle lanes, no bans, no cycling on pavements): what is not in the data is not guessed.
import type { WalkEdge } from '../types.ts';
import { WALK } from '../types.ts';
import { type Route, Walkways } from './route.ts';
import { lengthOf, meeting, type Streets } from './streets.ts';

/** Kilometres in an hour for a bicycle in the city. */
export const BIKE_KMH = 15;
/** An avenue costs this many times its length: it is not banned, the data does not say it is, but it is not preferred. */
const AVENUE = 4;
/** A footpath may be a cycle lane or a footway: the data cannot tell, so it costs a bit more. */
const FOOTPATH = 1.5;
/** A crossing without a light is allowed for a bicycle, but dear. */
const CROSSING = 3;

export interface BikeWay {
  route: Route;
  minutes: number;
  /** Share of the way along an avenue, by length. */
  avenue: number;
}

/** Share of the way along avenues, by length, for any route on the walk network. */
export function avenueShare(route: Route, walk: WalkEdge[], streets: Streets) {
  const meet = meeting(streets, walk);
  let main = 0;
  for (const edge of route.edges) if (meet(edge).main) main += lengthOf(walk[edge].p);
  return route.length ? main / route.length : 0;
}

/** The way on a bicycle between two places; null when the streets give none. */
export function bikeWay(ways: Walkways, walk: WalkEdge[], streets: Streets, from: { x: number; z: number }, to: { x: number; z: number }): BikeWay | null {
  const meet = meeting(streets, walk);
  const route = ways.find(from, to, 'feet', (p, edge, forward) => {
    const { f } = walk[edge];
    // Stairs are not ridden; a ramp beside them is, at a price.
    if (f & WALK.closed || (f & WALK.steps && !(f & WALK.ramp))) return Infinity;
    if (f & WALK.ramp) return 2;
    const m = meet(edge);
    if (!(f & WALK.road)) return m.crossing ? CROSSING : FOOTPATH;
    // A one-way street is ridden only the way it goes.
    const mid = p.length >= 4 ? [(p[0] + p.at(-2)!) / 20, (p[1] + p.at(-1)!) / 20] : [0, 0];
    const way = streets.direction(mid[0], mid[1]);
    if (way) {
      const [dx, dz] = [p.at(-2)! - p[0], p.at(-1)! - p[1]];
      const sign = forward ? 1 : -1;
      if (sign * (dx * way[0] + dz * way[1]) < 0) return Infinity;
    }
    return m.main ? AVENUE : 1;
  });
  if (!route) return null;
  return { route, minutes: route.length / (BIKE_KMH * 1000 / 60), avenue: avenueShare(route, walk, streets) };
}
