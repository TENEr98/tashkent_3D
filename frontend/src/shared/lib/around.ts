// The part of the city round a walk: which squares, and what in them is pleasant to meet.
import type { Thing } from '../../../../engine/traffic/stroll.ts';
import { type Cell, CELL, cellKey, cellOrigin, type Transport } from '../../../../engine/types.ts';

/** Keys of the squares of the city that come within so many metres of a place. */
export function cellsAround(all: string[], x: number, z: number, reach: number) {
  const there = new Set(all);
  const [[i0, j0], [i1, j1]] = [[x - reach, z - reach], [x + reach, z + reach]].map(p => cellKey(p[0], p[1]).split('_').map(Number));
  const keys: string[] = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (there.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
  return keys;
}

/** Benches, fountains, water and lamps within a couple of kilometres. The map has no toilets worth telling of. */
export function thingsOf(cells: [key: string, cell: Partial<Cell>][], { things, fountains }: Pick<Transport, 'things' | 'fountains'>, { x, z }: { x: number; z: number }): Thing[] {
  const found: Thing[] = [];
  const add = (kind: Thing['kind'], at: number, to: number) => Math.abs(at - x) < 2 * CELL && Math.abs(to - z) < 2 * CELL && found.push({ kind, x: at, z: to });
  const bench = things.bench ?? [];
  for (let i = 0; i < bench.length; i += 4) add('bench', bench[i], bench[i + 1]);
  for (const { p, j, off } of fountains) if (!off) add('fountain', (p ?? j)![0] / 10, (p ?? j)![1] / 10);
  for (const [key, { lamps = [], areas = [] }] of cells) {
    const [ox, oz] = cellOrigin(key);
    for (let i = 0; i < lamps.length; i += 3) add('lamp', ox + lamps[i] / 10, oz + lamps[i + 1] / 10);
    // A pond is one thing however long its shore.
    for (const a of areas) if (a.k === 'water') add('water', ox + a.p[0] / 10, oz + a.p[1] / 10);
  }
  return found;
}
