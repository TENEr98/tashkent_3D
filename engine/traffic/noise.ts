// The noise at a house, as the map estimates it: the streets, the railway and the runways, less what stands between.
// It is an estimate from the map, not a measurement: the levels are rough and the houses are counted, not modelled.
import type { Building } from '../types.ts';

export type Origin = 'avenue' | 'street' | 'rail' | 'runway';
/** A line of the map in metres, flat x, z pairs, and what makes the noise along it. */
export interface Line { p: number[]; origin: Origin }
/** One point of a line every SPACING metres: a source of sound. */
export interface Source { x: number; z: number; origin: Origin }

/** Metres between sources on a line. */
export const SPACING = 20;
/** Sources farther than this add next to nothing: not counted. */
export const RADIUS = 250;
/** Level of one source at five metres, decibels, by day. Avenues are busy, a quiet street is not loud at all. */
const LEVEL: Record<Origin, number> = { avenue: 72, street: 56, rail: 66, runway: 78 };
/** Fewer cars at night: the streets are quieter by this much; trains and planes stay as they are. */
const NIGHT: Record<Origin, number> = { avenue: -6, street: -6, rail: 0, runway: 0 };
/** Each house between the source and the point takes this much, at most SHIELD_MAX. */
const SHIELD = 8;
const SHIELD_MAX = 24;
/** Below QUIET decibels the place is quiet; from LOUD on it is loud. Between them, medium. Common figures: about 40 at night is quiet, 55 by day is what a residential street gives. */
export const QUIET = 50;
export const LOUD = 60;
const STEP = 4;
/** Houses are read on squares of this many metres. */
const SQUARE = 5;
/** Buildings this high or higher do not stand in the way of a sound at ground level: the same rule as the walk. */
const HEADROOM = 22;

export function sample(lines: Line[]): Source[] {
  const out: Source[] = [];
  for (const { p, origin } of lines) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
      const long = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= long; s += SPACING) out.push({ x: ax + ((bx - ax) * s) / (long || 1), z: az + ((bz - az) * s) / (long || 1), origin });
    }
  }
  return out;
}

/** Is there a house at this point, metres. */
export type Walls = (x: number, z: number) => boolean;
/** Houses on a grid of five-metre squares: a lookup is one key, and a house is its outline with its courtyards left open. */
export function wallsOf(buildings: Building[]): Walls {
  const filled = new Set<string>();
  const key = (x: number, z: number) => `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`;
  const inside = (ring: number[], x: number, z: number) => {
    let within = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[i] / 10, ring[i + 1] / 10, ring[j] / 10, ring[j + 1] / 10];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within;
    }
    return within;
  };
  for (const b of buildings) {
    if ((b.m ?? 0) >= HEADROOM) continue;
    const xs = b.p.filter((_, i) => i % 2 === 0).map(v => v / 10), zs = b.p.filter((_, i) => i % 2 === 1).map(v => v / 10);
    for (let x = Math.floor(Math.min(...xs) / SQUARE) * SQUARE; x <= Math.max(...xs); x += SQUARE) {
      for (let z = Math.floor(Math.min(...zs) / SQUARE) * SQUARE; z <= Math.max(...zs); z += SQUARE) {
        const [cx, cz] = [x + SQUARE / 2, z + SQUARE / 2];
        if (inside(b.p, cx, cz) && !(b.o ?? []).some(hole => inside(hole, cx, cz))) filled.add(key(cx, cz));
      }
    }
  }
  return (x, z) => filled.has(key(x, z));
}

export interface Heard {
  /** Decibels, from the sum of the sources; below zero means nothing is heard. */
  db: number;
  level: 'тихо' | 'средне' | 'шумно';
  /** The kind of line that gives most of the noise here. */
  main: Origin | null;
}

/** How loud a point is: every source in range adds up by energy, houses in between take some away, and night is quieter. */
export function noiseAt(sources: Source[], walls: Walls, x: number, z: number, hour: number): Heard {
  const night = hour >= 23 || hour < 6;
  const energy: Record<Origin, number> = { avenue: 0, street: 0, rail: 0, runway: 0 };
  for (const s of sources) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d > RADIUS) continue;
    let level = LEVEL[s.origin] - 20 * Math.log10(Math.max(d, 5) / 5) + (night ? NIGHT[s.origin] : 0);
    // Houses on the straight way from the point to the source: each entry into one is a house taken.
    if (d > 10) {
      let entries = 0, inside = false;
      for (let t = STEP; t < d; t += STEP) {
        const at = walls(x + ((s.x - x) * t) / d, z + ((s.z - z) * t) / d);
        if (at && !inside) entries++;
        inside = at;
      }
      level -= Math.min(SHIELD_MAX, SHIELD * entries);
    }
    energy[s.origin] += 10 ** (level / 10);
  }
  const total = energy.avenue + energy.street + energy.rail + energy.runway;
  if (total <= 0) return { db: -Infinity, level: 'тихо', main: null };
  const db = 10 * Math.log10(total);
  const main = (Object.keys(energy) as Origin[]).reduce((a, b) => (energy[b] > energy[a] ? b : a));
  return { db, level: db < QUIET ? 'тихо' : db < LOUD ? 'средне' : 'шумно', main };
}

/** Words for the main line of noise, for a sentence: «из-за улицы», «из-за магистрали» and so on. */
export const FROM: Record<Origin, string> = { avenue: 'из-за магистрали', street: 'из-за улицы', rail: 'из-за железной дороги', runway: 'из-за аэропорта' };
