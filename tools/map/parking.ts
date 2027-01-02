// node tools/map/parking.ts: where the guests of the wedding halls leave their cars, frontend/tashkent/landmarks/parking.ts.
// A row of cars square to a small street near the hall, off its carriageway and clear of houses, pavements, water, lamps and of cars that stand there already.
// To be run again when the map or the halls have changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { open } from '../../engine/city.ts';
import { footprint } from '../../engine/ground/landmark.ts';
import { type Cell, cellKey, cellOrigin, type Transport } from '../../engine/types.ts';
import { WEDDING_HALLS } from '../../frontend/tashkent/landmarks/weddingHalls.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);
// Only the shape of the halls matters, not their paint.
const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });

type XZ = [x: number, z: number];
/** Cars stand so far apart, are so long and wide with room to open a door; how many a hall needs and how far its guests walk, metres. */
const [STEP, LONG, WIDE, ENOUGH, FAR] = [2.6, 5.2, 2.5, 26, 75];
const file = <T>(name: string, none?: T): T => { try { return JSON.parse(readFileSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url), 'utf8')); } catch (error) { if (none) return none; throw error; } };
const overview = file<Record<string, Partial<Cell>>>('overview');
const { busStops } = file<Transport>('transport');

const cells = new Map<string, ReturnType<typeof read>>();
function read(key: string) {
  const [ox, oz] = cellOrigin(key), cell = file<Partial<Cell>>(key, {});
  const line = (p: number[], step = 2) => Array.from({ length: p.length / step }, (_, i): XZ => [ox + p[i * step] / 10, oz + p[i * step + 1] / 10]);
  const all = <K extends 'buildings' | 'roads'>(k: K) => [...(overview[key]?.[k] ?? []), ...(cell[k] ?? [])] as Cell[K];
  return {
    houses: all('buildings').map(b => line(b.p)),
    roads: all('roads').filter(r => !r.y).map(({ p, w, c }) => ({ line: line(p), half: w / 20, small: c === 0 && w <= 85 })),
    strips: [...(cell.waterways ?? []).map(({ p, w }) => ({ line: line(p), half: w / 20 + 1 })), ...(cell.pavements ?? []).map(p => ({ line: line(p), half: 1.6 })), ...(cell.fences ?? []).map(p => ({ line: line(p), half: 0.3 }))],
    grounds: (cell.areas ?? []).filter(a => /water|pitch|plaza|apron/.test(a.k)).map(a => line(a.p)),
    things: [...line(cell.parked ?? [], 3).map(at => ({ at, keep: 3.3 })), ...line(cell.lamps ?? [], 3).map(at => ({ at, keep: 1.9 })), ...line(cell.crossings ?? [], 4).map(at => ({ at, keep: 7 }))],
  };
}
/** A long street is kept in the square where it begins. */
const around = ([x, z]: XZ) => [-1000, 0, 1000].flatMap(a => [-1000, 0, 1000].map(b => cellKey(x + a, z + b))).map(k => cells.get(k) ?? cells.set(k, read(k)).get(k)!);

const inside = (p: XZ[], x: number, z: number) => p.reduce((within, [ax, az], i) => { const [bx, bz] = p.at(i - 1)!; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !within : within; }, false);
const gap = (p: XZ[], x: number, z: number) => p.slice(1).reduce((least, [bx, bz], i) => {
  const [ax, az] = p[i], [dx, dz] = [bx - ax, bz - az], t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z));
}, Infinity);

