// How a car rides: no road is flat. Long waves rock it, and a wheel that drops into a hole or onto a sunken cover gives it a knock to that side.

/** Something in the road: how far from its middle it reaches, how far a wheel drops, and whether it rattles; metres. */
export interface Spot { x: number; z: number; reach: number; deep: number; loose: boolean }
const SQUARE = 4;
const square = (x: number, z: number) => Math.floor(x / SQUARE) * 100_003 + Math.floor(z / SQUARE);

/** The surface of the roads near the viewer. */
export class Surface {
  private squares = new Map<string, Spot[]>();
  private spots = new Map<number, Spot[]>();
  /** What lies in the roads of a square of the city; nothing when it is left behind. */
  set(key: string, spots?: Spot[]) {
    if (spots) this.squares.set(key, spots);
    else if (!this.squares.delete(key)) return;
    this.spots.clear();
    for (const spot of [...this.squares.values()].flat()) {
      const k = square(spot.x, spot.z), list = this.spots.get(k);
      if (list) list.push(spot);
      else this.spots.set(k, [spot]);
    }
  }
  /** What a wheel at this place stands on. */
  under(x: number, z: number): Spot | null {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const spot of this.spots.get(square(x + i * SQUARE, z + j * SQUARE)) ?? []) if ((spot.x - x) ** 2 + (spot.z - z) ** 2 < spot.reach ** 2) return spot;
    return null;
  }
}

const chance = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Smooth luck of about one metre, -1 to 1. */
function drift(x: number, z: number) {
  const [i, j] = [Math.floor(x), Math.floor(z)], [u, v] = [x - i, z - j].map(t => t * t * (3 - 2 * t));
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(mix(chance(i, j), chance(i + 1, j), u), mix(chance(i, j + 1), chance(i + 1, j + 1), u), v) * 2 - 1;
}
/** Height of the road at a place, metres: waves as long as a lorry, ripples as long as a step, and here and there a dip where a trench was filled. `rough`: 1 for a good avenue, 3 for a worn street. */
export const wave = (x: number, z: number, rough: number) => (drift(x / 7.3, z / 7.3) * 0.011 + drift(x / 2.1 + 40, z / 2.1) * 0.003 - Math.max(0, drift(x / 5.3 + 90, z / 5.3) - 0.5) * 0.05) * rough;

/** Springs of a common car: how stiff, and how fast they come to rest. */
const [STIFF, CALM] = [95, 5.8];
/** What one wheel does to the body for every metre it drops: how fast it sinks, and how fast it leans there, metres and radians a second. */
const [SINKS, NODS, ROLLS] = [1.8, 2.4, 3.6];

/** The body of a car on its springs. */
export class Ride {
  /** How much higher it stands than on a flat road, metres; its nose up and its right side down, radians. */
  up = 0;
  nod = 0;
  roll = 0;
  private speeds = [0, 0, 0];
  private on: (Spot | null)[] = [null, null, null, null];
  /** One step; says what a wheel has just dropped into. `half`: from the middle to the axles and to the wheels, metres. */
  step(dt: number, surface: Surface, x: number, z: number, heading: number, speed: number, rough: number, half: readonly [long: number, wide: number] = [1.3, 0.74]): Spot | null {
    const [fx, fz] = [Math.cos(heading), Math.sin(heading)], fast = Math.min(1.3, Math.abs(speed) / 9);
    let hit: Spot | null = null;
    const high = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const [ahead, right] = [i < 2 ? half[0] : -half[0], i % 2 ? half[1] : -half[1]], [wx, wz] = [x + fx * ahead - fz * right, z + fz * ahead + fx * right];
      high[i] = wave(wx, wz, rough);
      const spot = surface.under(wx, wz);
      if (spot && spot !== this.on[i] && fast > 0.08) {
        hit = !hit || spot.deep > hit.deep ? spot : hit;
        const knock = spot.deep * fast;
        this.speeds[0] -= knock * SINKS;
        this.speeds[1] -= knock * NODS * Math.sign(ahead);
        this.speeds[2] += knock * ROLLS * Math.sign(right);
      }
      this.on[i] = spot;
    }
    const wanted = [(high[0] + high[1] + high[2] + high[3]) / 4, (high[0] + high[1] - high[2] - high[3]) / (4 * half[0]), (high[0] + high[2] - high[1] - high[3]) / (4 * half[1])], now = [this.up, this.nod, this.roll];
    // In short steps, or the springs would throw the car up when a frame takes long.
    for (let left = Math.min(dt, 0.25); left > 0; left -= 0.02) for (let k = 0; k < 3; k++) {
      const t = Math.min(0.02, left);
      this.speeds[k] += ((wanted[k] - now[k]) * STIFF - this.speeds[k] * CALM) * t;
      now[k] += this.speeds[k] * t;
    }
    [this.up, this.nod, this.roll] = now;
    return hit;
  }
}
