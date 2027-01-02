import type { Body } from './traffic.ts';

// When traffic lights show what, and who has to stop where. Every crossing has its own moment at which one road gets green, and the other one half a cycle later.

/** Seconds from green to green. With 48 the queues of cars were shorter, but twice as many people were left standing at the widest avenues. */
export const CYCLE = 56;
/** Of these, green and yellow for one of the two roads. */
export const [GREEN, YELLOW] = [CYCLE / 2 - 4, 3];
/** Seconds cars stand at red. */
export const RED = CYCLE - GREEN - YELLOW;
/** What a light shows whose green begins at second `green` of the cycle: 0 red, 1 yellow, 2 green, and for how many seconds yet. */
export function lightAt(clock: number, green: number): { shows: 0 | 1 | 2; left: number } {
  const t = (((clock - green) % CYCLE) + CYCLE) % CYCLE;
  return t < GREEN ? { shows: 2, left: GREEN - t } : t < GREEN + YELLOW ? { shows: 1, left: GREEN + YELLOW - t } : { shows: 0, left: CYCLE - t };
}
/** People may walk over a road from a little after its cars have red until a little before they get green again: seconds at each end. */
export const [WALK_AFTER, WALK_BEFORE] = [1, 5];

/** Somebody standing somewhere and looking somewhere. */
type Look = Pick<Body, 'x' | 'z' | 'heading' | 'y'>;
interface Line { x: number; z: number; /** Which way those drive who stop here. */ dx: number; dz: number; half: number; green: number }
/** How far from a zebra, along the road, people still cross by its lights: their paths are drawn a little beside it, metres. */
const WIDE = 14;
/** The kerb one waits at may lie a step into the road as it is painted. */
const STEP = 1.5;
/** How far beside the road a line belongs to one may be, metres. */
const BESIDE = 1.5;

/** The lights of the city: where cars stop, and the zebras that belong to them. Lists as in Transport. */
export class Signals {
  private stops: Map<number, Line[]>;
  private walks: Map<number, Line[]>;
  constructor(stops: number[], walks: number[] = []) {
    [this.stops, this.walks] = [stops, walks].map(list => {
      const grid = new Map<number, Line[]>();
      for (let i = 0; i < list.length; i += 5) {
        const [x, z, degrees, width, green] = list.slice(i, i + 5), angle = (degrees * Math.PI) / 180, k = square(x, z);
        grid.set(k, [...(grid.get(k) ?? []), { x, z, dx: Math.cos(angle), dz: Math.sin(angle), half: width / 20, green }]);
      }
      return grid;
    });
  }
  /** Metres to the line where one has to stop now; Infinity when there is none or its light is green. */
  ahead(a: Look, clock: number) {
    if (Math.abs(a.y ?? 0) > 2) return Infinity;
    const [fx, fz] = [Math.cos(a.heading), Math.sin(a.heading)];
    let first = Infinity, green = 0;
    for (const { x, z, dx, dz, half, green: from } of around(this.stops, a)) {
      const ahead = (x - a.x) * dx + (z - a.z) * dz;
      if (ahead < -0.5 || ahead >= first || dx * fx + dz * fz < 0.7 || Math.abs((z - a.z) * dx - (x - a.x) * dz) > half + BESIDE) continue;
      [first, green] = [ahead, from];
    }
    return first === Infinity || lightAt(clock, green).shows === 2 ? Infinity : first;
  }
  /** The zebras with lights before somebody on foot: metres to the kerb, and when the cars there get green. */
  private *before(a: Look): Generator<[ahead: number, green: number]> {
    if (Math.abs(a.y ?? 0) > 2) return;
    const [fx, fz] = [Math.cos(a.heading), Math.sin(a.heading)];
    for (const { x, z, dx, dz, half, green } of around(this.walks, a)) {
      const into = fz * dx - fx * dz;
      if (Math.abs(into) < 0.7) continue;
      const ahead = ((z - a.z) * dx - (x - a.x) * dz) * Math.sign(into) - half;
      if (ahead > -STEP && Math.abs((x - a.x) * dx + (z - a.z) * dz) < WIDE) yield [ahead, green];
    }
  }
  /** Metres to the kerb for somebody on foot about to cross a road by these lights whose cars do not stand at red. */
  kerb(a: Look, clock: number) {
    let best = Infinity;
    for (const [ahead, green] of this.before(a)) if (ahead > 0 && ahead < best && lightAt(clock, green).shows !== 0) best = ahead;
    return best;
  }
  /** May one who stands at the kerb and needs so many seconds to the other side go now? Null where there are no lights. */
  walk(a: Look, clock: number, need: number): boolean | null {
    let may: boolean | null = null;
    for (const [ahead, green] of this.before(a)) if (ahead < 4) may = (may ?? true) && lightAt(clock, green).shows === 0 && lightAt(clock + need, green).shows === 0;
    return may;
  }
}
const SQUARE = 30;
const square = (x: number, z: number, i = 0, j = 0) => (Math.floor(x / SQUARE) + i) * 100_003 + Math.floor(z / SQUARE) + j;
const around = (grid: Map<number, Line[]>, { x, z }: Look) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => grid.get(square(x, z, i, j)) ?? []));
