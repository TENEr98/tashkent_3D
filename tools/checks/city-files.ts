// The files of the city read the way the site reads them, for the tests of the streets: overview.json for avenues, railways and
// runways, the cells for streets and houses, and transport.json for the lights. Used by tests only.
import { existsSync, readFileSync } from 'node:fs';
import { type Building, CELL, cellKey, type WalkEdge } from '../../engine/types.ts';
import { type CellRoad, Streets } from '../../engine/traffic/streets.ts';

export interface MetreRoad { p: number[]; c: number; o?: 1; y?: number[] }

const root = new URL('../../frontend/public/city/', import.meta.url);
export const read = (name: string) => JSON.parse(readFileSync(new URL(`${name}.json`, root), 'utf8'));
let overview: Record<string, { roads: { p: number[]; c: number; o?: 1; y?: number[] }[] }> | null = null;
export const overviewOf = () => (overview ??= read('overview'));
const cellCache = new Map<string, any>();
export const cellOf = (key: string) => {
  if (!cellCache.has(key)) cellCache.set(key, existsSync(new URL(`${key}.json`, root)) ? read(key) : null);
  return cellCache.get(key);
};

/** Roads and houses of the cells that cover a box, in metres. */
export function around(x0: number, x1: number, z0: number, z1: number) {
  const roads: MetreRoad[] = [];
  const buildings: Building[] = [];
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
    const [ox, oz] = [cx * CELL, cz * CELL];
    const key = cellKey(ox, oz);
    const toM = (p: number[]) => p.map((v, i) => (i % 2 ? oz + v / 10 : ox + v / 10));
    for (const r of overviewOf()[key]?.roads ?? []) roads.push({ p: toM(r.p), c: r.c, ...(r.o && { o: 1 }), ...(r.y && { y: r.y }) });
    const cell = cellOf(key);
    if (!cell) continue;
    for (const r of cell.roads as { p: number[]; c: number; o?: 1 }[]) if (r.c === 0) roads.push({ p: toM(r.p), c: 0, ...(r.o && { o: 1 }) });
    for (const b of cell.buildings as Building[]) buildings.push({ ...b, p: b.p.map((v, i) => (i % 2 ? oz * 10 + v : ox * 10 + v)), ...(b.o && { o: b.o.map(ring => ring.map((v, i) => (i % 2 ? oz * 10 + v : ox * 10 + v))) }) });
  }
  return { roads, buildings };
}

/** Streets of the area with the lights of the city, added cell by cell as the site adds them. */
export function streetsOf(x0: number, x1: number, z0: number, z1: number) {
  const streets = new Streets();
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
    const [ox, oz] = [cx * CELL, cz * CELL];
    const key = cellKey(ox, oz);
    const cell = cellOf(key);
    const local: CellRoad[] = [...(overviewOf()[key]?.roads ?? []), ...((cell?.roads ?? []) as CellRoad[]).filter(r => r.c === 0)];
    streets.add(local, ox, oz);
  }
  streets.signals(lightsOf());
  const { roads, buildings } = around(x0, x1, z0, z1);
  return { streets, roads, buildings };
}

let lights: number[] | null = null;
export const lightsOf = () => (lights ??= read('transport').signals as number[]);

export const walkEdges = (): WalkEdge[] => read('walk');

/** A generator of numbers from 0 to 1 that always starts the same way. */
export function seeded(seed: number) {
  let n = seed;
  return () => ((n = (n * 48271) % 2147483647) / 2147483647);
}
