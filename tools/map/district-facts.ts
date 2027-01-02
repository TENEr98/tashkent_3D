// public/city/district-facts.json: a few numbers about each of the twelve districts, counted from the ready files of the city.
// Run: node tools/map/district-facts.ts, after districts.ts (the city build runs it too).
import { readFileSync, writeFileSync } from 'node:fs';
import { type District, districtOf } from '../../engine/ground/where.ts';
import { kindOfName } from '../../app/entities/place/model/kinds.ts';
import { type Area, type Building, type Cell, cellOrigin, type CityIndex, type SearchEntry, type SiteCard, type Transport } from '../../engine/types.ts';
import { inside, type Pt, signedArea } from './geo.ts';

export const OUT = new URL('../../public/city/district-facts.json', import.meta.url);
export const read = <T>(file: string): T => JSON.parse(readFileSync(new URL(`../../public/city/${file}.json`, import.meta.url), 'utf8'));
/** Parks and lawns are counted by points this far apart, metres: one polygon often lies inside another, and this counts the ground once. */
const STEP = 10;

export interface DistrictFacts {
  id: string;
  name: string;
  /** km² */
  area: number;
  /** Share of the ground that the map paints green, per cent. */
  green: number;
  /** Building sites of the register at work now, bus stops and schools of the map, in the district. */
  sites: number;
  stops: number;
  schools: number;
  /** Mean height of the houses whose floors the map knows, metres, weighted by the ground they take; and their share, per cent. */
  height: number;
  known: number;
}

const ring = (p: number[], [ox, oz]: readonly [number, number] = [0, 0]) => Array.from({ length: p.length / 2 }, (_, i): Pt => [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10]);

export function districtFacts(only?: string): DistrictFacts[] {
  const all = read<District[]>('districts');
  const chosen = only ? all.filter(d => d.id === only) : all;
  const buildings: [Building, readonly [number, number]][] = [];
  const greens: [Area, readonly [number, number]][] = [];
  const take = (key: string, cell: Partial<Cell>) => {
    const origin = cellOrigin(key);
    for (const b of cell.buildings ?? []) buildings.push([b, origin]);
    for (const a of cell.areas ?? []) if (a.k === 'green') greens.push([a, origin]);
  };
  for (const [key, cell] of Object.entries(read<Record<string, Cell>>('overview'))) take(key, cell);
  for (const key of read<CityIndex>('index').cells) take(key, read<Cell>(key));

  // Every point of the grid that is green, once; then whose it is.
  const points = new Set<number>();
  const WIDE = 1 << 20;
  for (const [{ p, o = [] }, origin] of greens) {
    const outer = ring(p, origin);
    const holes = o.map(h => ring(h, origin));
    const xs = outer.map(q => q[0]), zs = outer.map(q => q[1]);
    for (let i = Math.ceil(Math.min(...xs) / STEP); i * STEP <= Math.max(...xs); i++) {
      for (let j = Math.ceil(Math.min(...zs) / STEP); j * STEP <= Math.max(...zs); j++) {
        const q: Pt = [i * STEP, j * STEP];
        if (inside(q, outer) && !holes.some(h => inside(q, h))) points.add(i * WIDE + j);
      }
    }
  }
  const of = (x: number, z: number) => districtOf(chosen, x, z)?.id;
  const tally = (places: [x: number, z: number][]) => {
    const count = new Map<string, number>();
    for (const [x, z] of places) {
      const id = of(x, z);
      if (id) count.set(id, (count.get(id) ?? 0) + 1);
    }
    return count;
  };
  const green = tally([...points].map(n => [Math.round(n / WIDE) * STEP, (n - Math.round(n / WIDE) * WIDE) * STEP]));

  const sites = tally(read<SiteCard[]>('sites').filter(s => s.status === 'building').map(s => [s.x, s.z]));
  const posts = read<Transport>('transport').busStops;
  const stops = tally(Array.from({ length: posts.length / 3 }, (_, i) => [posts[i * 3], posts[i * 3 + 1]]));
  // A school is often mapped twice, as a building and as a sign at its gate.
  const schools: [number, number][] = [];
  for (const [name, x, z] of read<SearchEntry[]>('search')) if (kindOfName(name) === 'school' && !schools.some(([a, b]) => Math.hypot(a - x, b - z) < 100)) schools.push([x, z]);
  const taught = tally(schools);

  const houses = new Map(chosen.map(d => [d.id, { all: 0, known: 0, ground: 0, height: 0 }]));
  for (const [b, origin] of buildings) {
    const outline = ring(b.p, origin);
    const house = houses.get(of(...outline[0]) ?? '');
    if (!house) continue;
    house.all++;
    if (b.e) continue;
    const ground = Math.abs(signedArea(outline));
    house.known++;
    house.ground += ground;
    house.height += (ground * b.h) / 10;
  }

  return chosen.map(({ id, name, p }) => {
    const area = p.reduce((sum, r) => sum + Math.abs(signedArea(r)), 0);
    const house = houses.get(id)!;
    const round = (v: number, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
    return {
      id, name,
      area: round(area / 1e6, 2),
      green: round(((green.get(id) ?? 0) * STEP * STEP * 100) / area),
      sites: sites.get(id) ?? 0,
      stops: stops.get(id) ?? 0,
      schools: taught.get(id) ?? 0,
      height: round(house.height / (house.ground || 1)),
      known: Math.round((house.known * 100) / (house.all || 1)),
    };
  });
}

if (process.argv[1] === import.meta.filename) {
  const facts = districtFacts();
  writeFileSync(OUT, JSON.stringify({ date: read<CityIndex>('index').stats.date, sitesDate: read<{ checked: string }>('sites-meta').checked, districts: facts }));
  console.table(facts);
}
