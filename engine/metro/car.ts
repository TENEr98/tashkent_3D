// A train as those know it who walk through it: where its cars are, where the doors, and where one can stand.

/** Metres from the middle of one car to the next, and how many make a train. */
export const PITCH = 19.6;
export const CARS = 4;
/** Middles of the doorways along a car in its own axes, and half the width of one. The cab is where x is least. Measured on carriage.glb. */
export const DOORS = [-6.576, -2.143, 2.297, 6.694];
export const DOORWAY = 0.694;
/** The floor over the rails. */
export const FLOOR = 1.166;
/** Ends of the salon, its walls, the edge of the sofas, and how far from the middle of a doorway they begin. As in tools/blender/metro/salon.py. */
const [FRONT, BACK, WALL, SOFAS, CLEAR] = [-7.578, 9.1, 1.29, 0.64, 0.81];
/** Half the width of somebody's shoulders. */
const SHOULDERS = 0.23;

/** The middle of car `i` of a train whose own middle is at `x` and which goes `way`, 1 or -1. `turn` is -1 when the car is turned round: cabs are at both ends of a train. */
export const carAt = (x: number, way: number, i: number) => ({ x: x + way * ((CARS - 1) / 2 - i) * PITCH, turn: i < CARS / 2 ? -way : way });

/** Is there floor for somebody at `u` along a car and `w` across it, in its own axes? `open`: how far the doors are open where w < 0 and where w > 0. */
export function standsIn(u: number, w: number, open: readonly [number, number]) {
  const across = Math.abs(w), from = Math.min(...DOORS.map(d => Math.abs(u - d)));
  if (across > WALL - SHOULDERS) return from < DOORWAY - SHOULDERS && across < WALL + 0.66 && open[w > 0 ? 1 : 0] > 0.8;
  if (u < FRONT + SHOULDERS || u > BACK - SHOULDERS) return false;
  return across < (from < CLEAR - SHOULDERS / 2 ? WALL : SOFAS) - SHOULDERS + 0.001;
}

/** Which car of a train somebody is in, and where in it; null beside the train. `x` along the track and `z` across it from its middle. */
export function inTrain(x: number, z: number, train: { x: number; way: number }, open: number, side: number) {
  for (let i = 0; i < CARS; i++) {
    const car = carAt(train.x, train.way, i), u = (x - car.x) * car.turn, w = z * car.turn;
    if (Math.abs(x - car.x) > PITCH / 2) continue;
    // `side` is where the platform is; turned round, a car has it on its other hand.
    return standsIn(u, w, side * car.turn > 0 ? [0, open] : [open, 0]) ? { car: i, u, w } : null;
  }
  return null;
}
