// Which roads that come to a crossing have a light, and when each of them gets green. The map knows at which crossings there are lights, but not every
// road to them is marked: one that is missed would drive into the others. So all that lead to one crossing get theirs together.
import { CYCLE } from '../../engine/traffic/lights.ts';
import type { Pt } from './geo.ts';

/** A road that leads to a crossing: where one stops, which way one drives there, and the middle of the crossing. */
export interface Leg { p: Pt; dx: number; dz: number; middle: Pt; /** Metres above the ground. */ h: number; rank: number; half: number; oneway: boolean }

/** Crossings whose middles are no further apart than this are one, metres. */
const ONE = 30;
/** How far from where one stops, or beyond the last of these places, a light on the map still belongs to the crossing. */
const [NEAR, BEYOND] = [32, 12];
/** Two lines this close, for those who drive much the same way, are one: a slip road that begins right before the crossing has no light of its own. */
const SAME = 18;
/** Whoever drives this fast along the main road finds one light after another green, metres a second. */
const WAVE = 50 / 3.6;

/** The legs of each crossing. */
export function crossingsOf(legs: Leg[]): Leg[][] {
  const squares = new Map<string, number[]>(), head = legs.map((_, i) => i);
  const find = (i: number): number => (head[i] === i ? i : (head[i] = find(head[i])));
  const square = (v: number) => Math.floor(v / ONE);
  legs.forEach(({ middle: [x, z], h }, i) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of squares.get(`${square(x) + a}_${square(z) + b}`) ?? []) {
      const o = legs[j];
      if (Math.hypot(o.middle[0] - x, o.middle[1] - z) < ONE && Math.abs(o.h - h) < 2) head[find(j)] = find(i);
    }
    const key = `${square(x)}_${square(z)}`;
    squares.set(key, [...(squares.get(key) ?? []), i]);
  });
  const found = new Map<number, Leg[]>();
  legs.forEach((leg, i) => found.set(find(i), [...(found.get(find(i)) ?? []), leg]));
  return [...found.values()];
}

/** Crossings this close to each other switch together, metres: who gets over the one would stand at the other, and close it behind him. */
const TWINS = 75;
const weight = (l: Leg) => l.rank * 100 + l.half;

/** For the legs of crossings with lights, the second of the cycle at which they get green: the main road and those along it first, those across half a cycle later. `lights` as on the map. */
export function greens(crossings: Leg[][], lights: Pt[]): { green: Map<Leg, number>; /** Lights that stand at one of these crossings. */ used: Set<Pt> } {
  const green = new Map<Leg, number>(), used = new Set<Pt>();
  const lit = crossings.flatMap(legs => {
    const [x, z] = [0, 1].map(k => legs.reduce((sum, l) => sum + l.middle[k], 0) / legs.length), reach = Math.max(...legs.map(l => Math.hypot(l.p[0] - x, l.p[1] - z))) + BEYOND;
    const own = lights.filter(p => Math.hypot(p[0] - x, p[1] - z) < reach || legs.some(l => Math.hypot(p[0] - l.p[0], p[1] - l.p[1]) < NEAR));
    own.forEach(p => used.add(p));
    return own.length ? [{ legs, x, z }] : [];
  });
  const left = new Set(lit);
  for (const first of lit) {
    if (!left.delete(first)) continue;
    const together = [first];
    for (const c of together) for (const o of left) if (Math.hypot(o.x - c.x, o.z - c.z) < TWINS) {
      left.delete(o);
      together.push(o);
    }
    const all = together.flatMap(c => c.legs), main = all.reduce((best, l) => (weight(l) > weight(best) ? l : best)), way = main.dx + main.dz * 0.01 < 0 ? -1 : 1;
    const wave = ((first.x * main.dx + first.z * main.dz) * way) / WAVE;
    const slip = (l: Leg) => all.some(o => o !== l && weight(o) > weight(l) && Math.hypot(o.p[0] - l.p[0], o.p[1] - l.p[1]) < SAME && o.dx * l.dx + o.dz * l.dz > 0.5);
    for (const l of all) if (!slip(l)) green.set(l, Math.round((((wave + (Math.abs(l.dx * main.dx + l.dz * main.dz) > Math.SQRT1_2 ? 0 : CYCLE / 2)) % CYCLE) + CYCLE) % CYCLE) % CYCLE);
  }
  return { green, used };
}
