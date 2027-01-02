// What is painted on the roads and what stands along them depends on how they overlap: this finds out where.
import { ARROW, laneCount, laneLines } from '../../engine/traffic/lanes.ts';
import type { Pt } from './geo.ts';

export interface Carriageway {
  line: Pt[];
  /** Height of every point, metres. */
  y: number[];
  half: number;
  oneway: boolean;
  /** Higher keeps its lines where two roads merge. */
  rank: number;
  /** Primary, secondary and so on: has lane lines. */
  main: boolean;
  ring?: boolean;
  bus?: boolean;
  name?: string;
}
interface Stretch { road: Carriageway; a: Pt; b: Pt; ha: number; hb: number; /** Metres from the start of the road to a. */ s: number; length: number }
export interface Gore { p: Pt[]; y: number[]; width: number }

/**
 * Lanes times 3.4 m often makes the two directions of an avenue wider than the space between their middle lines on the map.
 * Returns the widths at which they lie side by side, for the roads that have to be narrower.
 */
export function narrowed(list: Carriageway[]) {
  const roads = new Roads(list);
  const result = new Map<Carriageway, number>();
  for (const road of list) {
    if (!road.oneway || !road.main || road.ring) continue;
    const shares: number[] = [];
    let steps = 0;
    for (const { p, dx, dz, h } of walk(road, 8)) {
      steps++;
      let least = 1;
      for (const o of roads.near(p, road)) {
        if (!o.road.oneway || !o.road.main || o.dx * dx + o.dz * dz > -0.95 || Math.abs(o.h - h) > 1.7) continue;
        least = Math.min(least, Math.abs(o.side) / (o.road.half + road.half));
      }
      if (least < 1) shares.push(least);
    }
    // Where they only run together at one end nothing has to be narrower.
    if (shares.length < steps / 2) continue;
    const share = shares.sort((a, b) => a - b)[shares.length >> 1];
    if (share < 0.98) result.set(road, Math.max(3.4, road.half * 2 * share));
  }
  return result;
}

const SQUARE = 40;
const REACH = 20;
const STEP = 2;
/** Widest gap between the two carriageways of an avenue at a crossing, from edge to edge. */
const BOX = 26;

export class Roads {
  private squares = new Map<string, Stretch[]>();
  constructor(list: Carriageway[]) {
    for (const road of list) {
      let s = 0;
      for (let i = 1; i < road.line.length; i++) {
        const [a, b] = [road.line[i - 1], road.line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 0.05) continue;
        const stretch = { road, a, b, ha: road.y[i - 1], hb: road.y[i], s, length };
        s += length;
        for (let x = Math.floor((Math.min(a[0], b[0]) - REACH) / SQUARE); x <= Math.floor((Math.max(a[0], b[0]) + REACH) / SQUARE); x++) {
          for (let z = Math.floor((Math.min(a[1], b[1]) - REACH) / SQUARE); z <= Math.floor((Math.max(a[1], b[1]) + REACH) / SQUARE); z++) {
            const list = this.squares.get(`${x}_${z}`);
            if (list) list.push(stretch);
            else this.squares.set(`${x}_${z}`, [stretch]);
          }
        }
      }
    }
  }

  /** Other carriageways whose middle line passes within reach of p, not counting what lies beyond their ends. */
  *near(p: Pt, own: Carriageway | null) {
    for (const { road, a, b, ha, hb, s, length } of this.squares.get(`${Math.floor(p[0] / SQUARE)}_${Math.floor(p[1] / SQUARE)}`) ?? []) {
      if (road === own) continue;
      const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const t = (p[0] - a[0]) * dx + (p[1] - a[1]) * dz;
      if (t < -0.01 || t > length + 0.01) continue;
      yield { road, dx, dz, s: s + t, h: ha + ((hb - ha) * t) / length, foot: [a[0] + dx * t, a[1] + dz * t] as Pt, side: (p[1] - a[1]) * dx - (p[0] - a[0]) * dz };
    }
  }

