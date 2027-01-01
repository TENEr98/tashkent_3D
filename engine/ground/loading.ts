// Which squares of the city are asked for first: what is looked at, then outwards, and what is behind the viewer last.
import { CELL, cellOrigin } from '../types.ts';

type Place = { x: number; z: number };
/** Without the squares within this the view is not called ready (see stream in scene.ts): all of them come before any further one. */
const ROUND = 1100;
/** Of squares alike in that, one wholly behind the viewer waits as one this many metres further off. */
const BEHIND = 900;

/** Smaller is sooner: metres from what is in the middle of the picture to the square, and more for one off to the side of the look. */
export function urgency(key: string, eye: Place, target: Place) {
  const [x, z] = cellOrigin(key);
  const gap = Math.hypot(Math.max(x - target.x, 0, target.x - x - CELL), Math.max(z - target.z, 0, target.z - z - CELL));
  const [lx, lz] = [target.x - eye.x, target.z - eye.z];
  const [dx, dz] = [x + CELL / 2 - eye.x, z + CELL / 2 - eye.z];
  const long = Math.hypot(lx, lz) * Math.hypot(dx, dz);
  // Straight down one looks all ways alike.
  const ahead = Math.hypot(lx, lz) < 20 || !long ? 1 : (lx * dx + lz * dz) / long;
  // Of squares alike in this the one whose middle is nearer.
  // By the middle, as the scene counts "ready".
  const round = Math.hypot(x + CELL / 2 - target.x, z + CELL / 2 - target.z) < ROUND;
  return (round ? 0 : 10_000) + gap + (gap ? (1 - ahead) * BEHIND : 0) + Math.hypot(x + CELL / 2 - target.x, z + CELL / 2 - target.z) / 100;
}

export const byUrgency = (eye: Place, target: Place) => (a: string, b: string) => urgency(a, eye, target) - urgency(b, eye, target);

/** So many squares are on their way at a time, and one that is no longer among so many of the most urgent is let go. */
export const AT_ONCE = 12;
export const KEPT = 24;

/** What to ask for now and what to stop asking for, of the squares that are wanted and not yet here. */
export function plan(wanted: string[], coming: Iterable<string>, eye: Place, target: Place) {
  const sorted = [...wanted].sort(byUrgency(eye, target));
  const kept = new Set(sorted.slice(0, KEPT));
  const on = [...coming];
  const drop = on.filter(key => !kept.has(key));
  const stay = new Set(on.filter(key => kept.has(key)));
  return { drop, ask: sorted.filter(key => !stay.has(key)).slice(0, Math.max(0, AT_ONCE - stay.size)) };
}
