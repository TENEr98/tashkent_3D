// Turns data-cache/ (raw OpenStreetMap) into public/city/, the compact model the browser loads:
//   overview.json  big buildings, main roads, water and parks of the whole city, by cell
//   <x>_<z>.json   everything else in one 1 km cell, loaded when the camera is near
//   transport.json metro, buses, stops, runways
//   index.json     which cells exist, and totals;  search.json  named places
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fromArrayBuffer } from 'geotiff';
import { type Addresses, type Area, type Building, type Cell, cellKey, cellOrigin, type CityIndex, Kind, type Points, type Road, type Runway, type SearchEntry, type SiteCard, type Sport, type Thing, type Transport, WALK, type WalkEdge } from '../src/city/types.ts';
import { liftWays, type Way } from './heights.ts';
import { centroid, inside, joinRings, joinRoute, metres, Occupancy, project, simplify, unproject, type Pt, signedArea } from './geo.ts';

type LatLon = { lat: number; lon: number };
interface Element extends Partial<LatLon> {
  type: 'node' | 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: (Partial<LatLon> & { type: string; ref: number; role: string; geometry?: LatLon[] })[];
}
interface Shape { outer: Pt[]; holes: Pt[][] }

const CACHE = new URL('../data-cache/', import.meta.url);
const OUT = new URL('../public/city/', import.meta.url);

const elements = new Map<string, Element>();
const files = readdirSync(CACHE).filter(f => /^\d_\d(\.street)?\.json$/.test(f));
if (files.length !== 32) throw new Error(`data-cache has ${files.length} of 32 files, run "npm run city:fetch" first`);
for (const file of files) {
  for (const e of JSON.parse(readFileSync(new URL(file, CACHE), 'utf8')).elements as Element[]) elements.set(`${e.type}${e.id}`, e);
}

const points = (line: LatLon[]) => line.map(p => project(p.lon, p.lat));
const round = (n: number) => Math.round(n * 10);

function shapes(e: Element): Shape[] {
  if (e.type === 'way') return joinRings([points(e.geometry ?? [])]).map(outer => ({ outer, holes: [] }));
  const rings = (inner: boolean) =>
    joinRings((e.members ?? []).filter(m => m.type === 'way' && m.geometry && (m.role === 'inner') === inner).map(m => points(m.geometry!)));
  const holes = rings(true);
  return rings(false).map(outer => ({ outer, holes: holes.filter(h => inside(h[0], outer)) }));
}

const cells = { overview: new Map<string, Cell>(), detail: new Map<string, Cell>() };
function cell(level: keyof typeof cells, [x, z]: Pt) {
  const key = cellKey(x, z);
  let found = cells[level].get(key);
  if (!found) cells[level].set(key, (found = { buildings: [], roads: [], areas: [], waterways: [], trees: [], fences: [], parked: [], marks: [], holes: [], pavements: [], crossings: [], lamps: [] }));
  const [ox, oz] = cellOrigin(key);
  const local = (line: Pt[]): Points => line.flatMap(p => [round(p[0] - ox), round(p[1] - oz)]);
  return { cell: found, local };
}

let seed = 1;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647); // same city on every build
const low = project(69.11, 41.43);
const high = project(69.42, 41.16);
const taken = new Occupancy(low, high);
/** Buildings only, for things that may stand close to a road. */
const buildings = new Occupancy(low, high);
const inCity = ([x, z]: Pt) => x > low[0] && x < high[0] && z > low[1] && z < high[1];

// ---------- year of construction ----------
// WSF Evolution (DLR, CC BY 4.0): the year each 30 m square is first seen built up from space, 1985-2015.
// It dates the place, not the house: a new tower on an old block keeps the old year unless it is dated in OpenStreetMap.
const wsf = await (await fromArrayBuffer(new Uint8Array(readFileSync(new URL('wsf/evolution.tif', CACHE))).buffer)).getImage();
const [westEdge, southEdge, eastEdge, northEdge] = wsf.getBoundingBox();
const window = [69.1, 41.44, 69.43, 41.15].map((v, i) =>
  Math.round(i % 2 ? ((northEdge - v) / (northEdge - southEdge)) * wsf.getHeight() : ((v - westEdge) / (eastEdge - westEdge)) * wsf.getWidth()));
const years = (await wsf.readRasters({ window, samples: [0] }))[0] as ArrayLike<number>;
const yearColumns = window[2] - window[0];
function builtIn(startDate: string | undefined, [x, z]: Pt) {
  const written = Number(startDate?.match(/^\d{4}/)?.[0]);
  const [lon, lat] = unproject(x, z);
  const col = Math.floor(((lon - westEdge) / (eastEdge - westEdge)) * wsf.getWidth()) - window[0];
  const row = Math.floor(((northEdge - lat) / (northEdge - southEdge)) * wsf.getHeight()) - window[1];
  const year = written || years[row * yearColumns + col] || 2016;
  return year > 1985 ? year : undefined;
}

// ---------- buildings ----------
const COLOUR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]{3,20})$/i;
const NOT_COLOURS = new Set(['rad', 'yes', 'no', 'glass']);
const colour = (v?: string) => (v && COLOUR.test(v) && !NOT_COLOURS.has(v.toLowerCase()) ? v.toLowerCase() : undefined);
const PUBLIC = /^(school|kindergarten|university|college|hospital|clinic|public|civic|government|hotel|mosque|church|train_station|stadium|office|commercial|retail|store|supermarket|mall|theatre|museum)$/;
const LOW = /^(house|detached|garage|garages|shed|greenhouse|roof|carport|hut|kiosk|service|farm_auxiliary|stable|cabin|terrace)$/;