  /** Is the point on another carriageway at about the height h? */
  covered(p: Pt, own: Carriageway | null, h: number, margin = 0) {
    for (const o of this.near(p, own)) if (Math.abs(o.side) < o.road.half + margin && Math.abs(o.h - h) < 1.7) return true;
    return false;
  }
}

type Step = { p: Pt; dx: number; dz: number; h: number; s: number };
/** Every STEP metres of a road: the point, the direction, the height, and the distance from its start. */
export function* walk(road: Carriageway, step = STEP): Generator<Step> {
  let s = 0;
  for (let i = 1; i < road.line.length; i++) {
    const [a, b] = [road.line[i - 1], road.line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.05) continue;
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const steps = Math.ceil(length / step);
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const t = (length * k) / steps;
      yield { p: [a[0] + dx * t, a[1] + dz * t] as Pt, dx, dz, h: road.y[i - 1] + ((road.y[i] - road.y[i - 1]) * t) / length, s: s + t };
    }
    s += length;
  }
}

const meet = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.1;

export interface Clipped {
  /** Stretches where a line is not painted: its number in laneLines, from, to, metres from the start of the road. */
  cut: [line: number, from: number, to: number][];
  /** Where other main roads cross; the two halves of a wide crossing count as one. */
  crossings: { from: number; to: number; rank: number; ring: boolean }[];
  gores: Gore[];
  length: number;
}

/**
 * Lines stop where another road takes over: edges wherever the road is open to another one, lane lines at crossings of main roads
 * and where a wider road merges. Between two roads that part, the gore is returned as pairs of points on their edges.
 */
export function clip(road: Carriageway, roads: Roads): Clipped {
  const lines = laneLines(road.half * 2, road.oneway, road.bus);
  const steps = [...walk(road)];
  const length = steps.at(-1)?.s ?? 0;
  const cut: Clipped['cut'] = [];
  const gores: Gore[] = [];
  const crossings: Clipped['crossings'] = [];
  const runs = (hidden: boolean[], found: (from: number, to: number) => void) => {
    for (let i = 0; i < hidden.length; i++) {
      if (!hidden[i]) continue;
      let j = i;
      while (hidden[j + 1]) j++;
      found(i, j);
      i = j;
    }
  };
  const crossed = steps.map(({ p, dx, dz, h }) => {
    let best: { rank: number; ring: boolean } | undefined;
    for (const o of roads.near(p, road)) {
      const cos = Math.abs(o.dx * dx + o.dz * dz);
      // Crossing roads reach further, by the width of this one.
      if (o.road.main && cos < 0.8 && Math.abs(o.h - h) < 1.7 && Math.abs(o.side) < o.road.half + 1.5 + road.half * cos && (!best || o.road.rank > best.rank)) best = { rank: o.road.rank, ring: !!o.road.ring };
    }
    return best;
  });
  // Between two crossings this close one is still in the middle of the junction.
  const box = steps.map(() => false);
  const taken = crossed.flatMap((c, i) => (c && !c.ring ? [i] : []));
  if (!road.ring) taken.forEach((i, n) => {
    const next = taken[n + 1];
    if (next > i + 1 && steps[next].s - steps[i].s < BOX) box.fill(true, i, next + 1);
  });
  // A piece of road between the carriageways of the crossing has nothing of its own to paint.
  if (!road.ring && length < 45 && crossed.every(c => c && !c.ring)) box.fill(true);
  runs(crossed.map((c, i) => !!c || box[i]), (i, j) => {
    const all = crossed.slice(i, j + 1).filter(c => !!c);
    crossings.push({ from: steps[i].s, to: steps[j].s, rank: Math.max(...all.map(c => c.rank)), ring: all.some(c => c.ring) });
  });
  lines.forEach(({ at }, n) => {
    const edge = n < 2;
    const beside: (boolean | undefined)[] = [];
    const hidden = steps.map(({ p, dx, dz, h }, i) => {
      if (box[i] || (!edge && crossed[i] && !road.ring)) return true;
      const q: Pt = [p[0] - dz * at, p[1] + dx * at];
      let hit = false;
      for (const o of roads.near(q, road)) {
        if (Math.abs(o.h - h) > 1.7) continue;
        // The next piece of the same road overlaps a little in every bend: that is no opening.
        if (o.dx * dx + o.dz * dz > 0.9 && ((o.s < 5 && meet(o.road.line[0], road.line.at(-1)!)) || (steps[i].s < 5 && meet(road.line[0], o.road.line.at(-1)!)))) continue;
        const cos = Math.abs(o.dx * dx + o.dz * dz);
        const along = cos > 0.8;
        if (!edge && (!along || o.road.rank < road.rank || !o.road.main)) continue;
        // An edge line lies a little inside the road: neighbours that only touch do not hide it.
        if (Math.abs(o.side) >= o.road.half + (along ? -0.4 : edge ? 0.6 : 0)) continue;
        // Two directions drawn over each other keep the lines that part them.
        if (edge && o.dx * dx + o.dz * dz < -0.8 && o.road.oneway && road.oneway && o.road.half - Math.abs(o.side) < 2.5) continue;
        hit = true;
        if (along && o.road.main) beside[i] = true;
      }
      return hit;
    });
    runs(hidden, (i, j) => {
      cut.push([n, i ? (steps[i - 1].s + steps[i].s) / 2 : 0, j < steps.length - 1 ? (steps[j].s + steps[j + 1].s) / 2 : length]);
      if (!edge) return;
      for (const [k, way] of [[i, -1], [j, 1]] as const) if (beside[k]) gores.push(...gore(road, roads, steps, k, way, n ? 1 : -1));
    });
  });
  return { cut, crossings, gores, length };
}

