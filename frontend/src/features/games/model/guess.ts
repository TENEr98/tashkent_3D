// The game «Угадай место»: five spots on the paths of the city, the same for the same number, and the score of a guess.
import { blocked, obstacles, type Obstacles } from '../../../../../engine/ground/walk.ts';
import type { Walkways } from '../../../../../engine/traffic/route.ts';
import { type Building, CELL, cellKey, cellOrigin } from '../../../../../engine/types.ts';

export const ROUNDS = 5;
/** The spot is no farther than this from a named place, by the paths. */
const NEAR_PLACE = 400;
/** Two spots of one game are at least this far apart, straight. */
const APART = 1000;
/** The city of the game: everything within this many metres of the middle. */
const CITY = 9000;
/** A guess this far off or farther gives no points. */
const FAR = 10000;
/** Cells a point is checked in: its own, and a neighbour's when the point stands close to the border. */
const MARGIN = 10;

export interface Place { name: string; x: number; z: number }
export interface Round { name: string; x: number; z: number }

/** Numbers from 0 up to 1, the same for the same seed. Not Math.random: a friend gets the same spots from the same number. */
function numbers(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The spots of a game: a named place, then a point of a path within a short walk of it, each round away from the others. */
export function rounds(seed: number, ways: Walkways, places: Place[], free: (x: number, z: number) => boolean = () => true): Round[] {
  const next = numbers(seed);
  const near = places.filter(p => Math.hypot(p.x, p.z) <= CITY);
  const out: Round[] = [];
  const used = new Set<number>();
  for (let tries = 0; out.length < ROUNDS && tries < 500 && used.size < near.length; tries++) {
    const k = Math.floor(next() * near.length);
    if (used.has(k)) continue;
    used.add(k);
    const place = near[k];
    const spots: [number, number][] = [];
    for (const line of ways.reach({ x: place.x, z: place.z }, NEAR_PLACE).lines) {
      for (let i = 0; i + 1 < line.length; i += 2) {
        const [x, z] = [line[i], line[i + 1]];
        if (Math.hypot(x - place.x, z - place.z) > NEAR_PLACE || Math.hypot(x, z) > CITY || !free(x, z)) continue;
        if (out.some(o => Math.hypot(o.x - x, o.z - z) < APART)) continue;
        spots.push([x, z]);
      }
    }
    if (!spots.length) continue;
    const [x, z] = spots[Math.floor(next() * spots.length)];
    out.push({ name: place.name, x, z });
  }
  return out;
}

/** Points for a guess: 5000 on the spot, less for every metre off, none from 10 km. */
export const score = (metres: number) => Math.round(5000 * (1 - Math.min(Math.max(metres, 0), FAR) / FAR));

/** The cells whose buildings can stand over this point: its own, and the neighbours it is close to. */
export function cellsNear(x: number, z: number) {
  const [cx, cz] = cellKey(x, z).split('_').map(Number);
  const [ox, oz] = cellOrigin(`${cx}_${cz}`);
  const keys = [`${cx}_${cz}`];
  const near = (v: number, low: number) => v - low < MARGIN;
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
    if (!dx && !dz) continue;
    const okX = dx === 0 || (dx < 0 ? near(x, ox) : near(ox + CELL, x));
    const okZ = dz === 0 || (dz < 0 ? near(z, oz) : near(oz + CELL, z));
    if (okX && okZ) keys.push(`${cx + dx}_${cz + dz}`);
  }
  return keys;
}

/**
 * The same spots, none of them inside a house. Cells are read only where a spot needs them: the first pass takes every spot
 * free, the next passes drop the ones that stand in a house, until each spot has been checked against its own cells.
 */
export async function roundsOutside(seed: number, ways: Walkways, places: Place[], loadCell: (key: string) => Promise<Building[]>): Promise<Round[]> {
  const known = new Map<string, Obstacles>();
  for (let pass = 0; pass < 20; pass++) {
    const picks = rounds(seed, ways, places, (x, z) => !blocked(cellsNear(x, z).flatMap(k => (known.has(k) ? [known.get(k)!] : [])), x, z));
    const missing = [...new Set(picks.flatMap(p => cellsNear(p.x, p.z)))].filter(k => !known.has(k));
    if (!missing.length) return picks;
    for (const key of missing) {
      const [ox, oz] = cellOrigin(key);
      known.set(key, obstacles(ox, oz, await loadCell(key)));
    }
  }
  throw new Error('the spots did not settle');
}

/** A new game's number: a friend can type it, and the same number gives the same game. */
export const newSeed = () => Math.floor(Math.random() * 1_000_000_000);