const name = (t: Record<string, string>) => t['name:ru'] ?? t.name;
function address(t: Record<string, string>) {
  return t['addr:housenumber'] && [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ');
}

function heightOf(t: Record<string, string>, shape: Shape) {
  const levels = Number.parseInt(t['building:levels'] ?? '', 10) || undefined;
  const type = t.building ?? t['building:part'] ?? 'yes';
  const height = metres(t.height ?? t['building:height']);
  // 400 m is above the TV tower; anything higher is a typo.
  if (height && height <= 400) return { height, levels, guess: false };
  if (levels && levels <= 80 && !(LOW.test(type) && levels > 5)) return { height: levels * 3.1 + 0.6, levels, guess: false };
  const area = Math.abs(signedArea(shape.outer));
  let perimeter = 0;
  for (let i = 0; i < shape.outer.length; i++) {
    const [a, b] = [shape.outer[i], shape.outer[(i + 1) % shape.outer.length]];
    perimeter += Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  const depth = (2 * area) / perimeter; // about half the width of a long slab
  let guess = 1;
  if (LOW.test(type)) guess = 1;
  else if (type === 'apartments' || type === 'dormitory') guess = 4;
  else if (type === 'yes' && area > 450 && area < 2500 && depth > 4 && depth < 8) guess = 4; // the usual Tashkent slab block
  else if (PUBLIC.test(type)) guess = area > 300 ? 3 : 1;
  else if (area > 350) guess = 2;
  return { height: guess * 3.1 + 0.6, levels: undefined, guess: true };
}

interface Draft { tags: Record<string, string>; shape: Shape; area: number; centre: Pt; part: boolean }
const read = (file: string) => JSON.parse(readFileSync(new URL(file, CACHE), 'utf8')).elements as Element[];
const places = read('places.json');
const middle = (e: Element): Pt | undefined => {
  if (e.type === 'node') return project(e.lon!, e.lat!);
  const line = e.geometry ?? e.members?.find(m => m.geometry)?.geometry;
  return line && centroid(points(line));
};
function faith(t: Record<string, string>): Building['w'] {
  if (t.religion) return t.religion === 'muslim' ? 'mosque' : t.religion === 'christian' ? 'church' : undefined;
  return t.building === 'mosque' ? 'mosque' : /^(church|cathedral|chapel)$/.test(t.building ?? '') ? 'church' : undefined;
}
const worship = places.filter(e => e.type === 'node' && e.tags?.amenity === 'place_of_worship' && faith(e.tags)).map(e => ({ p: middle(e)!, t: e.tags! }));

const drafts: Draft[] = [];
const sites: Transport['sites'] = [];
const siteCentres: Pt[] = [];
/** Modelled by hand in src/city/landmarks.ts: MDIS, Humo Arena and the shafts of Nest One. Their podium comes from the map. */
const BY_HAND = new Set([2591088, 636288920, 897512593, 1330692191, 1330692192, 1330692193, 1330692194, 1330692195]);
/** Bowls with an opening for the pitch. The colours of the seats are those of the clubs, not checked seat by seat. */
const STADIUMS: Record<number, Omit<Transport['stadiums'][number], 'outer' | 'inner'>> = {
  2413405: { name: 'Milliy', height: 24, seats: ['#2f7d4a', '#eef1ee'] },
  9094093: { name: 'Paxtakor', height: 14, seats: ['#1f5fae', '#f1c232'] },
  6805138: { name: 'Lokomotiv', height: 13, seats: ['#b5342c', '#e9ecec'] },
};
const stadiums: Transport['stadiums'] = [];
for (const e of elements.values()) {
  const tags = e.tags ?? {};
  const part = !!tags['building:part'] && tags['building:part'] !== 'no';
  if (!part && (!tags.building || tags.building === 'no')) continue;
  if (tags.location === 'underground' || Number(tags.layer) < 0) continue;
  if (BY_HAND.has(e.id)) {
    for (const { outer } of shapes(e)) {
      taken.fill(outer);
      buildings.fill(outer);
    }
    continue;
  }
  for (const shape of shapes(e)) {
    const area = Math.abs(signedArea(shape.outer));
    const centre = centroid(shape.outer);
    if (e.type === 'relation' && STADIUMS[e.id] && shape.holes.length) {
      const inner = shape.holes.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));
      stadiums.push({ ...STADIUMS[e.id], outer: shape.outer.flatMap(p => p.map(round)), inner: inner.flatMap(p => p.map(round)) });
      taken.fill(shape.outer);
      buildings.fill(shape.outer);
      continue;
    }
    if (tags.building === 'construction' && area > 60 && inCity(centre)) {
      const floors = Number.parseInt(tags['building:levels'] ?? '', 10) || (tags.construction === 'house' || area < 200 ? 2 : area < 500 ? 7 : 12);
      const ring = signedArea(shape.outer) > 0 ? shape.outer : [...shape.outer].reverse();
      sites.push({ p: ring.flatMap(p => p.map(round)), floors: Math.min(floors, 40), done: null, ...(name(tags) && { n: name(tags) }) });
      siteCentres.push(centre);
      taken.fill(shape.outer);
      continue;
    }
    if (area >= 4 && inCity(centre)) drafts.push({ tags, shape, area, centre, part });
  }
}
// A building drawn in 3D parts is replaced by them, unless the parts cover only a bit of it.
const drawn = new Set<string>();
for (let i = drafts.length - 1; i >= 0; i--) {
  const { centre, area, part } = drafts[i];
  const key = `${centre.map(v => Math.round(v))} ${Math.round(area / 5)} ${part ? i : ''}`; // the same house mapped twice
  if (drawn.has(key)) drafts.splice(i, 1);
  drawn.add(key);
}
// A house drawn inside a taller one only makes their walls flicker.
{
  const byCell = new Map<string, Draft[]>();
  for (const d of drafts) if (!d.part && d.area > 80) byCell.set(cellKey(...d.centre), [...(byCell.get(cellKey(...d.centre)) ?? []), d]);
  for (let i = drafts.length - 1; i >= 0; i--) {
    const d = drafts[i];
    if (d.part) continue;
    const height = heightOf(d.tags, d.shape).height;
    const host = (byCell.get(cellKey(...d.centre)) ?? []).find(o => o !== d && o.area > d.area * 1.05 && Math.abs(o.centre[0] - d.centre[0]) < 200 && Math.abs(o.centre[1] - d.centre[1]) < 200
      && d.shape.outer.every(p => inside(p, o.shape.outer)) && !o.shape.holes.some(h => inside(d.centre, h)) && heightOf(o.tags, o.shape).height >= height - 0.5);
    if (host) drafts.splice(i, 1);
  }
}
const partsByCell = new Map<string, Draft[]>();
for (const d of drafts) {
  if (!d.part) continue;
  const key = cellKey(...d.centre);
  partsByCell.set(key, [...(partsByCell.get(key) ?? []), d]);
}
// Outlines go first: they hand their name and address on to their parts.
drafts.sort((a, b) => Number(a.part) - Number(b.part));
const yards: { ring: Pt[]; blocks: boolean }[] = [];
let buildingCount = 0;
const byYear: Record<number, number> = {};
for (const d of drafts) {
  const { tags, shape } = d;
  taken.fill(shape.outer);
  buildings.fill(shape.outer);
  if (!d.part) {
    buildingCount++;
    const year = Math.min(2016, builtIn(tags.start_date, d.centre) ?? 1985);
    byYear[year] = (byYear[year] ?? 0) + 1;
    const host = worship.find(w => Math.abs(w.p[0] - d.centre[0]) < 80 && Math.abs(w.p[1] - d.centre[1]) < 80 && inside(w.p, shape.outer));
    if (host) d.tags = { religion: host.t.religion, ...tags, name: tags.name ?? host.t.name };
    const [cx, cz] = cellKey(...d.centre).split('_').map(Number);
    let parts: Draft[] = [];
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) parts = parts.concat(partsByCell.get(`${x}_${z}`) ?? []);
    parts = parts.filter(p => inside(p.centre, shape.outer));
    if (parts.reduce((sum, p) => sum + p.area, 0) > d.area * 0.6) {
      for (const p of parts) p.tags = { ...p.tags, name: p.tags.name ?? tags.name, 'name:ru': p.tags['name:ru'] ?? tags['name:ru'] };
      for (const p of parts) for (const k of ['addr:street', 'addr:housenumber']) p.tags[k] ??= tags[k];
      continue;
    }
  }
  draw(d);
}
function draw({ tags, shape, area, centre }: Draft) {
  const type = tags.building ?? tags['building:part'] ?? 'yes';
  const { height, levels, guess } = heightOf(tags, shape);
  const open = /^(roof|carport)$/.test(type) ? Math.max(0, height - 0.6) : 0; // a roof on posts has no walls
  const min = metres(tags.min_height) ?? (Number.parseInt(tags['building:min_level'] ?? '', 10) || 0) * 3.1;
  const bottom = min || open;
  const roof = tags['roof:shape'];
  const rs = /^(dome|onion|round)$/.test(roof ?? '') ? 'dome' : /^(cone|pyramidal)$/.test(roof ?? '') ? 'cone' : undefined;
  const kind = height > 45 ? Kind.tower : PUBLIC.test(type) ? Kind.public : height > 9 || type === 'apartments' ? Kind.block : Kind.house;
  if (kind === Kind.block || (kind === Kind.house && area < 400)) yards.push({ ring: shape.outer, blocks: kind === Kind.block });
  const { cell: target, local } = cell(height >= 14 || area >= 1200 ? 'overview' : 'detail', centre);
  const b: Building = { p: local(shape.outer), h: round(Math.max(height, bottom + 0.5)), k: kind };
  if (shape.holes.length) b.o = shape.holes.map(local);
  if (bottom) b.m = round(bottom);
  if (guess) b.e = 1;
  if (min === 0 && area > 250 && (tags.building === 'university' || tags.building === 'college' || /^(university|college)$/.test(tags.amenity ?? ''))) b.u = 1;
  if (levels) b.l = levels;
  b.y = builtIn(tags.start_date, centre);
  if (bottom === 0 && area > 25) b.w = faith(tags);
  if (name(tags)) b.n = name(tags);
  if (address(tags)) b.a = address(tags);
  b.c = colour(tags['building:colour']);
  b.rc = colour(tags['roof:colour']);
  if (rs) {
    b.rs = rs;
    b.r = round(Math.min(metres(tags['roof:height']) ?? Math.sqrt(area / Math.PI), height - bottom));
  }
  target.buildings.push(b);
}