/** The wedge between two roads from the point where they part, up to `WIDE` metres across. */
const WIDE = 3.2;
function gore(road: Carriageway, roads: Roads, steps: Step[], from: number, way: 1 | -1, side: 1 | -1): Gore[] {
  const [p, y]: [Pt[], number[]] = [[], []];
  let last = 0;
  for (let i = from + way; steps[i] && Math.abs(steps[i].s - steps[from].s) < 45; i += way) {
    const { p: middle, dx, dz, h } = steps[i];
    const mine: Pt = [middle[0] - dz * road.half * side, middle[1] + dx * road.half * side];
    let best: { gap: number; edge: Pt; h: number; rank: number } | undefined;
    for (const o of roads.near(mine, road)) {
      if (!o.road.main || Math.abs(o.dx * dx + o.dz * dz) < 0.7 || (road.oneway && o.road.oneway && o.dx * dx + o.dz * dz < 0) || Math.abs(o.h - h) > 0.8) continue;
      const gap = Math.abs(o.side) - o.road.half;
      const turn = Math.sign(o.side) * o.road.half;
      // Its near edge must lie on the outer side of this road.
      const edge: Pt = [o.foot[0] - o.dz * turn, o.foot[1] + o.dx * turn];
      if (((edge[1] - mine[1]) * dx - (edge[0] - mine[0]) * dz) * side < -1.5) continue;
      if (!best || gap < best.gap) best = { gap, edge, h: o.h, rank: o.road.rank };
    }
    if (!best || best.gap > WIDE || best.rank < road.rank || best.gap < last - 0.4) break;
    last = Math.max(0, best.gap);
    p.push(mine, best.edge);
    y.push(h, best.h);
  }
  return last > 0.8 && p.length > 5 ? [{ p, y, width: last }] : [];
}

