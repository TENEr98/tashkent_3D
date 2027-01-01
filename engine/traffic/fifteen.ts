// The city of fifteen minutes: how many kinds of places lie within a quarter of an hour's walk of each path.
import type { Points } from '../types.ts';
import type { Walkways } from './route.ts';

/** Fifteen minutes at 4.5 km an hour, metres. */
export const FIFTEEN = 1125;

/**
 * One pass per kind of place, from all places of that kind at once. A junction counts for a kind when the walk from its
 * nearest place of the kind is within `metres`; a piece of path counts for a kind when either of its ends does.
 */
export function fifteen<K extends string>(ways: Walkways, places: Record<K, { x: number; z: number }[]>, around: { x: number; z: number }, radius: number, metres = FIFTEEN) {
  const kinds = Object.keys(places) as K[];
  const reach = Object.fromEntries(kinds.map(kind => [kind, ways.spread(places[kind], metres)])) as Record<K, Float64Array>;
  const near = (node: number) => kinds.filter(kind => reach[kind][node] <= metres);
  const pieces = ways.pieces(around, radius).map(({ line, a, b }) => {
    const seen = new Set([...near(a), ...near(b)]);
    return { line, kinds: kinds.filter(kind => seen.has(kind)) };
  });
  return { kinds, pieces, near };
}