// ---------- roads, railways, canals ----------
const WIDTH: Record<string, number> = { motorway: 18, trunk: 15, primary: 14, secondary: 11, tertiary: 8.5, unclassified: 6.5, residential: 6.5, living_street: 5, pedestrian: 6, service: 3.6 };
const footways: Pt[][] = [];
const walkways: { line: Pt[]; f: number }[] = [];
const streetTrees: { line: Pt[]; offset: number }[] = [];
const lit: { line: Pt[]; offset: number; oneway: boolean }[] = [];
/** Road direction and width at every road point: crossings are points of the road they cross. */
const raised: { road: Road; line: Pt[]; half: number }[] = [];
const carriageways: { line: Pt[]; half: number; pavement: boolean; oneway: boolean; main: boolean; up: boolean }[] = [];
/** How many roads meet at a point. */
const meetings = new Map<string, number>();
const roadAt = new Map<string, { angle: number; width: number }>();
const degrees = (dx: number, dz: number) => Math.round((Math.atan2(dz, dx) * 180) / Math.PI);
let roadKm = 0;
// Road tunnels here are short underpasses. shortcut: drawn at street level so the road stays whole, model the ramps when heights matter.
const underground = (t: Record<string, string>) => !t.highway && ((t.tunnel && t.tunnel !== 'no') || Number(t.layer) < 0);
const ways: Way[] = [];
for (const e of elements.values()) {
  const t = e.tags ?? {};
  if (e.type !== 'way' || !e.geometry || t.area === 'yes' || !(t.highway || t.railway === 'rail' || t.railway === 'light_rail') || (t.tunnel && t.tunnel !== 'no')) continue;
  const bridge = !!t.bridge && t.bridge !== 'no';
  ways.push({ id: e.id, line: points(e.geometry), minor: !/^(motorway|trunk|primary|secondary|tertiary)/.test(t.highway ?? 'primary'), bridge, layer: Number(t.layer) || (bridge ? 1 : 0), rail: !t.highway });
}
const lifted = liftWays(ways);
/** Heights of all raised road points, for bus routes. */
const heightAt = new Map<string, number>();
for (const { line, y } of lifted.values()) line.forEach((p, i) => y[i] && heightAt.set(p.map(round).join(), y[i]));
const heights = (line: Pt[]) => {
  const y = line.map(p => round(heightAt.get(p.map(round).join()) ?? 0));
  return y.some(v => v > 0) ? { y } : {};
};
for (const e of elements.values()) {
  const t = e.tags ?? {};
  if (e.type !== 'way' || !e.geometry || underground(t)) continue;
  const up = lifted.get(e.id);
  const line = up ? [...up.line] : points(e.geometry);
  if (line.length < 2 || !line.some(inCity)) continue;
  if (t.highway) {
    const link = t.highway.endsWith('_link');
    const type = t.highway.replace('_link', '');
    if (/^(footway|path|steps|cycleway)$/.test(type) && t.area !== 'yes' && (!t.tunnel || t.tunnel === 'no')) {
      const { cell: target, local } = cell('detail', line[0]);
      target.roads.push({ p: local(line), w: round(Math.min(metres(t.width) ?? 2.2, 8)), c: 3, ...heights(line) });
      taken.line(line, 1);
      footways.push(line);
      const steps = type === 'steps';
      const ramp = Object.entries(t).some(([k, v]) => k.startsWith('ramp') && v !== 'no');
      walkways.push({ line, f: (steps ? WALK.steps : 0) | (ramp ? WALK.ramp : 0) | (/^(gravel|dirt|ground|earth|sand|grass|unpaved|pebblestone|mud)$/.test(t.surface ?? '') ? WALK.rough : 0) | (t.wheelchair === 'no' || /^(no|private)$/.test(t.access ?? '') ? WALK.closed : 0) | (t.surface || t.wheelchair ? WALK.known : 0) });
      continue;
    }
    if (!(type in WIDTH) || t.area === 'yes') continue;
    if (type !== 'motorway' && !link && t.foot !== 'no') walkways.push({ line: [...line], f: WALK.road | (/^(gravel|dirt|ground|earth|sand|unpaved)$/.test(t.surface ?? '') ? WALK.rough : 0) | (t.surface ? WALK.known : 0) });
    if (t.oneway === '-1') line.reverse();
    const oneway = /^(yes|-1)$/.test(t.oneway ?? '') || t.junction === 'roundabout' || (type === 'motorway' && t.oneway !== 'no');
    const pavement = !link && /^(primary|secondary|tertiary|unclassified|residential)$/.test(type);
    const lanes = Number.parseInt(t.lanes ?? '', 10);
    const width = metres(t.width) ?? (lanes ? lanes * 3.4 : link ? 7 : WIDTH[type]);
    const main = /^(motorway|trunk|primary|secondary|tertiary)$/.test(type);
    const { cell: target, local } = cell(main ? 'overview' : 'detail', line[0]);
    target.roads.push({ p: local(line), w: round(Math.min(width, 32)), c: main && !link ? 1 : 0, ...(oneway && { o: 1 }), ...(pavement && !up && { s: 1 }), ...heights(line) });
    const road = target.roads.at(-1)!;
    if (road.y) raised.push({ road, line, half: Math.min(width, 32) / 2 });
    line.forEach((p, i) => {
      const ends = i === 0 || i === line.length - 1 ? 1 : 2;
      meetings.set(p.map(round).join(), (meetings.get(p.map(round).join()) ?? 0) + ends);
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      roadAt.set(p.map(round).join(), { angle: degrees(b[0] - a[0], b[1] - a[1]), width: Math.min(width, 32) });
    });
    if (main && !link && !up) lit.push({ line, offset: width / 2 + 0.6, oneway });
    taken.line(line, width / 2 + 0.5);
    carriageways.push({ line, half: Math.min(width, 32) / 2, pavement: pavement && !up, oneway, main: main && !link, up: !!up });
    for (let i = 1; i < line.length; i++) roadKm += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / 1000;
    if (/^(primary|secondary|tertiary|residential)$/.test(type) && !link) streetTrees.push({ line, offset: width / 2 + 3.4 });
  } else if (t.railway === 'rail' || t.railway === 'light_rail') {
    const { cell: target, local } = cell('overview', line[0]);
    target.roads.push({ p: local(line), w: 30, c: 2, ...heights(line) });
    taken.line(line, 3);
  } else if (/^(river|canal|stream)$/.test(t.waterway ?? '')) {
    const width = metres(t.width) ?? { river: 14, canal: 8, stream: 2.5 }[t.waterway]!;
    const { cell: target, local } = cell('overview', line[0]);
    target.waterways.push({ p: local(line), w: round(width) });
    taken.line(line, width / 2);
  }
}

// ---------- water, parks, pitches ----------
const woods: { shape: Shape; spacing: number; park: boolean }[] = [];
for (const e of elements.values()) {
  const t = e.tags ?? {};
  if (e.type === 'node' || t.building) continue;
  const kind: Area['k'] | undefined =
    t.natural === 'water' ? 'water' : t.leisure === 'pitch' ? 'pitch'
    : /^(wood|scrub)$/.test(t.natural ?? '') || /^(park|garden|golf_course)$/.test(t.leisure ?? '') || /^(grass|forest|cemetery|recreation_ground|orchard)$/.test(t.landuse ?? '') ? 'green' : undefined;
  if (!kind) continue;
  for (const shape of shapes(e)) {
    const area = Math.abs(signedArea(shape.outer));
    const centre = centroid(shape.outer);
    if (area < 20 || !inCity(centre)) continue;
    const { cell: target, local } = cell(area > 4000 || kind === 'water' ? 'overview' : 'detail', centre);
    target.areas.push({ p: local(shape.outer), k: kind, ...(kind === 'pitch' && { s: (/soccer|football/.test(t.sport ?? '') ? 'soccer' : /tennis|basketball|volleyball/.exec(t.sport?.replace('table_tennis', '') ?? '')?.[0] ?? 'other') as Sport }), ...(shape.holes.length && { o: shape.holes.map(local) }) });
    if (kind !== 'green') taken.fill(shape.outer);
    else if (t.landuse !== 'recreation_ground') {
      woods.push({ shape, park: /^(park|garden)$/.test(t.leisure ?? ''), spacing: t.natural === 'wood' || t.landuse === 'forest' ? 7 : t.landuse === 'orchard' ? 6 : t.leisure === 'park' ? 10 : 13 });
    }
  }
}

