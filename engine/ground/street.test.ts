import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import { project } from '../../tools/map/geo.ts';
import { frontLights } from './geometry.ts';
import { finish } from './kit.ts';
import { dress, STREET, type Placed, type StreetKind } from './street.ts';
import { cellKey, cellOrigin, Kind, type Cell, type Transport } from '../types.ts';

// Along the street, across it, height in metres, and the most triangles.
const SIZES: Record<StreetKind, [number, number, number, number]> = {
  bin: [0.42, 0.42, 0.9, 300], bollards: [3, 0.16, 0.8, 500], pillar: [1.35, 1.35, 3.1, 700], bikes: [2.4, 0.6, 0.8, 700],
  postbox: [0.45, 0.36, 1.25, 200], cabinet: [1.2, 0.42, 1.45, 300], pump: [0.3, 0.55, 1.15, 400], planter: [1.3, 0.6, 0.85, 900],
  grate: [1.3, 1.3, 0.04, 700], fridge: [0.7, 0.65, 1.95, 700], kiosk: [2.6, 2, 2.7, 1200], atm: [0.75, 0.6, 1.9, 250],
  board: [0.6, 0.6, 1.1, 100], gas: [0.6, 0.35, 0.9, 250],
};

test('street things keep their sizes, stand on the ground and stay cheap', () => {
  assert.deepEqual(Object.keys(STREET).sort(), Object.keys(SIZES).sort());
  for (const [kind, [along, across, height, most]] of Object.entries(SIZES)) {
    const g = STREET[kind as StreetKind].make();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    for (const [got, want] of [[max.z - min.z, along], [max.x - min.x, across], [max.y, height]]) assert.ok(Math.abs(got / want - 1) <= 0.05, `${kind}: ${got.toFixed(3)} instead of ${want}`);
    assert.ok(Math.abs(min.y) < 0.012, `${kind}: bottom at ${min.y}`);
    const triangles = g.getAttribute('position').count / 3;
    assert.ok(triangles <= most, `${kind}: ${triangles} triangles`);
  }
});

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url), 'utf8'));
const exists = (name: string) => existsSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url));

const PLACES: Record<string, [lon: number, lat: number]> = {
  centre: [69.2797, 41.3111], chorsu: [69.2357, 41.3265], chilanzar: [69.2034, 41.2755], yunusabad: [69.2885, 41.364], houses: [69.225, 41.345],
};

/** The ground the model takes, below the height of a head: a cornice or an awning may hang over. */
const FOOT = Object.fromEntries(Object.entries(STREET).map(([kind, thing]) => {
  const p = thing.make().getAttribute('position');
  const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 1.9) continue;
    box.splice(0, 4, Math.min(box[0], p.getX(i)), Math.max(box[1], p.getX(i)), Math.min(box[2], p.getZ(i)), Math.max(box[3], p.getZ(i)));
  }
  return [kind, box];
})) as Record<StreetKind, number[]>;

function toSegment(x: number, z: number, [ax, az, bx, bz]: number[]) {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
}

/** Segments of a line in metres of the city, with whatever else is told about the line. */
function segments(p: number[], [ox, oz]: readonly number[], closed = false) {
  const n = p.length / 2;
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => {
    const j = (i + 1) % n;
    return [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10, ox + p[j * 2] / 10, oz + p[j * 2 + 1] / 10];
  });
}