export interface Approach {
  /** Where to stop, metres from the start, and in which direction one drives. */
  s: number;
  way: 1 | -1;
  /** Which ways lead on from the crossing. */
  left: boolean;
  ahead: boolean;
  right: boolean;
  names: { left?: string; ahead?: string; right?: string };
  crossing: Clipped['crossings'][number];
}
/** A road that bends behind a crossing goes on all the same: follows it step by step for so many metres. */
function goesOn(roads: Roads, from: Pt, way: readonly [number, number], h: number, metres: number) {
  let [p, d, level] = [from, way, h];
  for (let gone = 0; gone < metres; gone += 5) {
    const q: Pt = [p[0] + d[0] * 5, p[1] + d[1] * 5];
    let best: { cos: number; foot: Pt; way: [number, number]; h: number } | null = null;
    for (const o of roads.near(q, null)) {
      const along = o.dx * d[0] + o.dz * d[1], cos = o.road.oneway ? along : Math.abs(along);
      if (!o.road.main || Math.abs(o.side) > 4 || Math.abs(o.h - level) > 1.7 || cos < 0.8 || (best && cos < best.cos)) continue;
      best = { cos, foot: o.foot, way: along < 0 ? [-o.dx, -o.dz] : [o.dx, o.dz], h: o.h };
    }
    if (!best) return false;
    [p, d, level] = [best.foot, best.way, best.h];
  }
  return true;
}
/** The crossings one drives up to on this road. */
export function approaches(road: Carriageway, roads: Roads, { crossings, length }: Clipped): Approach[] {
  const steps = [...walk(road)];
  const result: Approach[] = [];
  for (const crossing of crossings) {
    for (const way of road.oneway ? [1] as const : [1, -1] as const) {
      const s = way > 0 ? crossing.from : crossing.to;
      if (way > 0 ? s < 3 : s > length - 3) continue;
      const at = steps.reduce((best, step) => (Math.abs(step.s - s) < Math.abs(best.s - s) ? step : best));
      const [dx, dz] = [at.dx * way, at.dz * way];
      const names: Approach['names'] = {};
      const leads = (turn: 'left' | 'ahead' | 'right') => {
        const [ux, uz] = turn === 'ahead' ? [dx, dz] : turn === 'right' ? [-dz, dx] : [dz, -dx];
        let found = false;
        for (const forward of turn === 'ahead' ? [0] : [3, 7, 11, 16, 22, 28]) {
          for (const out of turn === 'ahead' ? [30, 40, 50] : [road.half + 9, road.half + 16]) {
            const p: Pt = [at.p[0] + dx * forward + ux * out, at.p[1] + dz * forward + uz * out];
            for (const o of roads.near(p, null)) {
              const cos = o.dx * ux + o.dz * uz;
              if (!o.road.main || Math.abs(o.side) > o.road.half || Math.abs(o.h - at.h) > 1.7 || (o.road.oneway ? cos : Math.abs(cos)) < 0.6) continue;
              found = true;
              if (o.road.name) names[turn] ??= o.road.name;
            }
          }
        }
        return found;
      };
      result.push({ s, way, left: leads('left'), ahead: leads('ahead') || goesOn(roads, at.p, [dx, dz], at.h, crossing.to - crossing.from + 36), right: leads('right'), names, crossing });
    }
  }
  return result;
}

/** One arrow per lane from the tag turn:lanes when the map has it, or else by where the crossing leads. */
export function laneArrows(road: Carriageway, a: Approach, turns?: string): (number | null)[] {
  const lanes = laneCount(road.half * 2, road.oneway);
  const usual = Array.from({ length: lanes }, (_, i) => ({ left: a.left && i === 0, right: a.right && i === lanes - 1, ahead: a.ahead && !(lanes > 2 && i === 0 && a.left) }));
  const tagged = turns?.split('|');
  return usual.map((way, i) => {
    if (tagged?.length === lanes) {
      const t = tagged[i];
      if (/reverse/.test(t) && !/left|through/.test(t)) return ARROW.back;
      way = { left: /(^|;)(slight_|sharp_)?left/.test(t), right: /(^|;)(slight_|sharp_)?right/.test(t), ahead: /through/.test(t) };
    } else if (lanes < 2) return null;
    if (way.ahead) return way.left ? ARROW.leftAhead : way.right ? ARROW.aheadRight : ARROW.ahead;
    if (way.left) return way.right ? ARROW.leftRight : ARROW.left;
    if (way.right) return ARROW.right;
    // At the end of a road every lane has to turn somewhere.
    return a.ahead || tagged?.length === lanes ? null : a.left && (i < lanes / 2 || !a.right) ? ARROW.left : a.right ? ARROW.right : null;
  });
}