// ---------- junctions of bridges ----------
const SQUARE = 40;
// A parapet must not run across the lanes where a ramp joins, nor a column stand on the road below.
interface Stretch { a: Pt; b: Pt; ha: number; hb: number; half: number; line: Pt[] }
const stretches = new Map<string, Stretch[]>();
for (const { line, half } of carriageways) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [ha, hb] = [a, b].map(p => heightAt.get(p.map(round).join()) ?? 0);
    const stretch = { a, b, ha, hb, half, line };
    for (let x = Math.floor((Math.min(a[0], b[0]) - 20) / SQUARE); x <= Math.floor((Math.max(a[0], b[0]) + 20) / SQUARE); x++) {
      for (let z = Math.floor((Math.min(a[1], b[1]) - 20) / SQUARE); z <= Math.floor((Math.max(a[1], b[1]) + 20) / SQUARE); z++) {
        const list = stretches.get(`${x}_${z}`);
        if (list) list.push(stretch);
        else stretches.set(`${x}_${z}`, [stretch]);
      }
    }
  }
}
/** Is the point on another carriageway whose surface passes the test? */
function onRoad([x, z]: Pt, own: Pt[], margin: number, fits: (height: number) => boolean) {
  return (stretches.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []).some(({ a, b, ha, hb, half, line }) => {
    if (line === own) return false;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1);
    // Not beyond its ends: the next way of the same road starts there.
    return t >= 0 && t <= 1 && Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < half + margin && fits(ha + (hb - ha) * t);
  });
}
for (const { road, line, half } of raised) {
  road.open = line.slice(1).map((b, i) => {
    const a = line[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    let flags = 0;
    for (const t of [0.15, 0.5, 0.85]) {
      const p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const h = ((road.y![i] + (road.y![i + 1] - road.y![i]) * t) / 10);
      for (const [side, flag] of [[-1, 1], [1, 2]]) {
        if (onRoad([p[0] + nx * half * side, p[1] + nz * half * side], line, 0.2, other => Math.abs(other - h) < 1.7)) flags |= flag;
      }
      if ([-0.55, 0, 0.55].some(o => onRoad([p[0] + nx * half * o, p[1] + nz * half * o], line, 1.2, other => other < h - 2.5))) flags |= 4;
    }
    return flags;
  });
}

// ---------- pavements ----------
const PAVEMENT = 2.4;
const segments = new Map<string, [Pt, Pt, number][]>();
for (const { line, half } of carriageways) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if ((heightAt.get(b.map(round).join()) ?? 0) > 2) continue; // passes overhead
    for (let x = Math.floor((Math.min(a[0], b[0]) - 20) / SQUARE); x <= Math.floor((Math.max(a[0], b[0]) + 20) / SQUARE); x++) {
      for (let z = Math.floor((Math.min(a[1], b[1]) - 20) / SQUARE); z <= Math.floor((Math.max(a[1], b[1]) + 20) / SQUARE); z++) {
        const list = segments.get(`${x}_${z}`);
        if (list) list.push([a, b, half]);
        else segments.set(`${x}_${z}`, [[a, b, half]]);
      }
    }
  }
}
const stairs = read('metro.json').filter(e => e.tags?.railway === 'subway_entrance').map(e => project(e.lon!, e.lat!));
/** Is a pavement centred here clear of every carriageway, and of the stairs down to the metro? */
function clear([x, z]: Pt) {
  if (stairs.some(p => Math.hypot(p[0] - x, p[1] - z) < 7.5)) return false;
  for (const [a, b, half] of segments.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []) {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < half + PAVEMENT / 2 - 0.15) return false;
  }
  return true;
}
for (const { line, half, pavement, oneway } of carriageways) {
  if (!pavement) continue;
  for (const side of oneway ? [1] : [1, -1]) {
    const offset = side * (half + PAVEMENT / 2);
    let run: Pt[] = [];
    const finish = () => {
      if (run.length > 1 && Math.hypot(run[0][0] - run.at(-1)![0], run[0][1] - run.at(-1)![1]) > 3 && inCity(run[0])) {
        const kept = simplify(run, 0.08);
        const { cell: target, local } = cell('detail', run[0]);
        target.pavements.push(local(side > 0 ? kept : kept.reverse())); // the road is always on the left
      }
      run = [];
    };
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.1) continue;
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const steps = Math.ceil(length / 2);
      for (let k = 0; k <= steps; k++) {
        const t = (length * k) / steps;
        const p: Pt = [a[0] + ux * t - uz * offset, a[1] + uz * t + ux * offset];
        if (clear(p)) run.push(p);
        else finish();
      }
    }
    finish();
  }
}

// ---------- strips between the directions ----------
for (const { line, half, main, oneway, up } of carriageways) {
  if (!main || !oneway || up || half < 4.5) continue;
  let run: Pt[] = [];
  const finish = () => {
    if (run.length > 6 && inCity(run[0])) {
      const { cell: target, local } = cell('detail', run[0]);
      target.fences.push(local(simplify(run, 0.08)));
    }
    run = [];
  };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.1) continue;
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (let k = 0, steps = Math.ceil(length / 3); k <= steps; k++) {
      const [x, z] = [a[0] + (ux * length * k) / steps, a[1] + (uz * length * k) / steps];
      const left = (out: number): Pt => [x + uz * out, z - ux * out];
      // The other direction must run back beside this one, not too far away.
      const opposite = [6, 9, 12, 16, 20].some(out => (segments.get(`${Math.floor(left(half + out)[0] / SQUARE)}_${Math.floor(left(half + out)[1] / SQUARE)}`) ?? []).some(([c, d, h]) => {
        const [ex, ez] = [d[0] - c[0], d[1] - c[1]];
        const l = Math.hypot(ex, ez) || 1;
        const p = left(half + out);
        const t = ((p[0] - c[0]) * ex + (p[1] - c[1]) * ez) / l ** 2;
        return t >= 0 && t <= 1 && (ex * ux + ez * uz) / l < -0.9 && Math.hypot(p[0] - c[0] - ex * t, p[1] - c[1] - ez * t) < h;
      }));
      if (opposite && clear(left(half + PAVEMENT / 2)) && !junction(left(half + 0.5), ux, uz)) run.push(left(half + 0.45));
      else finish();
    }
  }
  finish();
}