test('things on real streets stand in nobody\'s way', () => {
  const transport = read('transport') as Transport;
  const stops = transport.busStops.filter((_, i) => i % 3 !== 2);
  const found: Placed[][] = [];
  for (const [name, at] of Object.entries(PLACES)) {
    const key = cellKey(...project(...at));
    const [ox, oz] = cellOrigin(key);
    const cell = read(key) as Cell;
    const doors = transport.entrances.filter((_, i) => i % 3 !== 2);
    const lights = frontLights(cell.buildings);
    for (let i = 0; i < lights.length; i += 3) if (!lights[i + 2]) doors.push(ox + lights[i], oz + lights[i + 1]);
    const placed = finish(dress(cell, key, stops, doors));
    assert.deepEqual(placed, finish(dress(cell, key, stops, doors)), `${name}: not the same twice`);
    found.push(placed);

    // What the neighbouring cells hold counts too, though dress() does not see it.
    const around = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${ox / 1000 + i}_${oz / 1000 + j}`)).filter(exists).map(k => ({ at: cellOrigin(k), cell: read(k) as Cell }));
    const roads = around.flatMap(c => c.cell.roads.filter(r => r.c !== 3).flatMap(r => segments(r.p, c.at).map(s => [...s, r.w / 20])));
    const walls = around.flatMap(c => c.cell.buildings.flatMap(b => [b.p, ...(b.o ?? [])].flatMap(r => segments(r, c.at, true))));
    const houses = around.flatMap(c => c.cell.buildings.map(b => ({ kind: b.k, rings: [b.p, ...(b.o ?? [])].map(r => segments(r, c.at, true)) })));
    const pavements = around.flatMap(c => c.cell.pavements.flatMap(p => segments(p, c.at)));
    const points = (list: number[], step: number, at: readonly number[]) => Array.from({ length: list.length / step }, (_, i) => [at[0] + list[i * step] / 10, at[1] + list[i * step + 1] / 10]);
    const lamps = around.flatMap(c => points(c.cell.lamps, 3, c.at));
    const crossings = around.flatMap(c => points(c.cell.crossings, 4, c.at));
    const trees = around.flatMap(c => points(c.cell.trees, 2, c.at));
    const pairs = (list: number[]) => Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]]);

    const broken: string[] = [];
    for (const thing of placed) {
      const { kind, x, z, angle } = thing;
      const bad = (what: string) => broken.push(`${kind} at ${x.toFixed(1)} ${z.toFixed(1)}: ${what}`);
      const clear = (list: number[][], r: number, what: string) => list.some(([px, pz]) => Math.hypot(px - x, pz - z) < r - 0.01) && bad(what);
      clear(lamps, 3, 'lamp');
      clear(crossings, 8, 'crossing');
      clear(pairs(stops), 10, 'stop');
      clear(pairs(doors), 2.5, 'door');
      if (kind !== 'grate') clear(trees, 2, 'tree');
      else if (!trees.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.01)) bad('no tree in it');
      const gap = kind === 'bin' ? 25 : kind === 'grate' ? 0 : 40;
      if (placed.some(o => o !== thing && o.kind === kind && Math.hypot(o.x - x, o.z - z) < gap)) bad('same kind near');

      const [fx, fz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      const [x0, x1, z0, z1] = FOOT[kind];
      // The box of the model, a hair smaller, turned and put in place.
      const sample = (i: number, j: number) => {
        const u = x0 + 0.02 + ((x1 - x0 - 0.04) * i) / 6, v = z0 + 0.02 + ((z1 - z0 - 0.04) * j) / 12;
        return [x + u * fx - v * fz, z + u * fz + v * fx];
      };
      const ground = Array.from({ length: 7 }, (_, i) => Array.from({ length: 13 }, (_, j) => sample(i, j))).flat();
      const close = (s: number[]) => toSegment(x, z, s) < 8;
      const nearRoads = roads.filter(s => toSegment(x, z, s) < s[4] + 3), nearWalls = walls.filter(close);
      if (ground.some(([px, pz]) => nearRoads.some(s => toSegment(px, pz, s) < s[4] - 0.01))) bad('on the road');
      const inside = (px: number, pz: number) => houses.some(h => h.rings.flat().filter(([ax, az, bx, bz]) => az > pz !== bz > pz && px < ax + ((pz - az) / (bz - az)) * (bx - ax)).length % 2);
      if (ground.some(([px, pz]) => nearWalls.some(s => toSegment(px, pz, s) < 0.01)) || inside(x, z)) bad('in a house');
      if (kind !== 'grate' && pavements.filter(close).some(s => Array.from({ length: 200 }, (_, i) => i / 199).some(t => {
        const dx = s[0] + (s[2] - s[0]) * t - x, dz = s[1] + (s[3] - s[1]) * t - z;
        const u = dx * fx + dz * fz, v = dz * fx - dx * fz;
        return u > x0 + 0.02 && u < x1 - 0.02 && v > z0 + 0.02 && v < z1 - 0.02;
      }))) bad('less than 1.2 m left of the pavement');
      if ((kind === 'kiosk' || kind === 'atm' || kind === 'fridge') && !walls.some(s => toSegment(x, z, s) < 4.05)) bad('no house by it');
      if (kind === 'pump' && !houses.some(h => h.kind === Kind.house && h.rings[0].some(s => toSegment(x, z, s) < 80))) bad('no private houses');
    }
    assert.deepEqual(broken, [], name);

    // Per 100 m of pavement that may be filled: without the 6 m at the ends and the 8 m at the edge of the cell.
    let fillable = 0;
    for (const p of cell.pavements) {
      const list = segments(p, [0, 0]);
      const total = list.reduce((sum, [ax, az, bx, bz]) => sum + Math.hypot(bx - ax, bz - az), 0);
      let from = 0;
      for (const [ax, az, bx, bz] of list) {
        const size = Math.hypot(bx - ax, bz - az);
        for (let d = 0.5; d < size; d++) {
          const x = ax + ((bx - ax) * d) / size, z = az + ((bz - az) * d) / size;
          if (from + d >= 6 && from + d <= total - 6 && x >= 8 && z >= 8 && x <= 992 && z <= 992) fillable++;
        }
        from += size;
      }
    }
    const per100 = (placed.length / fillable) * 100;
    const kinds = new Set(placed.map(p => p.kind)).size;
    if (name === 'centre') assert.ok(per100 >= 11 && per100 <= 15 && kinds >= 8, `${name}: ${per100.toFixed(1)} per 100 m, ${kinds} kinds`);
    else assert.ok(per100 >= 6 && per100 <= 10, `${name}: ${per100.toFixed(1)} per 100 m`);
    console.log(`${name}: ${placed.length} things, ${per100.toFixed(1)} per 100 m, ${kinds} kinds`);
  }
  assert.notDeepEqual(found[0].slice(0, 5).map(p => p.kind), found[1].slice(0, 5).map(p => p.kind));
});
