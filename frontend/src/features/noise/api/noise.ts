// The noise round a point, from the city's roads and houses (streets-load): sources along every line, and the houses as walls.
import { type Line, type Origin, sample, type Source, type Walls, wallsOf } from '../../../../../engine/traffic/noise.ts';
import { loadCity } from '../../../entities/street/index.ts';

/** How far round the point the sources are read, metres: the noise reaches no farther. */
export const AREA = 300;
export interface NoiseCity { lines: Line[]; sources: Source[]; walls: Walls }

/** Road classes: 0 street, 1 avenue, 2 railway, 4 runway. Other classes make no noise here. */
const ORIGIN: Record<number, Origin> = { 0: 'street', 1: 'avenue', 2: 'rail', 4: 'runway' };

export async function loadNoise(x: number, z: number, area = AREA): Promise<NoiseCity> {
  const city = await loadCity([{ x: x - area, z: z - area }, { x: x + area, z: z + area }], 0);
  const lines: Line[] = [];
  for (const r of city.roads) {
    const origin = ORIGIN[r.c];
    if (origin) lines.push({ origin, p: r.p });
  }
  // Only the lines that come within the area are kept: the rest is not heard here.
  const near = lines.filter(l => l.p.some((_, i) => i % 2 === 0 && Math.abs(l.p[i] - x) < area && Math.abs(l.p[i + 1] - z) < area));
  return { lines: near, sources: sample(near), walls: wallsOf(city.buildings) };
}