// ---------- lane lines, holes ----------
/** Does another carriageway, going another way, cover this point? */
function junction([x, z]: Pt, dx: number, dz: number) {
  for (const [a, b, half] of segments.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []) {
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(ex, ez) || 1;
    if (half < 2.5 || Math.abs(ex * dx + ez * dz) / length > 0.85) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / length ** 2));
    if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < half + 1.5) return true;
  }
  return false;
}
let holeSeed = 7;
const chance = () => ((holeSeed = (holeSeed * 48271) % 2147483647) / 2147483647);
function hole(p: Pt, angle: number, size: number) {
  const { cell: target, local } = cell('detail', p);
  target.holes.push(...local([p]), angle, round(size));
}
for (const { line, half, oneway, main, up } of carriageways) {
  let run: Pt[] = [];
  const finish = () => {
    if (run.length > 2) {
      const { cell: target, local } = cell('overview', run[0]);
      const kept = up ? run : simplify(run, 0.08);
      target.marks.push({ p: local(kept), w: round(half * 2), ...(oneway && { o: 1 }), ...heights(kept) });
    }
    run = [];
  };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.1) continue;
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    if (up && main) {
      // Keep the points that carry the heights.
      for (const p of [a, b]) {
        if ((heightAt.get(p.map(round).join()) ?? 0) < 2 && junction(p, ux, uz)) finish();
        else if (run.at(-1) !== p) run.push(p);
      }
    } else if (main) {
      const steps = Math.ceil(length / 2.5);
      for (let k = 0; k <= steps; k++) {
        const p: Pt = [a[0] + (ux * length * k) / steps, a[1] + (uz * length * k) / steps];
        if (junction(p, ux, uz)) finish();
        else run.push(p);
      }
    }
    if (half < 2.4 || up) continue;
    // Nobody publishes a register of potholes: these are strewn at random, more of them on small streets.
    for (let t = chance() * 120; t < length; t += (main ? 160 : 55) + chance() * 120) {
      const side = (chance() - 0.5) * 2 * (half - 0.9);
      const p: Pt = [a[0] + ux * t - uz * side, a[1] + uz * t + ux * side];
      if (inCity(p)) hole(p, degrees(ux, uz), chance() < 0.35 ? -0.8 : 0.6 + chance() ** 2 * 1.9);
    }
  }
  finish();
}
// Collapses reported by the press in 2026: Glinka street (gazeta.uz, 3 September), the Temur Malik and
// Buyuk Ipak Yo'li interchange (daryo.uz, 12 March), the road by the Olympic town (upl.uz, 22 April).
const REPORTED: [street: RegExp, near: RegExp | null, size: number][] = [
  [/глинк|glinka/i, null, 7],
  [/темур\w* малик|temur malik|тимур\w* малик/i, /буюк ипак|buyuk ipak/i, 6],
  [/олимпи|olimpi/i, null, 5],
];
for (const [street, near, size] of REPORTED) {
  const all = [...elements.values()].filter(e => e.type === 'way' && e.tags?.highway && e.geometry);
  const named = (pattern: RegExp) => all.filter(e => pattern.test(Object.entries(e.tags!).filter(([k]) => k.startsWith('name')).map(([, v]) => v).join(' ')));
  const lines = named(street).map(e => points(e.geometry!));
  const others = near ? named(near).flatMap(e => points(e.geometry!)) : [];
  const spots = lines.flatMap(l => l.slice(1).map((p, i) => ({ p, angle: degrees(p[0] - l[i][0], p[1] - l[i][1]) })));
  if (!spots.length) {
    console.log('street not found:', String(street));
    continue;
  }
  const from = (p: Pt) => Math.min(...others.map(o => Math.hypot(o[0] - p[0], o[1] - p[1])));
  const best = near && others.length ? spots.reduce((a, b) => (from(b.p) < from(a.p) ? b : a)) : spots[spots.length >> 1];
  hole(best.p, best.angle, size);
  console.log('reported collapse', String(street), best.p.map(Math.round));
}

// ---------- crossings, street lamps ----------
function lamp(p: Pt, angle: number) {
  const { cell: target, local } = cell('detail', p);
  target.lamps.push(...local([p]), angle);
}
for (const e of elements.values()) {
  if (e.type !== 'node' || !e.tags?.highway) continue;
  const p = project(e.lon!, e.lat!);
  if (!inCity(p)) continue;
  const road = roadAt.get(p.map(round).join());
  if (e.tags.highway === 'crossing' && road && e.tags.crossing !== 'unmarked') {
    const { cell: target, local } = cell('detail', p);
    target.crossings.push(...local([p]), road.angle, round(road.width));
  }
}
// Hardly any lamps are mapped, so main roads get one every 35 m, on the right-hand side.
for (const { line, offset, oneway } of lit) {
  let next = 10;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (; next < length; next += 35) {
      for (const side of oneway ? [offset] : [-offset, offset]) {
        const p: Pt = [a[0] + ux * next - uz * side, a[1] + uz * next + ux * side];
        if (inCity(p)) lamp(p, degrees(uz * side, -ux * side));
      }
    }
    next -= length;
  }
}

// ---------- metro, buses, airport ----------
const extra = ['metro.json', 'transport.json'].flatMap(read);
const flat = (line: Pt[]): Points => line.flatMap(p => p.map(round));
const at = (e: Partial<LatLon>) => project(e.lon!, e.lat!);
const route = (e: Element) => joinRoute(e.members!.filter(m => m.type === 'way' && m.geometry && m.role === '').map(m => lifted.get(m.ref)?.line ?? points(m.geometry!)));
const METRO_NAMES: Record<string, string> = { 1: 'Чиланзарская', 2: 'Узбекистанская', 3: 'Юнусабадская', 4: 'Кольцевая' };
const METRO_COLOURS: Record<string, string> = { 1: '#e2352f', 2: '#2f6fe0', 3: '#2fa84f', 4: '#9a45e8' };
const stations = extra.filter(e => e.type === 'node' && e.tags?.station === 'subway').map(e => ({ name: name(e.tags!), p: at(e) }));
const transport: Transport = { metro: [], entrances: [], buses: [], busStops: [], runways: [], rails: [], stock: [], things: {}, signals: [], queues: [], sites, scans: [], stadiums };
const surfaces: { p: Pt[]; w: number }[] = [];
const entrances: Pt[] = [];
for (const e of extra) {
  const t = e.tags ?? {};
  if (t.route === 'subway' && !transport.metro.some(l => l.name === METRO_NAMES[t.ref])) {
    const line = route(e);
    const stops = e.members!.filter(m => m.type === 'node' && m.role.startsWith('stop')).map(m => {
      const p = at(m);
      const nearest = stations.reduce((a, b) => (Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) < Math.hypot(a.p[0] - p[0], a.p[1] - p[1]) ? b : a));
      return [nearest.name, Math.round(p[0]), Math.round(p[1])] as [string, number, number];
    });
    transport.metro.push({ name: METRO_NAMES[t.ref], colour: METRO_COLOURS[t.ref], p: flat(line), stops });
  } else if (t.railway === 'subway_entrance') entrances.push(at(e));
  else if (t.route === 'bus') {
    const line = route(e);
    const stops = e.members!.filter(m => m.type === 'node' && /^(stop|platform)/.test(m.role)).map(at);
    if (line.length > 20) transport.buses.push({ ref: t.ref ?? '', p: flat(line), stops: stops.flatMap(p => p.map(Math.round)), ...heights(line) });
  } else if (t.aeroway === 'runway' || t.aeroway === 'taxiway') {
    const line = points(e.geometry!);
    surfaces.push({ p: line, w: metres(t.width) ?? (t.aeroway === 'runway' ? 45 : 20) });
    // Only the international airport has its runway lengths mapped; the other field is military.
    if (t.length) transport.runways.push([...line[0], ...line.at(-1)!].map(Math.round) as Runway);
  } else if (t.aeroway === 'apron') {
    for (const { outer } of shapes(e)) {
      const { cell: target, local } = cell('overview', centroid(outer));
      target.areas.push({ p: local(outer), k: 'apron' });
      taken.fill(outer);
    }
  }
}
for (const { p, w } of surfaces) {
  const { cell: target, local } = cell('overview', p[0]);
  target.roads.push({ p: local(p), w: round(w), c: 4 });
  taken.line(p, w / 2 + 15);
}
// A stop faces the nearest road point; stops mapped on the road itself are moved to the kerb.
const roadPoints = new Map<string, { p: Pt; angle: number; width: number }[]>();
for (const [k, { angle, width }] of roadAt) {
  const p = k.split(',').map(v => Number(v) / 10) as Pt;
  const square = `${Math.floor(p[0] / 100)}_${Math.floor(p[1] / 100)}`;
  roadPoints.set(square, [...(roadPoints.get(square) ?? []), { p, angle, width }]);
}
// Stairs run along the street, down towards the station.
for (const p of entrances) {
  let road: { p: Pt; angle: number } | undefined;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of roadPoints.get(`${Math.floor(p[0] / 100) + i}_${Math.floor(p[1] / 100) + j}`) ?? []) if (q.width >= 6 && (!road || Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < Math.hypot(road.p[0] - p[0], road.p[1] - p[1]))) road = q;
  const station = stations.reduce((a, b) => (Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) < Math.hypot(a.p[0] - p[0], a.p[1] - p[1]) ? b : a));
  const angle = road?.angle ?? 0;
  const towards = Math.cos((angle * Math.PI) / 180) * (station.p[0] - p[0]) + Math.sin((angle * Math.PI) / 180) * (station.p[1] - p[1]);
  transport.entrances.push(...p.map(v => Math.round(v * 10) / 10), towards < 0 ? angle + 180 : angle);
  taken.line([p, p], 11);
}
for (const e of extra) {
  if (e.tags?.highway !== 'bus_stop') continue;
  const p = at(e);
  let best: { p: Pt; angle: number; width: number } | undefined;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (const r of roadPoints.get(`${Math.floor(p[0] / 100) + i}_${Math.floor(p[1] / 100) + j}`) ?? []) {
        if (r.width >= 6 && (!best || Math.hypot(r.p[0] - p[0], r.p[1] - p[1]) < Math.hypot(best.p[0] - p[0], best.p[1] - p[1]))) best = r;
      }
    }
  }
  if (!best || !inCity(p)) continue;
  const [dx, dz] = [Math.cos((best.angle * Math.PI) / 180), Math.sin((best.angle * Math.PI) / 180)];
  const across = (p[0] - best.p[0]) * -dz + (p[1] - best.p[1]) * dx; // metres to the right of the road
  const side = across < -0.5 ? -1 : 1;
  const push = Math.max(0, best.width / 2 + 1.9 - Math.abs(across)) * side;
  const spot: Pt = [p[0] - dz * push, p[1] + dx * push];
  transport.busStops.push(...spot.map(Math.round), degrees(dz * side, -dx * side));
  taken.line([spot, spot], 3);
}

