import type { Points } from '../types.ts';

/** Everything that stands in parks. */
export const PROPS = [
  'wheel', 'carousel', 'swans', 'chairs', 'pirate', 'drop', 'hammers', 'disc', 'autodrome', 'bouncy', 'trampoline', 'playtower', 'playslide', 'swings', 'seesaw',
  'booth', 'popcorn', 'cafe', 'bed', 'gate', 'stage', 'maze', 'swanboat', 'lounger', 'umbrella', 'ring', 'swimmer', 'person',
  'pen', 'tiger', 'lioness', 'bear', 'hippo', 'giraffe', 'elephant', 'zebra', 'bridge', 'lantern', 'teahouse',
] as const;
export type Prop = (typeof PROPS)[number];

/** Radius in metres that a thing of this size keeps free of trees and of other things. */
export const reach: Partial<Record<Prop, (size: number) => number>> = {
  wheel: s => s * 0.42, carousel: s => s * 0.55, swans: s => s * 0.52, chairs: s => s * 0.55, pirate: s => s * 0.55, drop: () => 4, hammers: s => s * 0.6, disc: s => s * 0.55,
  autodrome: s => s * 0.6, bouncy: s => s * 0.6, trampoline: s => s * 0.55, playtower: () => 4, playslide: () => 4, swings: () => 4.5, seesaw: () => 1.5,
  booth: () => 1.6, popcorn: () => 1, cafe: () => 1.8, bed: s => s * 0.55, gate: () => 4, stage: s => s * 0.6, maze: s => s * 0.55, pen: s => s * 0.5, teahouse: () => 4,
};

export interface Park {
  n: string;
  k: 'park' | 'fun' | 'water' | 'zoo' | 'beach';
  /** Outlines, decimetres from the city centre. */
  p: Points[];
  /** Checked facts, whole sentences. */
  f?: string[];
}
export interface Pool {
  p: Points;
  /** Lake with a sandy beach. */
  sand?: 1;
  /** Paving around it, metres. */
  m: number;
}
export interface Slide {
  /** x, height, z of the middle line from the top down, decimetres. */
  p: number[];
  t: 'tube' | 'flume' | 'wide';
  /** Number of the colour. */
  c: number;
}

/** parks.json. */
export interface ParksData {
  parks: Park[];
  pools: Pool[];
  slides: Slide[];
  /** Platforms the slides start from: x, z, height, decimetres. */
  towers: number[];
  /** Closed tracks: x, height, z, decimetres. */
  coasters: number[][];
  /** Narrow-gauge lines for a small train. */
  rails: Points[];
  /** x, z in decimetres, direction in degrees, size in decimetres: the longest side, or the height of wheels and towers. */
  props: Partial<Record<Prop, number[]>>;
  /** Names over the gates, in the order of props.gate. */
  signs: string[];
}

/** Height of a roller coaster at share t of its closed track: platform, chain lift, then hills that get lower. */
export function hill(t: number, top: number) {
  const base = 1.6;
  if (t < 0.08) return base;
  if (t < 0.26) {
    const u = (t - 0.08) / 0.18;
    return base + (top - base) * u * u * (3 - 2 * u);
  }
  const u = (t - 0.26) / 0.74;
  return base + (top - base) * (1 - u) * (0.5 + 0.5 * Math.cos(u * Math.PI * 7));
}

export function contains(p: Points, x: number, z: number) {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const areaOf = (p: Points) => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(sum / 2);
};
/** The smallest park around a point given in metres: a water park inside a bigger park wins. */
export function parkAt(parks: Park[], x: number, z: number): Park | null {
  const found = parks.flatMap(park => park.p.filter(p => contains(p, x * 10, z * 10)).map(p => ({ park, size: areaOf(p) })));
  return found.sort((a, b) => a.size - b.size)[0]?.park ?? null;
}