const found: string[] = [];
for (const hall of WEDDING_HALLS) {
  const points = footprint(hall.build()), own = new Set<string>(), key = (x: number, z: number) => `${Math.floor(x / 1.2)},${Math.floor(z / 1.2)}`;
  const [fx, fz] = hall.face, size = Math.hypot(fx, fz), [u, v] = [fx / size, fz / size];
  let [front, left, right] = [-Infinity, Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    const [x, z] = [points[i], points[i + 1]], across = z * u - x * v;
    for (const a of [-1.2, 0, 1.2]) for (const b of [-1.2, 0, 1.2]) own.add(key(x + a, z + b));
    [front, left, right] = [Math.max(front, x * u + z * v), Math.min(left, across), Math.max(right, across)];
  }
  const middle = (left + right) / 2, door: XZ = [front * u - middle * v, front * v + middle * u];
  const near = around(door), houses = near.flatMap(c => c.houses), roads = near.flatMap(c => c.roads), strips = near.flatMap(c => c.strips), grounds = near.flatMap(c => c.grounds), things = near.flatMap(c => c.things);
  const free = (x: number, z: number, nx: number, nz: number, street: (typeof roads)[number]) => {
    if (things.some(t => Math.hypot(t.at[0] - x, t.at[1] - z) < t.keep)) return false;
    for (let i = 0; i < busStops.length; i += 3) if (Math.hypot(busStops[i] - x, busStops[i + 1] - z) < 9) return false;
    // The way to the door is for the guests.
    const ahead = (x - door[0]) * u + (z - door[1]) * v, aside = (z - door[1]) * u - (x - door[0]) * v;
    if (Math.abs(aside) < 5 && ahead > -1 && ahead < 40) return false;
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) for (const b of [-0.5, 0, 0.5]) {
      const [px, pz] = [x + nx * a * LONG - nz * b * WIDE, z + nz * a * LONG + nx * b * WIDE];
      if (own.has(key(px, pz)) || houses.some(h => inside(h, px, pz)) || grounds.some(g => inside(g, px, pz)) || strips.some(s => gap(s.line, px, pz) < s.half)) return false;
      if (roads.some(r => !(r === street && a === -0.5) && gap(r.line, px, pz) < r.half + 0.25)) return false;
    }
    return true;
  };
  const rows: { cars: XZ[]; degrees: number; side: number; far: number }[] = [];
  for (const street of roads.filter(r => r.small)) street.line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = street.line[i], length = Math.hypot(bx - ax, bz - az), [tx, tz] = [(bx - ax) / length, (bz - az) / length];
    for (const side of [-1, 1]) {
      const [nx, nz] = [-tz * side, tx * side], out = street.half + 0.5 + LONG / 2;
      let cars: XZ[] = [];
      const end = () => {
        if (cars.length > 2) rows.push({ cars, degrees: (Math.atan2(nz, nx) * 180) / Math.PI, side, far: Math.hypot(cars[cars.length >> 1][0] - door[0], cars[cars.length >> 1][1] - door[1]) });
        cars = [];
      };
      for (let t = 6; t < length - 6; t += STEP) {
        const [x, z] = [ax + tx * t + nx * out, az + tz * t + nz * out];
        if (Math.hypot(x - door[0], z - door[1]) < FAR && free(x, z, nx, nz, street)) cars.push([x, z]); else end();
        if (cars.length === 12) end();
      }
      end();
    }
  });
  const taken: XZ[] = [], lines: string[] = [];
  for (const { cars, degrees, side } of rows.sort((a, b) => a.far - b.far)) {
    if (taken.length >= ENOUGH || cars.some(c => taken.some(t => Math.hypot(t[0] - c[0], t[1] - c[1]) < 3))) continue;
    taken.push(...cars);
    lines.push(`[${cars[0].map(n => n.toFixed(1)).map(Number).join(', ')}, ${Number(degrees.toFixed(1))}, ${cars.length * side}]`);
  }
  console.log(`${hall.name}: мест ${taken.length}`);
  found.push(`  ${JSON.stringify(hall.name).replaceAll("'", "\\'").replaceAll('"', "'")}: [${lines.join(', ')}],`);
}
writeFileSync(new URL('../../frontend/tashkent/landmarks/parking.ts', import.meta.url), `// Written by tools/map/parking.ts: rows of cars near the wedding halls.
/** First car: x, z and where its nose points, degrees; then how many, the others follow to its left, or to its right when it is negative. */
export const PARKING: Record<string, [x: number, z: number, degrees: number, cars: number][]> = {
${found.join('\n')}
};
`);