// ---------- trains ----------
{
  interface Rail { line: Pt[]; yard: boolean; length: number }
  const rails: Rail[] = [];
  for (const e of elements.values()) {
    const t = e.tags ?? {};
    if (e.type !== 'way' || t.railway !== 'rail' || !e.geometry || underground(t)) continue;
    const line = lifted.get(e.id)?.line ?? points(e.geometry);
    rails.push({ line, yard: !!t.service, length: line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0) });
  }
  const at = new Map<string, Rail[]>();
  const key = (p: Pt) => p.map(round).join();
  for (const r of rails) for (const p of [r.line[0], r.line.at(-1)!]) at.set(key(p), [...(at.get(key(p)) ?? []), r]);
  // A main line is put together from many ways: at each end go on along the straightest one.
  const used = new Set<Rail>();
  const extend = (line: Pt[]) => {
    for (;;) {
      const [a, b] = [line.at(-2)!, line.at(-1)!];
      let best: { rail: Rail; line: Pt[]; turn: number } | undefined;
      for (const rail of at.get(key(b)) ?? []) {
        if (used.has(rail)) continue;
        const next = key(rail.line[0]) === key(b) ? rail.line : [...rail.line].reverse();
        const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], next[1][0] - b[0], next[1][1] - b[1]];
        const turn = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1) - (rail.yard ? 0.05 : 0);
        if (turn > 0.85 && (!best || turn > best.turn)) best = { rail, line: next, turn };
      }
      if (!best) return line;
      used.add(best.rail);
      line.push(...best.line.slice(1));
    }
  };
  for (const rail of rails.filter(r => !r.yard).sort((a, b) => b.length - a.length)) {
    if (used.has(rail)) continue;
    used.add(rail);
    const route = extend(extend([...rail.line]).reverse());
    const length = route.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0), 0);
    if (length > 5000) transport.rails.push({ p: flat(route), ...heights(route) });
  }
  const passenger = [...elements.values()].filter(e => e.tags?.railway === 'station' && e.tags.station !== 'subway').map(e => middle(e)).filter(p => !!p);
  // Trains stand on sidings: coaches by the passenger stations, wagons elsewhere.
  for (const { line, yard, length } of rails) {
    if (!yard || length < 110 || random() > 0.5) continue;
    const coaches = passenger.some(p => Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) < 900) && random() < 0.7;
    const kind = coaches ? 1 : 2 + Math.floor(random() * 3);
    const [size, count] = [coaches ? 25.5 : 14.6, 3 + Math.floor(random() * 14)];
    let next = 22;
    let placed = 0;
    let walked = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next < walked + step && next < length - 22 && placed < count; next += placed ? size : (size + 19) / 2, placed++) {
        const t = (next - walked) / step;
        transport.stock.push(...[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(v => Math.round(v * 10) / 10), degrees(b[0] - a[0], b[1] - a[1]), placed ? kind : 0);
      }
      walked += step;
    }
  }
  console.log(`${transport.rails.length} main lines, ${transport.stock.length / 4} carriages standing`);
}

// ---------- traffic lights ----------
for (const e of read('signals.json')) {
  const p = at(e);
  const key = p.map(round).join();
  const road = roadAt.get(key);
  if (road && inCity(p)) transport.signals.push(...p.map(v => Math.round(v * 10) / 10), road.angle, round(road.width), (meetings.get(key) ?? 0) > 2 ? 1 : 0);
}

// ---------- monuments, squares, park furniture ----------
function thing(kind: Thing, p: Pt, angle: number, size: number) {
  if (!inCity(p)) return;
  (transport.things[kind] ??= []).push(...p.map(v => Math.round(v * 10) / 10), angle, round(size));
  taken.line([p, p], Math.max(1.5, size / 2));
}
/** Direction towards the nearest path, so that statues and benches face people. */
const pathPoints = new Map<string, Pt[]>();
for (const line of [...footways, ...carriageways.map(c => c.line)]) {
  for (const p of line) {
    const k = `${Math.floor(p[0] / 50)}_${Math.floor(p[1] / 50)}`;
    const list = pathPoints.get(k);
    if (list) list.push(p);
    else pathPoints.set(k, [p]);
  }
}
function facing(p: Pt) {
  let best: Pt | undefined;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of pathPoints.get(`${Math.floor(p[0] / 50) + i}_${Math.floor(p[1] / 50) + j}`) ?? []) if (!best || Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1])) best = q;
  return best ? degrees(best[0] - p[0], best[1] - p[1]) : 90;
}
// ---------- construction register ----------
// The register gives a point and a list of blocks. If the map has an unfinished outline there, that one is used; otherwise the
// blocks are laid out on free ground around the point, as ordinary 32 x 15 m sections.
const cards: SiteCard[] = JSON.parse(readFileSync(new URL('sites.json', OUT), 'utf8')); // kept up to date by update-sites.ts
const siteMeta = JSON.parse(readFileSync(new URL('sites-meta.json', OUT), 'utf8'));
{
  const today = Date.now();
  const used = new Set<number>();
  for (const [number, card] of cards.entries()) {
    const p: Pt = [card.x, card.z];
    if (card.status === 'finished') continue;
    const start = card.start ? Date.parse(card.start) : NaN;
    const end = card.deadline ? Date.parse(card.deadline) : NaN;
    const done = end > start ? Math.max(0.12, Math.min(0.95, (today - start) / (end - start))) : 0.5;
    const floors = card.blocks;
    const left = [...floors];
    sites.forEach((s, i) => {
      if (used.has(i) || !left.length || i >= siteCentres.length || Math.hypot(siteCentres[i][0] - p[0], siteCentres[i][1] - p[1]) > 70) return;
      used.add(i);
      Object.assign(s, { floors: Math.min(60, left.shift()!), done, s: number });
    });
    const angle = ((facing(p) + 90) * Math.PI) / 180;
    const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
    // Rings of places around the point, nearest first.
    const places: Pt[] = [];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) places.push([i * 42, j * 34]);
    places.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const [a, b] of places) {
      if (!left.length || cards.length === 0) break;
      const c: Pt = [p[0] + ux * a - uz * b, p[1] + uz * a + ux * b];
      const corner = (u: number, v: number): Pt => [c[0] + ux * u - uz * v, c[1] + uz * u + ux * v];
      const ring = [corner(-16, -7.5), corner(16, -7.5), corner(16, 7.5), corner(-16, 7.5)];
      const free = [-18, -9, 0, 9, 18].every(u => [-9.5, 0, 9.5].every(v => !taken.taken(...corner(u, v))));
      if (!free) continue;
      sites.push({ p: ring.flatMap(q => q.map(round)), floors: Math.min(60, left.shift()!), done, s: number });
      taken.fill([corner(-19, -10.5), corner(19, -10.5), corner(19, 10.5), corner(-19, 10.5)]);
    }
  }
  const shown = new Set(sites.map(s => s.s));
  console.log(`${cards.length} sites in the register, ${[...cards.keys()].filter(i => shown.has(i)).length} have room to be drawn, ${sites.length} blocks`);
}

