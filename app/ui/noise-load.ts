// The streets, rails, runways and houses around a point, read from the cells of the city, for the noise estimate.
import { type Building, CELL, cellKey } from '../../engine/types.ts';
import { type Line, type Origin, sample, type Source, type Walls, wallsOf } from '../../engine/traffic/noise.ts';

const base = import.meta.env.BASE_URL;
/** How far round the point the sources are read, metres: the noise reaches no farther. */
export const AREA = 300;
export interface NoiseCity { lines: Line[]; sources: Source[]; walls: Walls }

/** Road classes of a cell: 0 street, 1 avenue, 2 railway, 4 runway or taxiway. Footpaths are not noisy. */
const ORIGIN: Record<number, Origin> = { 0: 'street', 1: 'avenue', 2: 'rail', 4: 'runway' };

export async function loadNoise(x: number, z: number, area = AREA): Promise<NoiseCity> {
  const keys: [number, number][] = [];
  for (let cx = Math.floor((x - area) / CELL); cx <= Math.floor((x + area) / CELL); cx++) for (let cz = Math.floor((z - area) / CELL); cz <= Math.floor((z + area) / CELL); cz++) keys.push([cx, cz]);
  const lines: Line[] = [];
  const buildings: Building[] = [];
  await Promise.all(keys.map(async ([cx, cz]) => {
    const res = await fetch(`${base}city/${cellKey(cx * CELL, cz * CELL)}.json`);
    if (!res.ok) return;
    const cell = await res.json();
    const [ox, oz] = [cx * CELL, cz * CELL];
    for (const road of cell.roads as { p: number[]; c: number }[]) {
      const origin = ORIGIN[road.c];
      if (!origin) continue;
      lines.push({ origin, p: road.p.map((v, i) => (i % 2 ? oz + v / 10 : ox + v / 10)) });
    }
    for (const b of cell.buildings as Building[]) buildings.push({ ...b, p: b.p.map((v, i) => (i % 2 ? oz * 10 + v : ox * 10 + v)), ...(b.o && { o: b.o.map(ring => ring.map((v, i) => (i % 2 ? oz * 10 + v : ox * 10 + v))) }) });
  }));
  // Only the lines that come within the area are kept: the rest of the cells is not heard here.
  const near = lines.filter(l => l.p.some((_, i) => i % 2 === 0 && Math.abs(l.p[i] - x) < area && Math.abs(l.p[i + 1] - z) < area));
  return { lines: near, sources: sample(near), walls: wallsOf(buildings) };
}
