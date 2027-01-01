import type { Walkways } from './route.ts';

/** Of somebody walking, kilometres in an hour. */
export const PACE = 4.5;
export const minutesOf = (metres: number) => metres / ((PACE * 1000) / 60);
/** So far around the house a kind of place is looked for; if the map has none there, it says so. */
export const AROUND = 3000;
/** One walks round houses and fences: the way may be much longer than the straight line. */
const LONGEST = 5000;

export interface Place<K extends string = string> { kind: K; name: string; x: number; z: number; /** One place may be entered at several points, all of one name. */ at?: number }
export interface Near<K extends string = string> {
  kind: K;
  /** Absent when the map has nothing of the kind around, or no path leads to what it has. */
  place?: { name: string; metres: number; minutes: number; points: number[] };
  known: boolean;
}

/** The nearest place of every kind by the paths, and the paths that can be walked in so many minutes. */
export function nearby<K extends string>(ways: Walkways, from: { x: number; z: number }, kinds: readonly K[], places: Place<K>[], minutes = 15) {
  const reach = ways.reach(from, LONGEST);
  const away = (p: Place) => Math.hypot(p.x - from.x, p.z - from.z);
  const found = kinds.map((kind): Near<K> => {
    const around = places.filter(p => p.kind === kind && away(p) <= AROUND).sort((a, b) => away(a) - away(b));
    let best: Near<K>['place'];
    // A way is never shorter than the straight line: what lies farther than the best way found need not be asked about.
    for (const p of around) {
      if (best && away(p) >= best.metres) break;
      const way = reach.to(p.x, p.z);
      if (way && !(way.metres >= (best?.metres ?? Infinity))) best = { name: p.name, metres: way.metres, minutes: minutesOf(way.metres), points: way.points };
    }
    return { kind, place: best, known: around.length > 0 };
  });
  return { found, area: ways.reach(from, (minutes * PACE * 1000) / 60).lines };
}