const hasBuilding = (t: Record<string, string>) => !!t.building || !!t['building:part'];
for (const e of places) {
  const t = e.tags ?? {};
  const p = middle(e);
  if (!p || hasBuilding(t)) continue;
  const full = `${t.name ?? ''} ${t['name:ru'] ?? ''}`;
  const kind = t.memorial ?? t.artwork_type ?? '';
  const height = metres(t.height);
  if (t.wikidata === 'Q21661009') {
    // Amir Temur Square. The map does not say where the rider looks: west, away from Hotel Uzbekistan, is an assumption.
    transport.scans.push({ model: 'timur', x: p[0], z: p[1], angle: 180 });
    taken.line([p, p], 30); // keep the view of it open
    continue;
  }
  if (t.amenity === 'bench') thing('bench', p, t.direction && Number(t.direction) >= 0 ? Number(t.direction) - 90 : facing(p), 1);
  else if (t.amenity === 'fountain') thing('fountain', p, 0, e.geometry ? Math.min(30, Math.sqrt(Math.abs(signedArea(points(e.geometry))))) : 5);
  else if (t.leisure === 'playground') thing('playground', p, facing(p), 8);
  else if (/мозаик|mosaic|mural|graffiti|relief/.test(kind)) continue; // on walls
  else if (t.historic === 'locomotive' || /паровоз|тепловоз/i.test(full)) thing('locomotive', p, facing(p) + 90, 12);
  else if (/самол[её]т|миг-|су-\d|ил-\d|як-\d|вертол|✈/i.test(full) || kind === 'aircraft') thing('plane', p, facing(p), 14);
  else if (/^танк|артиллер/i.test(full.trim())) thing('tank', p, facing(p), 7);
  else if (/вечный огонь/i.test(full)) thing('flame', p, 0, 3);
  else if (/(амир|темур|тимур).*(темур|тимур)|^бабур/i.test(full.trim()) && /statue|monument/.test(`${kind} ${t.historic}`)) thing('rider', p, facing(p), height ?? 8);
  else if (kind === 'statue' || t.historic === 'statue') thing('statue', p, facing(p), height ?? 5);
  else if (kind === 'bust') thing('bust', p, facing(p), height ?? 2.6);
  else if (kind === 'plaque' || kind === 'war_memorial' || kind === 'stele') thing('stele', p, facing(p), height ?? 2.2);
  else if (t.tourism === 'artwork') thing('sculpture', p, facing(p), height ?? 3.5);
  else if (/^(monument|memorial)$/.test(t.historic ?? '')) thing(/памяти|погибш|войн|героя/i.test(full) ? 'obelisk' : t.historic === 'monument' ? 'statue' : 'stele', p, facing(p), height ?? (t.historic === 'monument' ? 6 : 2.6));
}
for (const e of read('fun.json')) {
  const t = e.tags ?? {};
  const p = middle(e);
  if (!p) continue;
  const width = e.geometry ? Math.sqrt(Math.abs(signedArea(points(e.geometry)))) : 0;
  if (/^(billboard|screen|poster_box|column)$/.test(t.advertising ?? '')) thing('billboard', p, facing(p), 6);
  else if (/big_wheel|ferris/.test(t.attraction ?? '')) thing('wheel', p, facing(p), metres(t.height) ?? 40);
  else if (/carousel|swing/.test(t.attraction ?? '')) thing('carousel', p, 0, Math.max(9, Math.min(18, width || 11)));
  else if (t.attraction && !/animal|water_slide|train|maze/.test(t.attraction)) thing('ride', p, facing(p), Math.max(8, Math.min(20, width || 11)));
}
// Few billboards are mapped: main roads get one every 420 m on the right-hand verge.
for (const { line, offset } of lit) {
  let next = 210;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (; next < length; next += 420) {
      const out = offset + 5.5;
      const p: Pt = [a[0] + ux * next - uz * out, a[1] + uz * next + ux * out];
      if (!taken.taken(...p)) thing('billboard', p, degrees(-ux, -uz), 6);
    }
    next -= length;
  }
}
// Hospitals, police and fire stations: a sign at the side of the building that faces the street.
for (const e of elements.values()) {
  const kind = ({ hospital: 'hospital', clinic: 'hospital', police: 'police', fire_station: 'fire' } as Record<string, Thing>)[e.tags?.amenity ?? ''];
  const p = kind && middle(e);
  if (!p || !inCity(p)) continue;
  const angle = facing(p);
  const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  let out = 0;
  while (out < 60 && taken.taken(p[0] + dx * out, p[1] + dz * out)) out += 2;
  if (out < 60) thing(kind, [p[0] + dx * (out + 1), p[1] + dz * (out + 1)], angle, 10);
}
let stationCount = 0;
for (const e of elements.values()) {
  if (e.tags?.amenity !== 'fuel') continue;
  const p = middle(e);
  if (!p || !inCity(p)) continue;
  stationCount++;
  let road: { p: Pt; angle: number } | undefined;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of roadPoints.get(`${Math.floor(p[0] / 100) + i}_${Math.floor(p[1] / 100) + j}`) ?? []) if (!road || Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < Math.hypot(road.p[0] - p[0], road.p[1] - p[1])) road = q;
  const angle = road?.angle ?? 0;
  const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  // The queue stands along the road behind the pumps, as far as the yard is free.
  const queues = [3.4, -3.4].map(side => {
    let length = 0;
    while (length < 9 && [0, 3].every(half => !taken.taken(p[0] - dx * (9 + length * 6.2 + half) - dz * side, p[1] - dz * (9 + length * 6.2 + half) + dx * side))) length++;
    return { side, length };
  }).sort((a, b) => b.length - a.length);
  const { side, length } = queues[0];
  transport.queues.push(Math.round((p[0] - dz * side) * 10) / 10, Math.round((p[1] + dx * side) * 10) / 10, angle, length);
  thing(taken.taken(...p) ? 'pumps' : 'fuel', p, angle, 10);
}
for (const e of places) {
  const t = e.tags ?? {};
  if (/^(pedestrian|footway)$/.test(t.highway ?? '') && t.area === 'yes') {
    for (const { outer, holes } of shapes(e)) {
      if (!inCity(centroid(outer))) continue;
      const { cell: target, local } = cell('overview', centroid(outer));
      target.areas.push({ p: local(outer), k: 'plaza', ...(holes.length && { o: holes.map(local) }) });
      taken.fill(outer);
    }
  }
}

