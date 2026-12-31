import type { Pt } from './geo.ts';

export interface Way { id: number; line: Pt[]; bridge: boolean; layer: number; rail: boolean; minor?: boolean }
export interface Lifted { line: Pt[]; y: number[] }

const LEVEL = 6.2; // clear height under a road bridge plus the deck
const key = (p: Pt) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const SQUARE = 60;

function crosses(a: Pt, b: Pt, c: Pt, d: Pt) {
  const side = (p: Pt, q: Pt, r: Pt) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/**
 * Heights in metres for every way that is a bridge or leads up to one. OpenStreetMap only says "bridge, layer 1",
 * so a bridge over another road or railway is lifted one level per layer, and its approaches come down at an ordinary
 * slope through whatever roads continue it. Bridges over water alone stay level with the street.
 */
export function liftWays(ways: Way[]): Map<number, Lifted> {
  const squares = new Map<string, [Way, Pt, Pt][]>();
  const each = (a: Pt, b: Pt, visit: (k: string) => void) => {
    for (let x = Math.floor(Math.min(a[0], b[0]) / SQUARE); x <= Math.floor(Math.max(a[0], b[0]) / SQUARE); x++)
      for (let z = Math.floor(Math.min(a[1], b[1]) / SQUARE); z <= Math.floor(Math.max(a[1], b[1]) / SQUARE); z++) visit(`${x}_${z}`);
  };
  for (const way of ways) {
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1], way.line[i]];
      each(a, b, k => {
        const list = squares.get(k);
        if (list) list.push([way, a, b]);
        else squares.set(k, [[way, a, b]]);
      });
    }
  }
  const nodes = new Map<string, { way: Way; i: number }[]>();
  for (const way of ways) way.line.forEach((p, i) => {
    const list = nodes.get(key(p));
    if (list) list.push({ way, i });
    else nodes.set(key(p), [{ way, i }]);
  });

  const over = (way: Way) => way.line.some((b, i) => {
    if (!i) return false;
    const a = way.line[i - 1];
    let hit = false;
    each(a, b, k => {
      hit ||= squares.get(k)!.some(([other, c, d]) => other !== way && other.layer < way.layer && crosses(a, b, c, d));
    });
    return hit;
  });
  const high = new Map<Way, number>();
  for (const way of ways) if (way.bridge && way.layer > 0 && over(way)) high.set(way, Math.min(way.layer, 3) * LEVEL);
  // A long flyover is split into many ways; those over nothing are still up in the air.
  const queue = [...high.keys()];
  for (let way = queue.pop(); way; way = queue.pop()) {
    for (const end of [way.line[0], way.line.at(-1)!]) {
      for (const { way: next } of nodes.get(key(end))!) {
        if (!next.bridge || next.layer < 1 || high.has(next)) continue;
        high.set(next, Math.min(next.layer, 3) * LEVEL);
        queue.push(next);
      }
    }
  }

  // Walk outwards from the bridges, always from the highest point still open.
  const slope = (way: Way) => (way.rail ? 0.03 : way.minor ? 0.14 : 0.055);
  const height = new Map<string, number>();
  const open: [number, Pt][] = [];
  const raise = (p: Pt, h: number) => {
    if (h <= 0.05 || h <= (height.get(key(p)) ?? 0) + 0.01) return;
    height.set(key(p), h);
    open.push([h, p]);
  };
  for (const [way, h] of high) way.line.forEach(p => raise(p, h));
  while (open.length) {
    let top = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] > open[top][0]) top = i;
    const [[h, p]] = open.splice(top, 1);
    if (h < height.get(key(p))!) continue;
    for (const { way, i } of nodes.get(key(p))!) {
      if (high.has(way)) continue;
      for (const j of [i - 1, i + 1]) {
        const q = way.line[j];
        if (q) raise(q, h - slope(way) * Math.hypot(q[0] - p[0], q[1] - p[1]));
      }
    }
  }

  const result = new Map<number, Lifted>();
  for (const way of ways) {
    const at = way.line.map(p => height.get(key(p)) ?? 0);
    if (!at.some(h => h > 0)) continue;
    const lifted: Lifted = { line: [way.line[0]], y: [at[0]] };
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1], way.line[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = at[i] || at[i - 1] ? Math.ceil(length / 8) : 1;
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        lifted.line.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        lifted.y.push(high.has(way) ? at[i - 1] + (at[i] - at[i - 1]) * t : Math.max(0, at[i - 1] - slope(way) * length * t, at[i] - slope(way) * length * (1 - t)));
      }
    }
    result.set(way.id, lifted);
  }
  return result;
}
