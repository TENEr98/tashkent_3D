// A round walk from a place and back, in the shade by day and under lamps by night.
import type { Walkways } from './route.ts';
import type { Shade } from './shade.ts';
import { PACE } from './nearby.ts';

/** What is pleasant to meet on a walk; `lamp` is what is looked for at night. */
export interface Thing { kind: 'bench' | 'fountain' | 'water' | 'lamp'; x: number; z: number }
type Seen = Exclude<Thing['kind'], 'lamp'>;

/** Metres from the way at which a thing is met, and at which a lamp lights it. */
const BY = 20;
const LIT = 25;

const squares = (things: Thing[], side: number) => {
  const map = new Map<string, Thing[]>();
  for (const t of things) {
    const key = `${Math.floor(t.x / side)}_${Math.floor(t.z / side)}`;
    (map.get(key) ?? map.set(key, []).get(key)!).push(t);
  }
  return (x: number, z: number) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => map.get(`${Math.floor(x / side) + i}_${Math.floor(z / side) + j}`) ?? []));
};

/** What one meets along a way, and the share of it that has a lamp near. */
function along(points: number[], near: (x: number, z: number) => Thing[]) {
  const met = new Set<Thing>();
  let [all, lit] = [0, 0];
  for (let i = 2; i < points.length; i += 2) {
    const [ax, az, bx, bz] = [points[i - 2], points[i - 1], points[i], points[i + 1]];
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 10));
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      let lamp = false;
      for (const thing of near(x, z)) {
        const away = Math.hypot(thing.x - x, thing.z - z);
        if (thing.kind !== 'lamp') { if (away < BY) met.add(thing); }
        else if (away < LIT) lamp = true;
      }
      all++;
      if (lamp) lit++;
    }
  }
  const found: Record<Seen, number> = { bench: 0, fountain: 0, water: 0 };
  for (const t of met) found[t.kind as Seen]++;
  return { found, lit: all ? lit / all : 0 };
}

/**
 * Twelve directions, round by two points on the way: a triangle whose size is tried until the walk takes so many minutes, give or take
 * a tenth. Pieces already walked are three times as dear. Of those no shadier than the rest none is taken; of the others the one with
 * the most shade and pleasant things, or by night the best lit. Null when the paths around make no such ring.
 */
export function stroll(ways: Walkways, shade: Shade, from: { x: number; z: number }, minutes: number, things: Thing[]) {
  const wanted = (minutes * PACE * 1000) / 60;
  const sunny = shade.sunOn();
  const near = squares(things, Math.max(BY, LIT));
  const rings = Array.from({ length: 12 }, (_, n) => {
    let side = wanted / 3.8;
    for (let turn = 0; turn < 7; turn++) {
      const via = [-30, 30].map(off => ({ x: from.x + side * Math.cos(((n * 30 + off) * Math.PI) / 180), z: from.z + side * Math.sin(((n * 30 + off) * Math.PI) / 180) }));
      const stops = [from, ...via, from];
      const used = new Set<number>();
      const points: number[] = [];
      const pieces: number[] = [];
      let length = 0;
      for (let i = 1; i < stops.length; i++) {
        const leg = ways.find(stops[i - 1], stops[i], 'feet', (p, edge) => (used.has(edge) ? 3 : 1 + 0.5 * sunny(p, edge)));
        if (!leg) return null;
        for (const e of leg.edges) used.add(e);
        pieces.push(...leg.edges);
        points.push(...leg.points);
        length += leg.length;
      }
      if (Math.abs(length - wanted) <= wanted * 0.1) {
        const { found, lit } = along(points, near);
        const share = shade.share(points);
        const pleasant = Math.min(10, found.bench + 3 * found.fountain + found.water);
        return { points, edges: pieces, length, minutes: length / ((PACE * 1000) / 60), shade: share, lit, found, score: shade.night ? lit : share + 0.02 * pleasant };
      }
      if (!length) return null;
      side *= Math.max(0.5, Math.min(2, wanted / length));
    }
    return null;
  }).filter(ring => ring !== null);
  if (!rings.length) return null;
  const mean = rings.reduce((sum, r) => sum + r.shade, 0) / rings.length;
  return { ...rings.filter(r => r.shade >= mean - 1e-9).reduce((a, b) => (b.score > a.score ? b : a)), mean };
}