// ---------- trees ----------
// Mapped trees stand exactly where they are. The rest is planted: real parks, gardens and streets,
// invented positions, never on a building, a road or water.
let trees = 0;
let mappedTrees = 0;
function plant(p: Pt) {
  const { cell: target, local } = cell('detail', p);
  target.trees.push(...local([p]));
  taken.line([p, p], 2);
  trees++;
}
for (const e of elements.values()) {
  if (e.type !== 'node' || e.tags?.natural !== 'tree') continue;
  const p = project(e.lon!, e.lat!);
  if (!inCity(p)) continue;
  plant(p);
  mappedTrees++;
}
for (const e of places) {
  if (e.tags?.natural !== 'tree_row' || !e.geometry) continue;
  const line = points(e.geometry);
  let next = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next < length; next += 6) {
      const p: Pt = [a[0] + ((b[0] - a[0]) * next) / length, a[1] + ((b[1] - a[1]) * next) / length];
      if (inCity(p)) plant(p);
    }
    next -= length;
  }
}
// Park paths get what park paths have: a bench, then a lamp, and so on.
const parks = new Occupancy(low, high);
for (const { shape, park } of woods) if (park) parks.fill(shape.outer);
for (const line of footways) {
  let next = 8;
  let turn = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (; next < length; next += 16) {
      const side = turn++ % 4 < 2 ? 2.1 : -2.1;
      const p: Pt = [a[0] + ux * next - uz * side, a[1] + uz * next + ux * side];
      if (!parks.taken(...p) || !inCity(p)) continue;
      const angle = degrees(uz * side, -ux * side);
      if (turn % 2) thing('bench', p, angle, 1);
      else lamp(p, angle);
    }
    next -= length;
  }
}
for (const { shape: { outer, holes }, spacing } of woods) {
  const xs = outer.map(p => p[0]);
  const zs = outer.map(p => p[1]);
  const [x1, z1] = [xs.reduce((a, b) => Math.max(a, b)), zs.reduce((a, b) => Math.max(a, b))];
  for (let x = xs.reduce((a, b) => Math.min(a, b)); x < x1; x += spacing) {
    for (let z = zs.reduce((a, b) => Math.min(a, b)); z < z1; z += spacing) {
      const p: Pt = [x + random() * spacing, z + random() * spacing];
      if (!taken.taken(...p) && inside(p, outer) && !holes.some(h => inside(p, h))) plant(p);
    }
  }
}
for (const { line, offset } of streetTrees) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (let t = 5; t < length; t += 11) {
      for (const side of [-offset, offset]) {
        const p: Pt = [a[0] + ux * t - uz * side, a[1] + uz * t + ux * side];
        if (!taken.taken(...p)) plant(p);
      }
    }
  }
}

// Cars left at the side of yards and lanes. They come before the yard trees, which grow around them.
for (const { line, half, main, up } of carriageways) {
  if (main || up || half < 1.7 || half > 3.6) continue;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (let t = 6; t < length - 5; t += 6.5) {
      if (random() > 0.3) continue;
      const side = random() < 0.5 ? 1 : -1;
      const out = side * (half + 1.6);
      const p: Pt = [a[0] + ux * t - uz * out, a[1] + uz * t + ux * out];
      const [q, r]: [Pt, Pt] = [[p[0] + ux * 2.4 - uz * side, p[1] + uz * 2.4 + ux * side], [p[0] - ux * 2.4 - uz * side, p[1] - uz * 2.4 + ux * side]];
      if (!inCity(p) || buildings.taken(...q) || buildings.taken(...r) || !clear(p)) continue;
      const { cell: target, local } = cell('detail', p);
      target.parked.push(...local([p]), degrees(ux * side, uz * side));
      taken.line([q, r], 1);
    }
  }
}
// Yards: rows along apartment blocks, a tree or two beside a house.
for (const { ring, blocks } of yards) {
  const outward = signedArea(ring) > 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 7 || (!blocks && random() > 0.22)) continue;
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (let t = blocks ? 4 : length / 2; t < length; t += 8 + random() * 5) {
      const out = (blocks ? 5.5 + random() * 3 : 4) * outward;
      const p: Pt = [a[0] + ux * t + uz * out, a[1] + uz * t - ux * out];
      if (!taken.taken(...p)) plant(p);
    }
  }
}

// Everything still empty between the houses: gardens, bushes, self-sown trees.
{
  const built = new Map<string, number>();
  for (const { ring, blocks } of yards) for (const p of ring) {
    const k = `${Math.floor(p[0] / 30)}_${Math.floor(p[1] / 30)}`;
    built.set(k, Math.max(built.get(k) ?? 0, blocks ? 2 : 1));
  }
  for (const [k, kind] of built) {
    const [gx, gz] = k.split('_').map(Number);
    for (let i = 0; i < (kind === 2 ? 9 : 4); i++) {
      const p: Pt = [(gx + random()) * 30, (gz + random()) * 30];
      if (inCity(p) && !taken.taken(...p) && !taken.taken(p[0] + 2, p[1]) && !taken.taken(p[0], p[1] + 2)) plant(p);
    }
  }
}

// ---------- paths for people ----------
// Cut at every point that two paths share, so that a route can turn there.
const walk: WalkEdge[] = [];
{
  const shared = new Map<string, number>();
  for (const { line } of walkways) for (const p of line) shared.set(p.map(round).join(), (shared.get(p.map(round).join()) ?? 0) + 1);
  for (const { line, f } of walkways) {
    let piece = [line[0]];
    for (const p of line.slice(1)) {
      piece.push(p);
      if (p !== line.at(-1) && shared.get(p.map(round).join())! < 2) continue;
      if (piece.some(inCity)) walk.push({ p: [piece[0], ...simplify(piece, 0.3).slice(1, -1), p].flatMap(q => q.map(round)), f });
      piece = [p];
    }
  }
}

// ---------- addresses ----------
const addresses: Addresses = {};
for (const e of elements.values()) {
  const t = e.tags;
  if (!t?.['addr:street'] || !t['addr:housenumber']) continue;
  const p = middle(e);
  if (p && inCity(p)) (addresses[t['addr:street'].trim()] ??= []).push([t['addr:housenumber'].trim(), Math.round(p[0]), Math.round(p[1])]);
}

// ---------- search ----------
const named: SearchEntry[] = [];
const seen = new Set<string>();
for (const e of [...elements.values(), ...places]) {
  const t = e.tags ?? {};
  if (!t.name || t.landuse || t.waterway || t.railway === 'rail') continue;
  let p: Pt;
  if (e.type === 'node') p = project(e.lon!, e.lat!);
  else {
    const line = e.geometry ?? e.members?.find(m => m.geometry)?.geometry;
    if (!line) continue;
    p = t.highway ? points(line)[line.length >> 1] : centroid(points(line));
  }
  if (!inCity(p)) continue;
  const title = name(t);
  // One street is many ways, one metro station many nodes: keep one entry per name and square kilometre.
  const key = `${title}|${t.highway ? '' : cellKey(...p)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const alt = [...new Set([t.name, t['name:uz'], t['name:en']])].filter(n => n && n !== title).join(' ');
  named.push([title, Math.round(p[0]), Math.round(p[1]), ...(alt ? [alt] : [])] as SearchEntry);
}

// ---------- write ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let bytes = 0;
const write = (file: string, data: unknown) => {
  const text = JSON.stringify(data);
  bytes += text.length;
  writeFileSync(new URL(file, OUT), text);
};
const index: CityIndex = {
  cells: [...cells.detail.keys()],
  years: byYear,
  stats: { buildings: buildingCount, trees, mappedTrees, roadKm: Math.round(roadKm), date: new Date().toISOString().slice(0, 10) },
};
write('index.json', index);
write('overview.json', Object.fromEntries(cells.overview));
write('search.json', named);
write('transport.json', transport);
write('sites.json', cards);
write('sites-meta.json', siteMeta);
write('addresses.json', addresses);
write('walk.json', walk);
console.log(Object.entries(transport.things).map(([k, v]) => `${k} ${v.length / 4}`).join(', '), `, ${transport.signals.length / 5} signals, ${stationCount} filling stations`);
console.log(transport.metro.map(l => `${l.name}: ${l.stops.length} stations, ${l.p.length / 2} points`), `${transport.buses.length} bus routes, ${transport.busStops.length / 3} stops, ${transport.runways.length} runways`);
for (const [key, data] of cells.detail) write(`${key}.json`, data);
console.log(`${lifted.size} ways lifted for bridges`);
console.log(index.stats, `${index.cells.length} cells, ${named.length} names, ${(bytes / 1e6).toFixed(1)} MB`);
