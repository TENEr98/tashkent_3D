import type { Helm } from './cabin.ts';

// A city bus of twelve metres with a low floor: x ahead, z to the right, the middle of it on the ground. What is here is known to its model, to those who
// ride in it and to those who get on. Metres.

export const COACH = { long: 12.17, wide: 2.55, high: 3.1, floor: 0.33, /** Seats behind the middle stand on a step. */ step: 0.6, /** Axles and the radius of the wheels. */ front: 3.345, rear: -2.655, wheel: 0.49 };
/** Middles of the doors, all on the right, each of two leaves. */
export const DOORS = [5.115, -0.055, -4.33] as const;
export const DOORWAY = 1.38;
/** For so many seconds of a stop a door is on its way. */
const MOVES = 1.3;
/** How far the doors are open, 0 to 1, so many seconds after the bus has come to a stop and before it leaves. */
export function opened(since: number, left: number) {
  const part = (t: number) => Math.min(1, Math.max(0, t / MOVES)), share = Math.min(part(since - 0.5), part(left - 1));
  return share * share * (3 - 2 * share);
}
/** The door nearest to somebody who stands so far ahead of the middle. */
export const doorFor = (ahead: number) => DOORS.reduce((best: number, d) => (Math.abs(d - ahead) < Math.abs(best - ahead) ? d : best), DOORS[0]);

/** The steering wheel, and the hips of whoever sits in a seat, facing ahead. */
export const WHEEL: Helm = [5.2, 1.45, 0.62];
type Seat = [x: number, y: number, z: number];
const pairs = (y: number, side: 1 | -1, ...xs: number[]) => xs.flatMap(x => [0.97, 0.53].map((z): Seat => [x, y + 0.47, side * z]));
export const SEATS: Seat[] = [
  // Over the front wheels one sits high and alone.
  [3.3, 1.38, 0.93], [3.3, 1.38, -0.93],
  ...pairs(COACH.floor, -1, 2.35, 1.5), ...pairs(COACH.floor, 1, 2.35, 1.5),
  ...pairs(COACH.step, -1, -1.45, -2.25, -3.05, -3.85), ...pairs(COACH.step, 1, -1.45, -2.25, -3.05),
  ...[-0.98, -0.49, 0, 0.49, 0.98].map((z): Seat => [-5.3, COACH.step + 0.6, z]),
];
/** Where one stands and holds on: ahead, to the right, and which way one looks, radians to the right of ahead. */
export const STANDS: [x: number, z: number, turn: number][] = [[0.3, -0.6, 1.4], [-0.35, -0.55, 1.7], [0.05, 0.1, -1.5], [0.75, -0.1, 1.3], [1.9, 0, -1.6], [-0.9, 0.05, 1.6], [2.9, 0.1, 0.3], [-1.9, 0, 2.6]];
