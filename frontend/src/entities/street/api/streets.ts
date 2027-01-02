// The streets of the city around a trip, read once and shared by the school, the bicycle and the noise: avenues, railways and runways
// are in overview.json (by cell, from the corner of the cell, decimetres); the streets and the houses are in the cells themselves.
import { once } from '../../../../../engine/once.ts';
import { type Building, CELL, cellKey } from '../../../../../engine/types.ts';
import { type CellRoad, Streets } from '../../../../../engine/traffic/streets.ts';

/** A road in metres, for the noise: the same as the cells have it, the corner of the cell added. */
export interface MetreRoad { p: number[]; c: number; o?: 1; y?: number[] }

const base = import.meta.env.BASE_URL;
const get = async (file: string) => {
  const res = await fetch(`${base}city/${file}.json`);
  // There is no file beyond the edge of the city; anything else is trouble, and an empty place must not be taken for a quiet one.
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json();
};
type OverviewRoad = { p: number[]; c: number; o?: 1; y?: number[] };
const overview = once((): Promise<Record<string, { roads: OverviewRoad[] }>> => get('overview'));
const lights = once((): Promise<number[]> => get('transport').then(t => t.signals));

export interface City {
  /** Every road of the area, for crossings, along-avenue, one-way. */
  streets: Streets;
  /** The same roads in metres, for the noise: classes 0 street, 1 avenue, 2 railway, 4 runway. */
  roads: MetreRoad[];
  /** Houses of the area, in decimetres from the middle of the city, as the walk and the noise read them. */
  buildings: Building[];
}

/** The city round a set of points, with `margin` metres more on every side. */
export async function loadCity(points: { x: number; z: number }[], margin = 400): Promise<City> {
  const [x0, x1] = [Math.min(...points.map(p => p.x)) - margin, Math.max(...points.map(p => p.x)) + margin];
  const [z0, z1] = [Math.min(...points.map(p => p.z)) - margin, Math.max(...points.map(p => p.z)) + margin];
  const keys: [number, number][] = [];
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) keys.push([cx, cz]);
  const [all, signals, ...cells] = await Promise.all([overview(), lights(), ...keys.map(([cx, cz]) => get(cellKey(cx * CELL, cz * CELL)))]);
  const streets = new Streets();
  const roads: MetreRoad[] = [];
  const buildings: Building[] = [];
  keys.forEach(([cx, cz], i) => {
    const [ox, oz] = [cx * CELL, cz * CELL];
    const key = cellKey(ox, oz);
    const cell = cells[i];
    const local: CellRoad[] = [...(all[key]?.roads ?? []), ...((cell?.roads ?? []) as CellRoad[]).filter(r => r.c === 0)];
    streets.add(local, ox, oz);
    for (const r of local) roads.push({ p: r.p.map((v, j) => (j % 2 ? oz + v / 10 : ox + v / 10)), c: r.c, ...(r.o && { o: 1 }), ...(r.y && { y: r.y }) });
    if (!cell) return;
    for (const b of cell.buildings as Building[]) buildings.push({ ...b, p: b.p.map((v, j) => (j % 2 ? oz * 10 + v : ox * 10 + v)), ...(b.o && { o: b.o.map(ring => ring.map((v, j) => (j % 2 ? oz * 10 + v : ox * 10 + v))) }) });
  });
  streets.signals(signals);
  return { streets, roads, buildings };
}
