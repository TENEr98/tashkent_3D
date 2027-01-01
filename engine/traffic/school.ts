// The way of a child to school: quiet streets first, an avenue only with a light at the crossing.
import type { WalkEdge } from '../types.ts';
import { type Route, Walkways } from './route.ts';
import { lengthOf, type Meeting, meeting, type Streets } from './streets.ts';

/** A child walks slower than a grown-up: kilometres in an hour. */
export const CHILD_PACE = 4;

export interface ChildWay {
  route: Route;
  /** Every crossing of an avenue on the way: where, and whether a light is there. All of them have one. */
  crossings: NonNullable<Meeting['crossing']>[];
  /** Metres the way runs along an avenue, without crossing it. */
  along: number;
}

/** The way from one place to another for a child on foot. Null when the streets give none that a child may take. */
export function childWay(ways: Walkways, walk: WalkEdge[], streets: Streets, from: { x: number; z: number }, to: { x: number; z: number }): ChildWay | null {
  const meet = meeting(streets, walk);
  const route = ways.find(from, to, 'feet', (_, edge) => meet(edge).factor);
  if (!route) return null;
  let along = 0;
  for (const edge of route.edges) if (meet(edge).main) along += lengthOf(walk[edge].p);
  return { route, crossings: route.edges.flatMap(edge => meet(edge).crossing ?? []), along };
}
