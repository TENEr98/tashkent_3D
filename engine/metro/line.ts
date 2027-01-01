import { along, makePath, type Path } from '../traffic/net.ts';
import { nearestOn } from '../traffic/traffic.ts';
import type { Transport } from '../types.ts';

// Lines of the metro as a train knows them: how far its stations are, where the track comes out into the open, and where one changes.

export interface Stop {
  name: string;
  x: number;
  z: number;
  /** Metres from the start of the line. */
  s: number;
  line: Line;
  /** Stations of other lines one can walk to without coming up to the street. */
  change: Stop[];
}
export interface Line {
  name: string;
  colour: string;
  path: Path;
  stops: Stop[];
  /** Stretches above the ground, from and to in metres from the start of the line; their path knows how high the track lies. */
  open: { from: number; to: number; path: Path }[];
}

/** `changes`: pairs of stations joined by a passage. */
export function linesOf(metro: Transport['metro'], changes: [string, string][] = []): Line[] {
  const lines = metro.map(({ name, colour, p, stops, raised = [], halls = [] }): Line => {
    const path = makePath(p, [0, 0], 0);
    const line: Line = { name, colour, path, stops: [], open: [] };
    line.stops = stops.map(([stop, x, z]) => {
      // On the viaduct the map knows where the hall itself stands, and not only where its name is written.
      for (let i = 0; i < halls.length; i += 4) if (Math.hypot(halls[i] - x, halls[i + 1] - z) < 120) [x, z] = halls.slice(i, i + 2);
      return { name: stop, x, z, s: nearestOn(path, x, z).s, line, change: [] };
    }).sort((a, b) => a.s - b.s);
    line.open = raised.map(piece => {
      const high = makePath(piece.p, [0, 0], 0, false, false, piece.y);
      const [from, to] = [0, high.length].map(s => along(high, s)).map(({ x, z }) => nearestOn(path, x, z).s);
      return { from, to, path: high };
    });
    return line;
  });
  const all = lines.flatMap(l => l.stops);
  for (const pair of changes) {
    const [a, b] = pair.map(name => all.find(stop => stop.name === name));
    if (!a || !b) throw new Error(`${pair.join(', ')}: no such stations`);
    a.change.push(b);
    b.change.push(a);
  }
  return lines;
}

/** The station after this one, `way` 1 along the line and -1 back; null at its end. */
export const after = ({ line, name }: Stop, way: number): Stop | null => line.stops[line.stops.findIndex(s => s.name === name) + way] ?? null;

/** Stretches in the open on the way between two neighbours, metres from the first of them, in the order one meets them. */
export function openBetween(from: Stop, to: Stop): [from: number, to: number][] {
  const way = Math.sign(to.s - from.s), length = Math.abs(to.s - from.s);
  return from.line.open.map(({ from: a, to: b }) => [(a - from.s) * way, (b - from.s) * way].sort((p, q) => p - q) as [number, number])
    .filter(([a, b]) => b > 0 && a < length).map(([a, b]): [number, number] => [Math.max(0, a), Math.min(length, b)]).sort((p, q) => p[0] - q[0]);
}
