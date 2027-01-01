import type { Pt } from './geo.ts';

export interface Way {
  id: number;
  line: Pt[];
  bridge: boolean;
  layer: number;
  rail: boolean;
  minor?: boolean;
  steps?: boolean;
  service?: boolean;
  /** A road tunnel or cutting: goes under whatever is above it. */
  tunnel?: boolean;
  /** A cutting: deep only near what crosses it. */
  cutting?: boolean;
  /** Carriageway: half its width, and whether it is a slip road. */
  half?: number;
  link?: boolean;
}
export interface Lifted { line: Pt[]; y: number[] }

const LEVEL = 6.2; // clear height under a road bridge plus the deck
/** Road surface in an underpass, and the depth from which there is room for a ceiling above it. */
const DEPTH = 5.8;
export const COVERED = 5;
const RAMP = 95;
/** Least difference between two road surfaces one above the other. */
const ROOM = 5.4;
const STEP = 6;
const key = (p: Pt) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const SQUARE = 60;
const between = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function crosses(a: Pt, b: Pt, c: Pt, d: Pt) {
  const side = (p: Pt, q: Pt, r: Pt) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** The same line with a point at least every STEP metres. */
function sampled(line: Pt[]) {
  const fine = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const steps = Math.max(1, Math.ceil(between(a, b) / STEP));
    for (let k = 1; k <= steps; k++) fine.push(k === steps ? b : [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
  }
  return fine;
}

/** Points of several lines as one graph: lines are joined where they share a point. */
class Graph {
  points: Pt[] = [];
  next: { to: number; length: number; slope: number }[][] = [];
  private ids = new Map<string, number>();
  id(p: Pt) {
    let id = this.ids.get(key(p));
    if (id === undefined) {
      this.ids.set(key(p), (id = this.points.length));
      this.points.push(p);
      this.next.push([]);
    }
    return id;
  }
  find = (p: Pt) => this.ids.get(key(p));
  line(line: Pt[], slope: number) {
    const ids = line.map(p => this.id(p));
    for (let i = 1; i < ids.length; i++) this.join(ids[i - 1], ids[i], between(line[i - 1], line[i]), slope);
    return ids;
  }
  join(a: number, b: number, length: number, slope: number) {
    if (a === b) return;
    this.next[a].push({ to: b, length, slope });
    this.next[b].push({ to: a, length, slope });
  }
  /** Lets every height fall off along the lines at their slopes, from the highest point down. */
  spread(start: Map<number, number>, steep?: number) {
    const height = new Float64Array(this.points.length);
    const shelves: number[][] = [];
    const raise = (id: number, h: number) => {
      if (h <= 0.02 || h <= height[id] + 0.005) return;
      height[id] = h;
      (shelves[Math.floor(h * 20)] ??= []).push(id);
    };
    for (const [id, h] of start) raise(id, h);
    for (let shelf = shelves.length - 1; shelf >= 0; shelf--) {
      const list = shelves[shelf] ?? [];
      for (let id = list.pop(); id !== undefined; id = list.pop()) {
        if (Math.floor(height[id] * 20) !== shelf) continue;
        for (const { to, length, slope } of this.next[id]) raise(to, height[id] - (length ? (steep ?? slope) : 0) * length);
      }
    }
    return height;
  }
  /** Rounds off the kinks where a slope begins and ends, without making any road steeper than it may be. */
  smooth(height: Float64Array, rounds: number, settle: (height: Float64Array) => void) {
    for (let round = 0; round < rounds; round++) {
      const before = height.slice();
      this.next.forEach((list, id) => {
        const near = list.filter(n => n.length > 0);
        if (near.length < 2) return;
        let sum = 0;
        let weight = 0;
        // Between these heights no neighbour is too steep to reach. Without them a yard road would bend the ramp it leaves.
        let [least, most] = [-Infinity, Infinity];
        for (const { to, length, slope } of near) {
          sum += before[to] / Math.max(1, length);
          weight += 1 / Math.max(1, length);
          least = Math.max(least, before[to] - slope * length);
          most = Math.min(most, before[to] + slope * length);
        }
        height[id] = least > most ? (least + most) / 2 : Math.max(least, Math.min(most, (before[id] + sum / weight) / 2));
      });
      settle(height);
    }
  }
}

/**
 * Heights in metres for every way that is a bridge or leads up to one, and for road tunnels with their ramps (negative).
 * OpenStreetMap only says "bridge, layer 1", so a bridge over another road or railway is lifted one level per layer, and its
 * approaches come down at an ordinary slope through whatever roads continue it. Bridges over water alone stay level.
 * It finds out itself which ways are `raised`, and calls itself with more of them when some are missing.
 */
export function liftWays(ways: Way[], raised?: Way[]): Map<number, Lifted> {
  const squares = new Map<string, [Way, Pt, Pt][]>();
  const each = (a: Pt, b: Pt, visit: (k: string) => void) => {
    for (let x = Math.floor(Math.min(a[0], b[0]) / SQUARE); x <= Math.floor(Math.max(a[0], b[0]) / SQUARE); x++)
      for (let z = Math.floor(Math.min(a[1], b[1]) / SQUARE); z <= Math.floor(Math.max(a[1], b[1]) / SQUARE); z++) visit(`${x}_${z}`);
  };
  const nodes = new Map<string, { way: Way; i: number }[]>();
  for (const way of ways) {
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1], way.line[i]];
      each(a, b, k => {
        const list = squares.get(k);
        if (list) list.push([way, a, b]);
        else squares.set(k, [[way, a, b]]);
      });
    }
    way.line.forEach((p, i) => {
      const list = nodes.get(key(p));
      if (list) list.push({ way, i });
      else nodes.set(key(p), [{ way, i }]);
    });
  }
  /** Points where a way crosses others between their points. */
  const meets = (way: Way, fits: (other: Way) => boolean) => way.line.slice(1).flatMap((b, i) => {
    const a = way.line[i];
    const hits: { p: Pt; other: Way }[] = [];
    each(a, b, k => {
      for (const [other, c, d] of squares.get(k)!) {
        if (other === way || !fits(other) || !crosses(a, b, c, d)) continue;
        const [u, v] = [[b[0] - a[0], b[1] - a[1]], [d[0] - c[0], d[1] - c[1]]];
        const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]);
        hits.push({ p: [a[0] + u[0] * t, a[1] + u[1] * t], other });
      }
    });
    return hits;
  });

  const high = new Map<Way, number>();
  const path = (way: Way) => !!way.minor && !way.half;
  // Flights of a footbridge cross each other lower down: these do not count.
  const lower = (way: Way, o: Way) => !o.tunnel && o.layer < way.layer && !(path(way) && path(o));
  // One level above the highest road it really crosses: layer 3 in the map often means no more than "above layer 2 somewhere".
  for (const way of ways.filter(w => w.bridge && w.layer > 0).sort((a, b) => a.layer - b.layer)) {
    let top = 0;
    // A yard road over nothing but a path spans the ditch beside it: that bridge is level with the street.
    meets(way, o => lower(way, o) && !(way.service && path(o))).forEach(({ other }) => (top = Math.max(top, (high.get(other) ?? 0) + LEVEL)));
    if (top) high.set(way, Math.min(top, 3 * LEVEL));
  }
  // A long flyover is split into many ways; those over nothing are still up in the air.
  const queue = [...high.keys()];
  for (let way = queue.pop(); way; way = queue.pop()) {
    for (const end of [way.line[0], way.line.at(-1)!]) {
      for (const { way: next } of nodes.get(key(end))!) {
        if (!next.bridge || next.layer < 1 || high.has(next)) continue;
        high.set(next, Math.min(next.layer * LEVEL, high.get(way)!));
        queue.push(next);
      }
    }
  }
  const slope = (way: Way) => (way.rail ? 0.03 : way.steps ? 0.5 : way.minor ? 0.14 : way.link ? 0.07 : 0.055);

  // Which ways can be reached at all, on the points of the map and with a gentler slope to be sure.
  if (!raised) {
    const coarse = new Graph();
    for (const way of ways) if (!way.tunnel) coarse.line(way.line, slope(way) * 0.6);
    const reach = coarse.spread(new Map([...high].flatMap(([way, h]) => way.line.map(p => [coarse.id(p), h] as const))));
    raised = ways.filter(way => !way.tunnel && way.line.some(p => reach[coarse.id(p)] > 0));
  }

  const graph = new Graph();
  const fine = new Map(raised.map(way => [way, sampled(way.line)]));
  const start = new Map<number, number>();
  for (const [way, line] of fine) {
    const ids = graph.line(line, slope(way));
    const h = high.get(way);
    if (h) for (const id of ids) start.set(id, Math.max(h, start.get(id) ?? 0));
  }

  // Where a slip road leaves a road, their surfaces overlap for a while: there it lies exactly in the surface of the wider one.
  const glued = new Map<number, { a: number; b: number; t: number }>();
  const from = (way: Way, p: Pt): Pt[][] => {
    const line = fine.get(way)!;
    const i = line.findIndex(q => key(q) === key(p));
    return [line.slice(i), line.slice(0, i + 1).reverse()].filter(l => l.length > 1);
  };
  const wider = (a: Way, b: Way) => (a.link ? 0 : 1) - (b.link ? 0 : 1) || a.half! - b.half! || a.id - b.id;
  for (const list of nodes.values()) {
    const here = [...new Set(list.map(n => n.way))].filter(way => way.half && fine.has(way));
    if (here.length < 2) continue;
    const p = list[0].way.line[list[0].i];
    for (const host of here) {
      for (const guest of here) {
        if (host === guest || wider(host, guest) < 0) continue;
        for (const main of from(host, p)) {
          for (const slip of from(guest, p)) {
            const cos = ((main[1][0] - p[0]) * (slip[1][0] - p[0]) + (main[1][1] - p[1]) * (slip[1][1] - p[1])) / (between(p, main[1]) * between(p, slip[1]) || 1);
            if (cos < 0.6) continue;
            for (let i = 1; i < slip.length; i++) {
              let best = { d: Infinity, j: 0, t: 0 };
              for (let j = 1; j < main.length && j < i + 12; j++) {
                const [a, b] = [main[j - 1], main[j]];
                const t = Math.max(0, Math.min(1, ((slip[i][0] - a[0]) * (b[0] - a[0]) + (slip[i][1] - a[1]) * (b[1] - a[1])) / (between(a, b) ** 2 || 1)));
                const d = Math.hypot(slip[i][0] - a[0] - (b[0] - a[0]) * t, slip[i][1] - a[1] - (b[1] - a[1]) * t);
                if (d < best.d) best = { d, j, t };
              }
              if (best.d > host.half! + guest.half! + 1) break;
              const id = graph.id(slip[i]);
              const [a, b] = [graph.id(main[best.j - 1]), graph.id(main[best.j])];
              if (id === a || id === b || glued.has(id)) continue;
              glued.set(id, { a, b, t: best.t });
              graph.join(id, best.t < 0.5 ? a : b, 0, 0);
            }
          }
        }
      }
    }
  }
  const height = graph.spread(start);
  // A road that passes under a bridge keeps low there, even if it is a ramp itself: the climb begins after the bridge.
  const spots = (way: Way, fits: (o: Way) => boolean, value: (o: Way) => number) => meets(way, fits).map(({ p, other }) => {
    const line = fine.get(way)!;
    return [graph.id(line.reduce((best, q) => (between(q, p) < between(best, p) ? q : best))), value(other)] as const;
  });
  const HIGHEST = 100;
  const caps = new Map<number, number>();
  const musts = new Map<number, number>();
  for (const way of raised) {
    for (const [id, h] of spots(way, o => high.has(o) && lower(o, way), o => HIGHEST - Math.max(0, high.get(o)! - ROOM))) caps.set(id, Math.max(h, caps.get(id) ?? 0));
    if (high.has(way)) for (const [id] of spots(way, o => lower(way, o), () => 0)) musts.set(id, high.get(way)!);
  }
  const cap = graph.spread(caps, 0.075);
  const must = graph.spread(musts, 0.11);
  for (let id = 0; id < height.length; id++) if (cap[id]) height[id] = Math.min(height[id], Math.max(must[id], HIGHEST - cap[id]));
  // A slip road lifts the street it is glued to between the points of the map, which the coarse net cannot know. A street left out would meet it with a step.
  const missed = ways.filter(way => !way.tunnel && !fine.has(way) && way.line.some(p => height[graph.find(p) ?? -1] > 0));
  if (missed.length) return liftWays(ways, [...raised, ...missed]);
  // The two directions of an avenue often overlap a little on the map: side by side they climb together.
  const beside: { id: number; a: number; b: number; t: number }[] = [];
  const near = new Map<string, [Way, Pt, Pt][]>();
  for (const [way, line] of fine) if (way.half) for (let i = 1; i < line.length; i++) {
    for (const k of new Set([line[i - 1], line[i]].map(p => `${Math.floor(p[0] / SQUARE)}_${Math.floor(p[1] / SQUARE)}`))) near.set(k, [...(near.get(k) ?? []), [way, line[i - 1], line[i]]]);
  }
  for (const [way, line] of fine) if (way.half) line.forEach((p, i) => {
    const id = graph.id(p);
    if (glued.has(id)) return;
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    for (const [other, a, b] of near.get(`${Math.floor(p[0] / SQUARE)}_${Math.floor(p[1] / SQUARE)}`) ?? []) {
      const length = between(a, b);
      if (other === way || !length) continue;
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const t = ((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / length;
      const off = Math.abs((p[1] - a[1]) * ux - (p[0] - a[0]) * uz);
      const cos = Math.abs((after[0] - before[0]) * ux + (after[1] - before[1]) * uz) / (between(before, after) || 1);
      const [ia, ib] = [graph.id(a), graph.id(b)];
      if (t < 0 || t > 1 || cos < 0.85 || off > way.half! + other.half! || id === ia || id === ib) continue;
      if (Math.abs(height[id] - height[ia] - (height[ib] - height[ia]) * t) < 2.5) beside.push({ id, a: ia, b: ib, t });
    }
  });
  const settle = (height: Float64Array) => {
    for (const { id, a, b, t } of beside) height[id] = (height[id] + height[a] + (height[b] - height[a]) * t) / 2;
    for (const [id, { a, b, t }] of glued) height[id] = height[a] + (height[b] - height[a]) * t;
  };
  // Streets that stay down keep the points they share with the ramps down as well.
  const pinned = new Set<number>();
  for (const way of ways) if (!fine.has(way)) for (const p of way.line) {
    const id = graph.find(p);
    if (id !== undefined && !height[id]) pinned.add(id);
  }
  graph.smooth(height, 10, h => {
    settle(h);
    for (const id of pinned) h[id] = 0;
    for (const [id, least] of musts) h[id] = Math.max(h[id], least);
  });

  const result = new Map<number, Lifted>();
  const put = (way: Way, line: Pt[], y: number[]) => {
    if (y.some(h => Math.abs(h) >= 0.05)) result.set(way.id, { line, y: y.map(h => (Math.abs(h) < 0.05 ? 0 : h)) });
  };
  for (const [way, line] of fine) put(way, line, line.map(p => height[graph.id(p)]));
  // A road may come down from a bridge and go on into an underpass.
  for (const [way, { line, y }] of sinkWays(ways.filter(w => w.half), nodes, way => meets(way, o => !o.tunnel && o.layer > way.layer && !high.has(o)))) put(way, line, y.map((h, i) => h + (result.get(way.id)?.y[i] ?? 0)));
  return result;
}

/** Underpasses: the ramps begin where the road is last joined by another one, and go down as steeply as the first crossing demands. */
function sinkWays(ways: Way[], nodes: Map<string, { way: Way; i: number }[]>, crossed: (way: Way) => { p: Pt }[]) {
  const graph = new Graph();
  const lines = new Map<Way, Pt[]>();
  const fine = (way: Way) => lines.get(way) ?? lines.set(way, sampled(way.line)).get(way)!;
  const level = new Map<number, number>();
  const covers: { p: Pt; id: number }[] = [];
  for (const way of ways) {
    if (!way.tunnel) continue;
    const own = graph.line(fine(way), 1);
    for (const { p } of crossed(way)) covers.push({ p, id: own[0] });
    for (const mouth of [way.line[0], way.line.at(-1)!]) {
      let now = way;
      let line = key(way.line[0]) === key(mouth) ? [...fine(way)].reverse() : fine(way);
      let i = line.length - 1;
      for (let walked = 0; ;) {
        const p = line[i];
        const others = (nodes.get(key(p)) ?? []).filter(n => n.way.half && n.way !== now);
        const last = i === line.length - 1;
        if (last && others.some(n => n.way.tunnel)) break;
        const goesOn = others.length === 1 && (others[0].i === 0 || others[0].i === others[0].way.line.length - 1);
        if (walked > RAMP || (last ? !goesOn : others.length)) {
          level.set(graph.id(p), 1);
          break;
        }
        if (last) {
          now = others[0].way;
          line = others[0].i === 0 ? fine(now) : [...fine(now)].reverse();
          i = 0;
        }
        graph.line([line[i], line[i + 1]], 1);
        walked += between(line[i], line[i + 1]);
        i++;
      }
    }
  }
  // How far every point is from street level, along the road.
  const FAR = 2000;
  const height = graph.spread(new Map([...level.keys()].map(id => [id, FAR])));
  const steep = new Float64Array(graph.points.length);
  // A tunnel is deep all the way, a cutting only near what crosses it, and so are the ramps that lead there.
  const deep = graph.spread(new Map([...covers.map(({ p, id }) => {
    const all = [...lines].filter(([w]) => graph.find(fine(w)[0]) === id).flatMap(([w]) => fine(w));
    return [graph.id(all.reduce((best, q) => (between(q, p) < between(best, p) ? q : best))), FAR] as const;
  }), ...[...lines].flatMap(([w, line]) => (w.tunnel && !w.cutting ? line.map(p => [graph.id(p), FAR] as const) : []))]));
  graph.points.forEach((_, first) => {
    if (steep[first]) return;
    const whole = [first];
    const seen = new Set(whole);
    for (const id of whole) for (const { to } of graph.next[id]) if (!seen.has(to)) {
      seen.add(to);
      whole.push(to);
    }
    const tops = whole.filter(id => level.has(id)).map(id => graph.points[id]);
    const room = Math.min(FAR, ...covers.filter(c => seen.has(c.id)).flatMap(c => tops.map(t => between(t, c.p))));
    const s = Math.min(0.15, Math.max(DEPTH / RAMP, DEPTH / Math.max(1, room - 8)));
    // No room to get under anything: it stays level.
    for (const id of whole) steep[id] = room < 25 ? 1e-9 : s;
  });
  // A parabola at both ends of the slope instead of kinks.
  const depth = (p: Pt) => {
    const id = graph.find(p);
    if (id === undefined) return 0;
    const away = Math.min(FAR - height[id], RAMP + 25 - (FAR - deep[id]));
    const t = Math.max(0, Math.min(1, (away * steep[id]) / DEPTH));
    return DEPTH * (t < 0.15 ? (t * t) / 0.255 : t > 0.85 ? 1 - ((1 - t) * (1 - t)) / 0.255 : (t - 0.075) / 0.85);
  };
  return new Map([...lines].map(([way, line]) => [way, { line, y: line.map(p => -depth(p)) }]));
}
