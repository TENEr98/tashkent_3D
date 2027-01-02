// Turns data-cache/ (raw OpenStreetMap) into frontend/public/city/, the compact model the browser loads:
//   overview.json  big buildings, main roads, water and parks of the whole city, by cell
//   marks.json     lane lines of the main roads, by cell
//   <x>_<z>.json   everything else in one 1 km cell, loaded when the camera is near
//   transport.json metro, buses, stops, runways
//   index.json     which cells exist, and totals;  search.json  named places
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fromArrayBuffer } from 'geotiff';
import { type Addresses, type Area, type Building, type Cell, cellKey, cellOrigin, type CityIndex, Kind, type Points, type Road, type Runway, type SearchEntry, type SignKind, SIGNS, type SiteCard, type Sport, type Thing, type Transport, WALK, type WalkEdge } from '../../engine/types.ts';
import { fountains } from './fountains.ts';
import { writeRegions } from './regions.ts';
import { COVERED, liftWays, type Way } from './heights.ts';
import { approaches, type Approach, type Carriageway, clip, type Clipped, laneArrows, narrowed, Roads, walk as along } from './roads.ts';
import { crossingsOf, greens, type Leg } from './lights.ts';
import { bend as curve } from '../../engine/ground/geometry.ts';
import { ARROW, laneCount } from '../../engine/traffic/lanes.ts';
import { aloft, type Hall, hallIn, HEIGHT, type Track } from './metro.ts';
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
const OUT = new URL('../../frontend/public/city/', import.meta.url);

const elements = new Map<string, Element>();
const files = readdirSync(CACHE).filter(f => /^\d_\d(\.street)?\.json$/.test(f));
if (files.length !== 32) throw new Error(`data-cache has ${files.length} of 32 files, run "npm run city:fetch" first`);
for (const file of files) {
  for (const e of JSON.parse(readFileSync(new URL(file, CACHE), 'utf8')).elements as Element[]) elements.set(`${e.type}${e.id}`, e);
}

const points = (line: LatLon[]) => line.map(p => project(p.lon, p.lat));
const round = (n: number) => Math.round(n * 10);
/** Heights are finer than places: a slope must not go up in steps. */
const level = (n: number) => Math.round(n * 100) / 10;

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
/** Modelled by hand in frontend/tashkent/landmarks/arenas.ts: MDIS, Humo Arena and the shafts of Nest One. Their podium comes from the map. */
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
/** Stations the map has no point of its own for: without one, Sergeli would take the name of its neighbour. */
const UNMAPPED: Element[] = [{ type: 'node', id: 0, lat: 41.2207, lon: 69.2088, tags: { station: 'subway', name: 'Sergeli', 'name:ru': 'Сергели' } }];
const extra = [...['metro.json', 'transport.json'].flatMap(read), ...UNMAPPED];
const METRO_NAMES: Record<string, string> = { 1: 'Чиланзарская', 2: 'Узбекистанская', 3: 'Юнусабадская', 4: 'Кольцевая' };
/** What the map says of the metro at a point of its track. */
const trackAt = new Map<string, Track>();
for (const e of elements.values()) {
  if (e.type !== 'way' || e.tags?.railway !== 'subway' || !e.geometry) continue;
  const kind: Track = e.tags.tunnel === 'yes' ? 'tunnel' : e.tags.bridge === 'yes' ? 'bridge' : 'ground';
  for (const q of points(e.geometry)) {
    const k = String(q.map(round));
    // Where two pieces meet the tunnel wins over the bridge, and both over open ground.
    if (kind === 'tunnel' || !trackAt.has(k) || (kind === 'bridge' && trackAt.get(k) === 'ground')) trackAt.set(k, kind);
  }
}
const subway = new Map<string, { line: Pt[]; raised: ReturnType<typeof aloft> }>();
for (const { tags: t = {}, members = [] } of extra) {
  const line = t.route === 'subway' && METRO_NAMES[t.ref];
  if (!line || subway.has(line)) continue;
  const track = joinRoute(members.filter(m => m.type === 'way' && m.geometry && m.role === '').map(m => points(m.geometry!)));
  subway.set(line, { line: track, raised: aloft(track, track.map(q => trackAt.get(String(q.map(round))) ?? 'ground')) });
}
const viaducts = [...subway.values()].flatMap(l => l.raised);
const halls: Hall[] = [];
// Outlines go first: they hand their name and address on to their parts.
drafts.sort((a, b) => Number(a.part) - Number(b.part));
const yards: { ring: Pt[]; blocks: boolean }[] = [];
let buildingCount = 0;
const byYear: Record<number, number> = {};
for (const d of drafts) {
  const { tags, shape } = d;
  taken.fill(shape.outer);
  // A station on the viaduct is built by the browser. Here it only keeps its place in line, or chance would fall differently in the whole city.
  const hall = d.part ? null : hallIn(shape.outer, viaducts);
  if (hall) halls.push(hall);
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
  draw(d, !!hall);
}
function draw({ tags, shape, area, centre }: Draft, unseen = false) {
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
  if (!unseen) target.buildings.push(b);
}

// ---------- roads, railways, canals ----------
const WIDTH: Record<string, number> = { motorway: 18, trunk: 15, primary: 14, secondary: 11, tertiary: 8.5, unclassified: 6.5, residential: 6.5, living_street: 5, pedestrian: 6, service: 3.6 };
const footways: Pt[][] = [];
const walkways: { line: Pt[]; f: number }[] = [];
const streetTrees: { line: Pt[]; offset: number }[] = [];
const lit: { line: Pt[]; offset: number; oneway: boolean; /** Metres above the ground, where some of it is raised or sunk. */ y?: number[]; /** No billboards beside it. */ bare: boolean }[] = [];
/** Road direction and width at every road point: crossings are points of the road they cross. */
const raised: { road: Road; street: Street }[] = [];
const footbridges: { road: Road; line: Pt[] }[] = [];
interface Street extends Carriageway { /** Its line on the map, along which chance deals; none for roads raised from the start. */ dealt?: Pt[]; pavement: boolean; up: boolean; type: string; link: boolean; bridge: boolean; tags: Record<string, string>; reversed: boolean }
const carriageways: Street[] = [];
const railAt = new Map<string, number>();
/** How many roads meet at a point. */
const meetings = new Map<string, number>();
const roadAt = new Map<string, { angle: number; width: number; road: Street }>();
const degrees = (dx: number, dz: number) => Math.round((Math.atan2(dz, dx) * 180) / Math.PI);
let roadKm = 0;
const MAIN = /^(motorway|trunk|primary|secondary|tertiary)$/;
const RANK: Record<string, number> = { motorway: 6, trunk: 6, primary: 5, secondary: 4, tertiary: 3 };
const kindOf = (t: Record<string, string>) => (t.highway ?? '').replace('_link', '');
/** Underpasses for cars; passages through buildings and culverts stay level. */
const underpass = (t: Record<string, string>) => (t.tunnel === 'yes' ? MAIN.test(kindOf(t)) || t.highway === 'unclassified' : !t.tunnel && !t.bridge && /^(trunk|primary|secondary)$/.test(kindOf(t))) && Number(t.layer) < 0;
function widthOf(t: Record<string, string>) {
  const lanes = Number.parseInt(t.lanes ?? '', 10);
  return Math.min(32, metres(t.width) ?? (lanes ? lanes * 3.4 : t.highway?.endsWith('_link') ? 7 : WIDTH[kindOf(t)]));
}
/**
 * Ways raised or levelled when the heights were corrected, after the city had been furnished. Chance goes along the roads in turn and passes
 * over the raised ones: these keep the place in line they had, or every pothole, parked car and yard tree of the city would move.
 */
const CORRECTED = new Set([
  31960687, 108212707, 132792429, 140908739, 141625274, 150333478, 150333480, 150333481, 150333482, 150333483, 150939434, 151342938, 166001574, 170842069, 171032476,
  171032482, 178305045, 178355385, 179393389, 180801749, 199296757, 240143211, 275187154, 352884484, 423325839, 440550980, 448811595, 537225954, 619134812, 619139637,
  619139638, 628661500, 732174078, 776717904, 777224755, 780556234, 784774992, 942454614, 1015320175, 1068267764, 1225800395, 1264115644, 1308436537, 1355297786,
  1381869688, 1381869689, 1381869691, 1381869692, 1383513880, 1418239966, 1453950795, 1456778058, 1462649975, 1476301304, 1476565488, 1477323319, 1501132692, 1501677699,
]);
const underground = (t: Record<string, string>) => !t.highway && ((t.tunnel && t.tunnel !== 'no') || Number(t.layer) < 0);
const ways: Way[] = [];
for (const e of elements.values()) {
  const t = e.tags ?? {};
  if (e.type !== 'way' || !e.geometry || t.area === 'yes' || !(t.highway || t.railway === 'rail' || t.railway === 'light_rail') || (t.tunnel && t.tunnel !== 'no' && !underpass(t))) continue;
  const bridge = !!t.bridge && t.bridge !== 'no';
  ways.push({ id: e.id, line: points(e.geometry), minor: !!t.highway && !MAIN.test(kindOf(t)), steps: t.highway === 'steps', service: t.highway === 'service', bridge, layer: Number(t.layer) || (bridge ? 1 : 0), rail: !t.highway, ...(kindOf(t) in WIDTH && { half: widthOf(t) / 2, link: t.highway.endsWith('_link'), tunnel: underpass(t), cutting: underpass(t) && t.tunnel !== 'yes' }) });
}
// Of a road in a cutting often only one direction carries the tag "layer -1"; the other lies as deep.
for (const cut of ways.filter(w => w.cutting)) {
  const named = elements.get(`way${cut.id}`)!.tags!.name;
  const [a, b] = [cut.line[0], cut.line.at(-1)!];
  const middle: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (const twin of ways) {
    if (twin.tunnel || twin.bridge || twin.layer || !twin.half || !named || elements.get(`way${twin.id}`)!.tags!.name !== named) continue;
    const beside = twin.line.slice(1).some((q, i) => {
      const p = twin.line[i];
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      const t = ((middle[0] - p[0]) * dx + (middle[1] - p[1]) * dz) / (dx * dx + dz * dz || 1);
      return t > 0 && t < 1 && Math.hypot(middle[0] - p[0] - dx * t, middle[1] - p[1] - dz * t) < 30;
    });
    if (beside) Object.assign(twin, { tunnel: true, cutting: true, layer: -1 });
  }
}
/** Widths of roads that the map leaves less room than their lanes need, by way. */
const tight = new Map<number, number>();
{
  const both = ways.filter(w => w.half).map(way => {
    const t = elements.get(`way${way.id}`)!.tags!;
    const line = t.oneway === '-1' ? [...way.line].reverse() : way.line;
    return { way, line, y: line.map(() => way.layer * 6), half: way.half!, oneway: /^(yes|-1)$/.test(t.oneway ?? ''), rank: 0, main: MAIN.test(kindOf(t)), ring: t.junction === 'roundabout' };
  });
  for (const [road, width] of narrowed(both)) {
    const { way } = road as (typeof both)[number];
    way.half = width / 2;
    tight.set(way.id, width);
  }
  console.log(`${tight.size} carriageways narrowed to fit side by side`);
}
const lifted = liftWays(ways);
/** Heights of all raised road points, for bus routes. */
const heightAt = new Map<string, number>();
for (const { line, y } of lifted.values()) line.forEach((p, i) => y[i] && heightAt.set(p.map(round).join(), y[i]));
const heights = (line: Pt[]) => {
  const y = line.map(p => level(heightAt.get(p.map(round).join()) ?? 0));
  return y.some(v => v) ? { y } : {};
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
      target.roads.push({ p: local(line), w: round(Math.min(metres(t.width) ?? 2.2, 8)), c: 3, ...(up && heights(line)) });
      if (target.roads.at(-1)!.y) footbridges.push({ road: target.roads.at(-1)!, line });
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
    // Such a street is raised at one end only and keeps what stands along it.
    const bare = !!up && !(pavement && CORRECTED.has(e.id));
    const width = tight.get(e.id) ?? widthOf(t);
    // Some wide city streets are mapped as residential ones; their lanes tell.
    const main = MAIN.test(type) || (type !== 'service' && Number.parseInt(t.lanes ?? '', 10) >= 3 && width > 9);
    const { cell: target, local } = cell(main ? 'overview' : 'detail', line[0]);
    target.roads.push({ p: local(line), w: round(width), c: main ? 1 : 0, ...(oneway && { o: 1 }), ...(pavement && !bare && { s: 1 }), ...(up && heights(line)) });
    const road = target.roads.at(-1)!;
    const bus = oneway && /designated$/.test(t['bus:lanes'] ?? '');
    const rank = (RANK[type] ?? (main ? 2.5 : 1.2)) - (link ? 0.5 : 0) + width / 1000;
    const street: Street = { line, y: line.map(p => (up && heightAt.get(p.map(round).join())) ?? 0), half: width / 2, oneway, rank, main, ...(t.junction === 'roundabout' && { ring: true }), ...(bus && { bus }), name: t.name, pavement: pavement && !bare, up: bare, type, link, bridge: !!t.bridge && t.bridge !== 'no', tags: t, reversed: t.oneway === '-1', ...(!!up === CORRECTED.has(e.id) && { dealt: up ? points(e.geometry) : line }) };
    if (road.y) raised.push({ road, street });
    line.forEach((p, i) => {
      const ends = i === 0 || i === line.length - 1 ? 1 : 2;
      meetings.set(p.map(round).join(), (meetings.get(p.map(round).join()) ?? 0) + ends);
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      roadAt.set(p.map(round).join(), { angle: degrees(b[0] - a[0], b[1] - a[1]), width, road: street });
    });
    if (main) lit.push({ line, offset: width / 2 + 0.9, oneway, bare: link || !!up, ...(up && { y: street.y }) });
    taken.line(street.dealt ?? line, width / 2 + 0.5);
    carriageways.push(street);
    for (let i = 1; i < line.length; i++) roadKm += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / 1000;
    if (/^(primary|secondary|tertiary|residential)$/.test(type) && !link) streetTrees.push({ line: street.dealt ?? line, offset: width / 2 + 3.4 });
  } else if (t.railway === 'rail' || t.railway === 'light_rail') {
    const { cell: target, local } = cell('overview', line[0]);
    target.roads.push({ p: local(line), w: 30, c: 2, ...(up && heights(line)) });
    line.forEach((p, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      railAt.set(p.map(round).join(), degrees(b[0] - a[0], b[1] - a[1]));
    });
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
    t.natural === 'water' && t.amenity !== 'fountain' ? 'water' : t.leisure === 'pitch' ? 'pitch'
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

// ---------- lane lines, junctions ----------
const SQUARE = 40;
const roads = new Roads(carriageways);
/** Zebras are points of the road they cross. */
const zebras = new Map<string, Pt[]>();
for (const e of elements.values()) {
  if (e.type !== 'node' || e.tags?.highway !== 'crossing' || e.tags.crossing === 'unmarked') continue;
  const p = project(e.lon!, e.lat!);
  const at = roadAt.get(p.map(round).join());
  if (!at || !inCity(p)) continue;
  const { cell: target, local } = cell('detail', p);
  target.crossings.push(...local([p]), at.angle, round(at.width));
  const k = `${Math.floor(p[0] / SQUARE)}_${Math.floor(p[1] / SQUARE)}`;
  zebras.set(k, [...(zebras.get(k) ?? []), p]);
}
const around = <T>(map: Map<string, T[]>, [x, z]: Pt) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => map.get(`${Math.floor(x / SQUARE) + i}_${Math.floor(z / SQUARE) + j}`) ?? []));
/** Where the road is `s` metres from its start. */
function pointAt(road: Carriageway, s: number) {
  let walked = 0;
  for (let i = 1; i < road.line.length; i++) {
    const [a, b] = [road.line[i - 1], road.line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= walked + length || i === road.line.length - 1) {
      const t = Math.max(0, Math.min(1, (s - walked) / (length || 1)));
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Pt, dx: (b[0] - a[0]) / (length || 1), dz: (b[1] - a[1]) / (length || 1), h: road.y[i - 1] + (road.y[i] - road.y[i - 1]) * t };
    }
    walked += length;
  }
  return { p: road.line[0], dx: 1, dz: 0, h: 0 };
}
/** Stands on the right-hand side for those who drive along (dx, dz), and only where there is no other road. */
function sign(kind: SignKind, p: Pt, dx: number, dz: number, half: number, h = 0) {
  const at: Pt = [p[0] - dz * (half + 0.6), p[1] + dx * (half + 0.6)];
  if (!inCity(at) || Math.abs(h) > 0.3 || roads.covered(at, null, 0, 0.1)) return;
  const { cell: target, local } = cell('detail', at);
  (target.signs ??= []).push(SIGNS.indexOf(kind), ...local([at]), degrees(dx, dz));
}
const endsAt = new Map<string, Street[]>();
for (const road of carriageways) for (const p of [road.line[0], road.line.at(-1)!]) endsAt.set(p.map(round).join(), [...(endsAt.get(p.map(round).join()) ?? []), road]);
/** The point `back` metres before `s` for those who drive that way, also on the pieces of road before this one. */
function upstream(road: Street, s: number, way: 1 | -1, back: number): { road: Street; at: ReturnType<typeof pointAt>; way: 1 | -1 } | null {
  const length = [...along(road)].at(-1)?.s ?? 0;
  const to = s - way * back;
  if (to >= 0 && to <= length) return { road, at: pointAt(road, to), way };
  const end = way > 0 ? road.line[0] : road.line.at(-1)!;
  const before = (endsAt.get(end.map(round).join()) ?? []).filter(r => r !== road && r.main && r.name === road.name && r.oneway === road.oneway);
  const next = before.find(r => !r.oneway || r.line.at(-1)!.map(round).join() === end.map(round).join());
  if (!next || before.length > 1) return null;
  const forward = next.line.at(-1)!.map(round).join() === end.map(round).join() ? 1 : -1;
  return upstream(next, forward > 0 ? [...along(next)].at(-1)!.s : 0, forward, way > 0 ? -to : to - length);
}
const boards = new Map<string, Pt[]>();
/** Blue board over the avenue before a crossing of named streets. */
function board(road: Street, { s, way, names }: Approach) {
  if (road.rank < 3.9 || !(names.left || names.right) || laneCount(road.half * 2, road.oneway) < 2) return;
  const found = upstream(road, s, way, 48) ?? upstream(road, s, way, 30);
  if (!found || Math.abs(found.at.h) > 0.3) return;
  const [dx, dz] = [found.at.dx * found.way, found.at.dz * found.way];
  const at: Pt = [found.at.p[0] - dz * (found.road.half + 0.7), found.at.p[1] + dx * (found.road.half + 0.7)];
  if (!inCity(at) || roads.covered(at, null, 0, 0.1) || around(boards, at).some(q => Math.hypot(q[0] - at[0], q[1] - at[1]) < 25)) return;
  const k = `${Math.floor(at[0] / SQUARE)}_${Math.floor(at[1] / SQUARE)}`;
  boards.set(k, [...(boards.get(k) ?? []), at]);
  const { cell: target, local } = cell('detail', at);
  const [x, z] = local([at]);
  (target.boards ??= []).push({ x, z, a: degrees(dx, dz), ...(names.left && { l: names.left }), f: names.ahead ?? road.name, ...(names.right && { r: names.right }) });
}
/** Stretches of an edge, metres from the start of the road, where parapets and guard rails would stand in the way. */
const openings = new Map<Carriageway, [side: number, from: number, to: number][]>();
const decimetres = (cuts: [number, number, number][]) => cuts.flatMap(([n, from, to]) => [n, round(from), round(to)]);
let goreCount = 0;
let boardCount = 0;
const clips = new Map<Street, Clipped>();
/** A gap in the middle of an avenue, from one of its carriageways to the other: whoever turned into it on green is not to be held up there. */
function through(road: Street) {
  const length = [...along(road)].at(-1)?.s ?? 0;
  if (length > 45) return false;
  const [a, b] = [0, length].map(s => {
    const { p, dx, dz } = pointAt(road, s);
    return [...roads.near(p, road)].filter(o => Math.abs(o.side) < 1 && o.road.main && o.road.oneway && Math.abs(o.dx * dx + o.dz * dz) < 0.75);
  });
  return a.some(p => b.some(q => p.road !== q.road && p.dx * q.dx + p.dz * q.dz < -0.8));
}
/** Every way one drives up to a crossing. */
const legsOf = new Map<Street, { a: Approach; leg: Leg }[]>();
for (const road of carriageways) {
  if (!road.main) continue;
  const clipped = clip(road, roads);
  clips.set(road, clipped);
  if (!road.line.some(inCity) || through(road)) continue;
  legsOf.set(road, approaches(road, roads, clipped).flatMap(a => {
    const edge = pointAt(road, a.s);
    return Math.abs(edge.h) > 0.3 ? [] : [{ a, leg: { p: edge.p, dx: edge.dx * a.way, dz: edge.dz * a.way, middle: pointAt(road, (a.crossing.from + a.crossing.to) / 2).p, h: edge.h, rank: road.rank, half: road.half, oneway: road.oneway } }];
  }));
}
const lamps = read('signals.json').map(e => ({ p: project(e.lon!, e.lat!), tags: e.tags ?? {} })).filter(({ p }) => inCity(p));
const { green, used } = greens(crossingsOf([...legsOf.values()].flat().map(w => w.leg)), lamps.map(l => l.p));
/** The highest rank of the roads that meet at a point. */
const rankAt = new Map<string, number>();
for (const { line, rank } of carriageways) for (const p of line) rankAt.set(p.map(round).join(), Math.max(rank, rankAt.get(p.map(round).join()) ?? 0));
/** Lights in between: where people cross, and where a small street comes out. */
const between = lamps.filter(l => !used.has(l.p)).flatMap(({ p, tags }): Leg[] => {
  const key = p.map(round).join(), found = roadAt.get(key);
  if (!found) return [];
  const { road, angle } = found, [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)], i = road.line.findIndex(q => q.map(round).join() === key);
  const leg = (ux: number, uz: number, back: number, middle: Pt): Leg => ({ p: [p[0] - ux * back, p[1] - uz * back], dx: ux, dz: uz, middle, h: 0, rank: road.rank, half: road.half, oneway: road.oneway });
  const corner = (q: Pt) => (meetings.get(q.map(round).join()) ?? 0) > 2;
  if (corner(p)) return (road.oneway ? [[dx, dz], [-dz, dx], [dz, -dx]] : [[dx, dz], [-dx, -dz], [-dz, dx], [dz, -dx]]).map(([ux, uz]) => leg(ux, uz, road.half + 2, p));
  /** The crossing one comes to next that way, if it is near, how far it is, and whether a bigger road is there. */
  const next = (way: 1 | -1): { p: Pt; far: number; big: boolean } | null => {
    for (let k = i + way, far = 0; road.line[k]; k += way) {
      far += Math.hypot(road.line[k][0] - road.line[k - way][0], road.line[k][1] - road.line[k - way][1]);
      if (far > 45) return null;
      if (corner(road.line[k])) return { p: road.line[k], far, big: rankAt.get(road.line[k].map(round).join())! > road.rank + 0.9 };
    }
    return null;
  };
  const [ahead, behind] = [next(1), next(-1)], told = tags['traffic_signals:direction'] ?? tags.direction, way = (told === 'forward' ? 1 : told === 'backward' ? -1 : 0) * (road.reversed ? -1 : 1);
  // Nobody said for whom it is: for those who drive up to the bigger road, or to the crossing that is clearly nearer; where there is none such, for everybody.
  const before = (a: typeof ahead, b: typeof ahead) => !!a && (!b || (a.big && !b.big) || (a.big === b.big && a.far < 20 && b.far > a.far * 2));
  const fits = (w: 1 | -1) => (w > 0 || !road.oneway) && (way ? w === way : w > 0 ? !before(behind, ahead) : !before(ahead, behind));
  return ([1, -1] as const).filter(fits).map(w => leg(dx * w, dz * w, tags.crossing ? 3 : 1, (w > 0 ? ahead : behind)?.p ?? p));
});
const more = greens(crossingsOf(between), lamps.map(l => l.p)).green;
for (const road of carriageways) {
  if (!road.main) continue;
  const clipped = clips.get(road)!;
  openings.set(road, [...(openings.get(road) ?? []), ...clipped.cut.filter(([n, from, to]) => n < 2 && to - from > 3.5)]); // shorter ones are only bends where two ways meet
  if (!road.line.some(inCity)) continue;
  const { cell: target, local } = cell('overview', road.line[0]);
  const flat = road.y.every(h => !h);
  const kept = flat ? simplify(road.line, 0.08) : road.line;
  target.marks.push({ p: local(kept), w: round(road.half * 2), ...(road.oneway && { o: 1 }), ...(road.bus && { b: 1 }), ...(clipped.cut.length && { cut: decimetres(clipped.cut) }), ...(!flat && heights(kept)) });
  for (const gore of clipped.gores) {
    goreCount++;
    const up = gore.y.some(h => Math.abs(h) > 0.04);
    (target.gores ??= []).push({ p: local(gore.p), ...(gore.width > 1.6 && { h: 1 }), ...(up && { y: gore.y.map(level) }) });
    // Neither road may have a parapet across the gore, which is part of the road.
    for (const [i, p] of gore.p.entries()) for (const o of roads.near(p, null)) {
      if (Math.abs(Math.abs(o.side) - o.road.half) < 0.5 && Math.abs(o.h - gore.y[i]) < 0.8) openings.set(o.road, [...(openings.get(o.road) ?? []), [o.side > 0 ? 1 : 0, o.s - 1.6, o.s + 1.6]]);
    }
  }
  const mark = (p: Pt, dx: number, dz: number, kind: number) => {
    const { cell: near, local: spot } = cell('detail', p);
    (near.arrows ??= []).push(...spot([p]), degrees(dx, dz), kind);
  };
  const lanes = laneCount(road.half * 2, road.oneway);
  const usable = road.oneway ? road.half * 2 : road.half;
  const lane = (i: number) => (road.oneway ? -road.half : 0) + ((i + 0.5) * usable) / lanes;
  if (road.bus) for (let s = 12; s < clipped.length - 5; s += 70) {
    const { p, dx, dz, h } = pointAt(road, s);
    if (h === 0) mark([p[0] - dz * lane(lanes - 1), p[1] + dx * lane(lanes - 1)], dx, dz, ARROW.bus);
  }
  if (road.ring) continue;
  for (const { a, leg } of legsOf.get(road) ?? []) {
    const edge = pointAt(road, a.s);
    const light = green.has(leg);
    if (!light && !a.crossing.ring && Math.floor(a.crossing.rank) < Math.floor(road.rank)) continue; // the others give way
    // Before the zebra, not on it.
    let s = a.s;
    for (const q of around(zebras, edge.p)) {
      const [ux, uz] = [q[0] - edge.p[0], q[1] - edge.p[1]];
      const ahead = (ux * edge.dx + uz * edge.dz) * a.way;
      if (ahead > -18 && ahead < 1 && Math.abs(uz * edge.dx - ux * edge.dz) < 2) s = a.way > 0 ? Math.min(s, a.s + ahead - 3) : Math.max(s, a.s - ahead + 3);
    }
    if (s < 1 || s > clipped.length - 1) continue;
    const { p, dx, dz } = pointAt(road, s);
    const [ux, uz] = [dx * a.way, dz * a.way];
    // They stand where the line is painted.
    leg.p = p;
    const middle = road.oneway ? 0 : road.half / 2;
    const stop: Pt = [p[0] - uz * middle, p[1] + ux * middle];
    if (!inCity(stop)) continue;
    const { cell: near, local: spot } = cell('detail', stop);
    (near.stops ??= []).push(...spot([stop]), degrees(ux, uz), round(usable - 0.8) * (light ? 1 : -1));
    if (!light) {
      const yields = pointAt(road, a.way > 0 ? Math.max(0, s - 2) : Math.min(clipped.length, s + 2));
      sign(a.crossing.ring ? 'roundabout' : 'yield', yields.p, ux, uz, road.half);
    }
    board(road, a);
    const turns = road.tags[road.oneway ? 'turn:lanes' : (a.way > 0) !== road.reversed ? 'turn:lanes:forward' : 'turn:lanes:backward'];
    for (const back of [9, 34]) {
      const from = s - a.way * back;
      if (from < 4 || from > clipped.length - 4) continue;
      const here = pointAt(road, from);
      laneArrows(road, a, turns).forEach((kind, i) => {
        if (kind !== null && !(road.bus && i === lanes - 1)) mark([here.p[0] - uz * lane(i), here.p[1] + ux * lane(i)], ux, uz, kind);
      });
    }
  }
}
for (const c of cells.detail.values()) boardCount += c.boards?.length ?? 0;

/** Stretches of a raised road under which another one passes: no column may stand there. */
function noColumns(line: Pt[], y: number[], half: number, own: Street | null) {
  const open = line.slice(1).map((b, i) => {
    const a = line[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    return [0.15, 0.5, 0.85].some(t => [-0.55, 0, 0.55].some(o => {
      const h = y[i] + (y[i + 1] - y[i]) * t;
      const p: Pt = [a[0] + (b[0] - a[0]) * t + nx * half * o, a[1] + (b[1] - a[1]) * t + nz * half * o];
      for (const other of roads.near(p, own)) if (Math.abs(other.side) < other.road.half + 1.2 && other.h < h - 2.5) return true;
      return false;
    })) ? 1 as const : 0 as const;
  });
  return open.some(v => v) ? { open } : {};
}
for (const { road, line } of footbridges) {
  const y = road.y!.map(h => h / 10);
  Object.assign(road, noColumns(line, y, road.w / 20, null));
  // Where a path crosses a slip road on its level there is no railing, and the asphalt goes over it.
  const across = line.map((p, i) => y[i] > 0.3 && roads.covered(p, null, y[i], 1.1));
  if (!across.some(Boolean)) continue;
  let s = 0;
  const gaps: [number, number, number][] = [];
  line.forEach((p, i) => {
    if (i) s += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]);
    if (across[i]) gaps.push([0, s - 3, s + 3]);
  });
  road.rim = decimetres(merged(gaps));
  road.y = road.y!.map((h, i) => (across[i] ? h - 3 : h));
}
for (const { road, street } of raised) {
  const { line, y, half } = street;
  const rim = openings.get(street) ?? [];
  if (!street.main) for (const { p, dx, dz, h, s } of along(street)) {
    for (const [side, n] of [[-1, 0], [1, 1]] as const) if (roads.covered([p[0] - dz * half * side, p[1] + dx * half * side], street, h, 0.2)) rim.push([n, s - 1.1, s + 1.1]);
  }
  if (rim.length) road.rim = decimetres(merged(rim));
  Object.assign(road, noColumns(line, y, half, street));
  if (y.some(h => h < -COVERED + 0.3)) {
    // A tunnel has a ceiling wherever there is room for one, a cutting only under the roads across it.
    const cover: number[] = [];
    let last = -9;
    for (const { p, dx, dz, h, s } of along(street, 1)) {
      if (h > -COVERED + 0.3 || (street.tags.tunnel !== 'yes' && ![-half, 0, half].some(o => roads.covered([p[0] - dz * o, p[1] + dx * o], street, 0, 1.5)))) continue;
      if (s - last > 3) cover.push(round(s), round(s));
      cover[cover.length - 1] = round(s);
      last = s;
    }
    if (cover.length) road.cover = cover;
  }
}
/** Overlapping stretches of one side joined into one; a parapet a few metres long between two openings goes as well. */
function merged(list: [number, number, number][]) {
  const result: [number, number, number][] = [];
  for (const [side, from, to] of [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const last = result.at(-1);
    if (last && last[0] === side && from <= last[2] + 5) last[2] = Math.max(last[2], to);
    else result.push([side, Math.max(0, from), to]);
  }
  return result;
}
console.log(`${goreCount} gores, ${boardCount} direction boards`);

// ---------- pavements ----------
const PAVEMENT = 2.4;
const segments = new Map<string, [Pt, Pt, number][]>();
for (const { line, half } of carriageways) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const h = heightAt.get(b.map(round).join()) ?? 0;
    if (h > 2 || h < -COVERED) continue; // passes overhead, or below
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
/** Zebras by every square they reach into. */
const dropped = new Map<string, { p: Pt; ux: number; uz: number; reach: number }[]>();
for (const p of [...zebras.values()].flat()) {
  const { angle, width } = roadAt.get(p.map(round).join())!;
  const it = { p, ux: Math.cos((angle * Math.PI) / 180), uz: Math.sin((angle * Math.PI) / 180), reach: width / 2 + PAVEMENT };
  for (const k of new Set([-1, 1].flatMap(i => [-1, 1].map(j => `${Math.floor((p[0] + i * it.reach) / SQUARE)}_${Math.floor((p[1] + j * it.reach) / SQUARE)}`)))) dropped.set(k, [...(dropped.get(k) ?? []), it]);
}
function onZebra([x, z]: Pt, along = 1.2) {
  return (dropped.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []).some(({ p, ux, uz, reach }) => {
    const [dx, dz] = [x - p[0], z - p[1]];
    return Math.abs(dx * ux + dz * uz) < along && Math.abs(dz * ux - dx * uz) < reach;
  });
}
/** Is a pavement centred here clear of every carriageway, and of the stairs down to the metro? */
function clear([x, z]: Pt) {
  if (onZebra([x, z])) return false; // the kerb is dropped there
  if (stairs.some(p => Math.hypot(p[0] - x, p[1] - z) < 7.5)) return false;
  for (const [a, b, half] of segments.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []) {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < half + PAVEMENT / 2 - 0.15) return false;
  }
  return true;
}
/** Pavements with the road on their left, still in pieces. */
const slabs: { line: Pt[]; main: boolean }[] = [];
for (const { line, y, half, pavement, oneway, main } of carriageways) {
  if (!pavement) continue;
  for (const side of oneway ? [1] : [1, -1]) {
    const offset = side * (half + PAVEMENT / 2);
    let run: Pt[] = [];
    const finish = () => {
      if (run.length > 1 && Math.hypot(run[0][0] - run.at(-1)![0], run[0][1] - run.at(-1)![1]) > 3 && inCity(run[0])) {
        const kept = simplify(run, 0.08);
        slabs.push({ line: side > 0 ? kept : kept.reverse(), main });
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
        // It ends where the street leaves the ground.
        if (!y[i - 1] && !y[i] && clear(p)) run.push(p);
        else finish();
      }
    }
    finish();
  }
}

// Two pavements that meet at a corner become one that goes round it, and so does the kerb.
{
  const starts = new Map<string, typeof slabs>();
  const squareOf = ([x, z]: Pt) => `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`;
  for (const slab of slabs) starts.set(squareOf(slab.line[0]), [...(starts.get(squareOf(slab.line[0])) ?? []), slab]);
  const heading = (a: Pt, b: Pt): Pt => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  const follows = new Map<(typeof slabs)[number], (typeof slabs)[number]>();
  const led = new Set<(typeof slabs)[number]>();
  for (const slab of slabs) {
    const [end, before] = [slab.line.at(-1)!, slab.line.at(-2)!];
    const u = heading(before, end);
    for (const next of around(starts, end)) {
      if (next === slab || led.has(next) || Math.hypot(next.line[0][0] - end[0], next.line[0][1] - end[1]) > 6) continue;
      const v = heading(next.line[0], next.line[1]);
      const turn = u[0] * v[1] - u[1] * v[0]; // > 0 to the right, away from the road
      if (turn < 0.35 || u[0] * v[0] + u[1] * v[1] < -0.8) continue;
      // Where their middle lines meet.
      const [dx, dz] = [next.line[0][0] - end[0], next.line[0][1] - end[1]];
      const [toCorner, fromCorner] = [(dx * v[1] - dz * v[0]) / turn, -(dx * u[1] - dz * u[0]) / turn];
      const [roomA, roomB] = [Math.hypot(end[0] - before[0], end[1] - before[1]) + toCorner, Math.hypot(next.line[1][0] - next.line[0][0], next.line[1][1] - next.line[0][1]) - fromCorner];
      if (Math.abs(toCorner) > 7 || Math.abs(fromCorner) > 7) continue;
      const corner: Pt = [end[0] + u[0] * toCorner, end[1] + u[1] * toCorner];
      const reach = Math.min(slab.main && next.main ? 6 : slab.main || next.main ? 4 : 2.6, roomA * 0.8, roomB * 0.45);
      if (reach < 1) continue;
      const [a, b]: Pt[] = [[corner[0] - u[0] * reach, corner[1] - u[1] * reach], [corner[0] + v[0] * reach, corner[1] + v[1] * reach]];
      const round = curve(a, corner, b);
      slab.line.splice(-1, 1, ...Array.from({ length: round.length / 2 }, (_, i): Pt => [round[i * 2], round[i * 2 + 1]]));
      next.line[0] = b;
      follows.set(slab, next);
      led.add(next);
      if (inCity(corner)) {
        // The kerb lies half a pavement to the left of the middle line.
        const kerb = ([x, z]: Pt, [dx, dz]: Pt): Pt => [x + (dz * PAVEMENT) / 2, z - (dx * PAVEMENT) / 2];
        const k = ((1 - (u[0] * v[0] + u[1] * v[1])) / turn) * (PAVEMENT / 2);
        const [ka, kb] = [kerb(a, u), kerb(b, v)];
        const peak: Pt = [kerb(corner, u)[0] + u[0] * k, kerb(corner, u)[1] + u[1] * k];
        const { cell: target, local } = cell('detail', peak);
        (target.corners ??= []).push(...local([peak, ka, kb]));
      }
      break;
    }
  }
  const done = new Set<(typeof slabs)[number]>();
  for (const loose of [slabs.filter(s => !led.has(s)), slabs]) for (const first of loose) {
    const line: Pt[] = [];
    for (let slab: typeof first | undefined = first; slab && !done.has(slab); slab = follows.get(slab)) {
      line.push(...(line.length ? slab.line.slice(1) : slab.line));
      done.add(slab);
    }
    if (line.length < 2) continue;
    const { cell: target, local } = cell('detail', line[0]);
    target.pavements.push(local(line));
  }
}

// ---------- where roads get narrower ----------
for (const [at, all] of endsAt) {
  const here = all.filter(r => r.main);
  if (here.length !== 2 || meetings.get(at) !== 2 || here.some(r => r.up) || Math.abs(here[0].half - here[1].half) < 0.6) continue;
  const [wide, narrow] = here[0].half > here[1].half ? here : [here[1], here[0]];
  const p = narrow.line[0].map(round).join() === at ? narrow.line[0] : narrow.line.at(-1)!;
  if (!inCity(p) || narrow.half * 2 + 12 < wide.half * 2) continue;
  const from = p === narrow.line[0];
  const [length, reach] = [[...along(narrow)].at(-1)!.s, 14];
  if (length < reach + 4) continue;
  const [near, far] = [pointAt(narrow, from ? 0 : length), pointAt(narrow, from ? reach : length - reach)];
  const { cell: target, local } = cell('detail', p);
  for (const side of [-1, 1]) {
    const beside = (q: typeof near, out: number): Pt => [q.p[0] - q.dz * out * side, q.p[1] + q.dx * out * side];
    (target.tapers ??= []).push(...local([beside(near, narrow.half - 0.1), beside(near, wide.half - 0.2), beside(far, narrow.half - 0.3)]));
  }
}

// ---------- islands of roundabouts, guard rails, bridges over water ----------
/** Stretches of a line beside the road for which `there` holds, as lines `at` metres to the right of the road. */
function edges(road: Street, at: number, least: number, there: (q: Pt, s: number) => boolean) {
  const result: Pt[][] = [];
  let run: Pt[] = [];
  const finish = () => {
    if (run.length > 1 && Math.hypot(run[0][0] - run.at(-1)![0], run[0][1] - run.at(-1)![1]) > least && inCity(run[0])) result.push(simplify(run, 0.08));
    run = [];
  };
  for (const { p, dx, dz, s } of along(road)) {
    const q: Pt = [p[0] - dz * at, p[1] + dx * at];
    if (there(q, s)) run.push(q);
    else finish();
  }
  finish();
  return result;
}
const water = new Map<string, [Pt, Pt, number][]>();
const wet = (a: Pt, b: Pt, half: number) => {
  for (let x = Math.floor((Math.min(a[0], b[0]) - 20) / SQUARE); x <= Math.floor((Math.max(a[0], b[0]) + 20) / SQUARE); x++)
    for (let z = Math.floor((Math.min(a[1], b[1]) - 20) / SQUARE); z <= Math.floor((Math.max(a[1], b[1]) + 20) / SQUARE); z++) water.set(`${x}_${z}`, [...(water.get(`${x}_${z}`) ?? []), [a, b, half]]);
};
for (const e of elements.values()) {
  const t = e.tags ?? {};
  if (e.type !== 'way' || !e.geometry || !/^(river|canal|stream|ditch|drain)$/.test(t.waterway ?? '') || underground(t)) continue;
  const line = points(e.geometry);
  line.slice(1).forEach((b, i) => wet(line[i], b, 2));
}
let spanCount = 0;
/** Ends of the kerbs along medians, and which way they were going. */
const noses: { road: Street; p: Pt; d: Pt }[] = [];
/** Points of the fences between the directions, which stand on a kerb of their own. */
const fenced = new Map<string, Pt[]>();
for (const { line, half, main, link, oneway, up } of carriageways) {
  if (!main || link || !oneway || up || half < 4.5) continue;
  let run: Pt[] = [];
  const finish = () => {
    if (run.length > 6 && inCity(run[0])) {
      const { cell: target, local } = cell('detail', run[0]);
      target.fences.push(local(simplify(run, 0.08)));
      for (const [x, z] of run) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const k = `${Math.floor((x + dx) / 4)}_${Math.floor((z + dz) / 4)}`;
        fenced.set(k, [...(fenced.get(k) ?? []), [x, z]]);
      }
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

// The middle of a crossing of two avenues, between their four carriageways, is asphalt too.
{
  const short = carriageways.filter(r => r.main && r.oneway && !r.ring && !r.up && [...along(r)].at(-1)!.s < 45);
  const ends = new Map<string, Street[]>();
  const k = (p: Pt) => p.map(round).join();
  for (const r of short) ends.set(k(r.line[0]), [...(ends.get(k(r.line[0])) ?? []), r]);
  const seen = new Set<Street>();
  for (const first of short) {
    if (seen.has(first)) continue;
    // Go round to the left, from one short road to the next, until back at the start.
    const ring = [first];
    const home = k(first.line[0]);
    while (ring.length < 6 && k(ring.at(-1)!.line.at(-1)!) !== home) {
      const [a, b] = ring.at(-1)!.line.slice(-2);
      const next = (ends.get(k(b)) ?? []).find(r => !ring.includes(r) && (b[0] - a[0]) * (r.line[1][1] - r.line[0][1]) - (b[1] - a[1]) * (r.line[1][0] - r.line[0][0]) < 0);
      if (!next) break;
      ring.push(next);
    }
    if (ring.length < 3 || k(ring.at(-1)!.line.at(-1)!) !== home) continue;
    ring.forEach(r => seen.add(r));
    const { cell: target, local } = cell('overview', first.line[0]);
    (target.middles ??= []).push(local(ring.flatMap(r => r.line.slice(0, -1))));
  }
}
for (const road of carriageways) {
  if (road.ring && road.half < 20) for (const line of edges(road, -road.half - 0.3, 1, q => !roads.covered(q, road, 0))) {
    const { cell: target, local } = cell('detail', line[0]);
    (target.kerbs ??= []).push(local(line));
  }
  if (road.up) continue;
  const rim = openings.get(road) ?? [];
  const opened = (side: number, s: number) => rim.some(([n, from, to]) => n === (side < 0 ? 0 : 1) && s > from && s < to);
  // A kerb wherever the road borders on grass: medians and verges without a pavement.
  if (road.main && !road.ring && !/^(motorway|trunk)$/.test(road.type)) for (const side of [-1, 1]) {
    if (road.pavement && (side > 0 || !road.oneway)) continue;
    const fence = (q: Pt) => (fenced.get(`${Math.floor(q[0] / 4)}_${Math.floor(q[1] / 4)}`) ?? []).some(f => Math.hypot(f[0] - q[0], f[1] - q[1]) < 2);
    for (const line of edges(road, side * (road.half + 0.15), 1, (q, s) => !opened(side, s) && !roads.covered(q, road, 0, 0.1) && !onZebra(q, 2.1) && !fence(q))) {
      const { cell: target, local } = cell('detail', line[0]);
      (target.kerbs ??= []).push(local(line));
      if (road.oneway && side < 0) for (const [end, before] of [[line[0], line[1]], [line.at(-1)!, line.at(-2)!]]) {
        const length = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
        noses.push({ road, p: end, d: [(end[0] - before[0]) / length, (end[1] - before[1]) / length] });
      }
    }
  }
  if (road.main && /^(motorway|trunk)$/.test(road.type) && !road.pavement && !road.ring) for (const side of [-1, 1]) {
    // On the left the fence between the directions does the same service where there is one.
    for (const line of edges(road, side * (road.half + 0.45), 15, (q, s) => !roads.covered(q, road, 0, 0.3) && !opened(side, s))) {
      const { cell: target, local } = cell('detail', line[0]);
      (target.guards ??= []).push(local(line));
    }
  }
  const crossesWater = road.bridge && road.line.some((b, i) => i && (water.get(`${Math.floor((b[0] + road.line[i - 1][0]) / 2 / SQUARE)}_${Math.floor((b[1] + road.line[i - 1][1]) / 2 / SQUARE)}`) ?? []).some(([c, d]) => {
    const a = road.line[i - 1];
    const side = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }));
  if (!crossesWater) continue;
  for (const side of [-1, 1]) {
    const out = road.half + 0.3 + (road.pavement && (side > 0 || !road.oneway) ? PAVEMENT : 0);
    for (const line of edges(road, side * out, 3, q => !roads.covered(q, road, 0, 0.2))) {
      const { cell: target, local } = cell('detail', line[0]);
      (target.spans ??= []).push(local(line));
      spanCount++;
    }
  }
}

// The two kerbs of a median are joined round its end.
{
  const grid = new Map<string, typeof noses>();
  for (const nose of noses) {
    const k = `${Math.floor(nose.p[0] / SQUARE)}_${Math.floor(nose.p[1] / SQUARE)}`;
    grid.set(k, [...(grid.get(k) ?? []), nose]);
  }
  const done = new Set<(typeof noses)[number]>();
  for (const nose of noses) {
    if (done.has(nose) || !inCity(nose.p)) continue;
    let best: { other: typeof nose; gap: number } | undefined;
    for (const other of around(grid, nose.p)) {
      const [dx, dz] = [other.p[0] - nose.p[0], other.p[1] - nose.p[1]];
      const gap = Math.hypot(dx, dz);
      if (other.road === nose.road || done.has(other) || gap < 0.6 || gap > 12 || nose.d[0] * other.d[0] + nose.d[1] * other.d[1] < 0.8 || Math.abs(dx * nose.d[0] + dz * nose.d[1]) > gap * 0.6) continue;
      if (!best || gap < best.gap) best = { other, gap };
    }
    if (!best) continue;
    const { other, gap } = best;
    [nose, other].forEach(n => done.add(n));
    const out = Math.min(1.6, gap * 0.4);
    const peak: Pt = [(nose.p[0] + other.p[0]) / 2 + nose.d[0] * out, (nose.p[1] + other.p[1]) / 2 + nose.d[1] * out];
    const { cell: target, local } = cell('detail', nose.p);
    (target.kerbs ??= []).push(local(Array.from({ length: 6 }, (_, i): Pt => curve(nose.p, peak, other.p).slice(i * 2, i * 2 + 2) as Pt)));
  }
}
// Where a zebra passes a median one walks on asphalt, not on grass.
for (const p of [...zebras.values()].flat()) {
  const { angle, road } = roadAt.get(p.map(round).join())!;
  if (!road.main || !road.oneway || road.up) continue;
  const [ux, uz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const left = (out: number, on: number): Pt => [p[0] + uz * out + ux * on, p[1] - ux * out + uz * on];
  const far = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10].find(out => roads.covered(left(road.half + out, 0), road, 0));
  if (!far || far < 1) continue;
  const { cell: target, local } = cell('detail', p);
  (target.middles ??= []).push(local([left(road.half - 0.2, -2), left(road.half - 0.2, 2), left(road.half + far + 0.3, 2), left(road.half + far + 0.3, -2)]));
}

// ---------- railway crossings, signs ----------
let trackCount = 0;
const tracksOn = [...railAt.keys()].filter(k => roadAt.has(k)).map(k => k.split(',').map(v => Number(v) / 10) as Pt);
for (const [k, rail] of railAt) {
  const at = roadAt.get(k);
  if (!at || at.road.up || heightAt.has(k)) continue;
  const p = at.road.line.find(q => q.map(round).join() === k)!;
  if (!inCity(p)) continue;
  const sharp = Math.max(0.35, Math.abs(Math.sin(((rail - at.angle) * Math.PI) / 180)));
  const { cell: target, local } = cell('detail', p);
  const [cos, sin] = [Math.cos((at.angle * Math.PI) / 180), Math.sin((at.angle * Math.PI) / 180)];
  // Several tracks share one pair of barriers: only the first one that a driver meets has it.
  const first = (way: number) => !tracksOn.some(q => {
    const [x, z] = [q[0] - p[0], q[1] - p[1]];
    const ahead = -(x * cos + z * sin) * way;
    return ahead > 0.5 && ahead < 35 && Math.abs(z * cos - x * sin) < at.width / 2;
  });
  const ways = (at.road.oneway ? [1] : [1, -1]).filter(first);
  (target.tracks ??= []).push(...local([p]), rail, round(at.width / sharp), at.angle, (ways.includes(1) ? 1 : 0) + (ways.includes(-1) ? 2 : 0));
  trackCount++;
  for (const way of ways) {
    const [dx, dz] = [cos * way, sin * way];
    sign('railway', [p[0] - dx * 9, p[1] - dz * 9], dx, dz, at.width / 2);
  }
}
for (const list of zebras.values()) for (const p of list) {
  const { angle, width, road } = roadAt.get(p.map(round).join())!;
  if (width < 6) continue;
  for (const way of road.oneway ? [1] : [1, -1]) {
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * way, Math.sin((angle * Math.PI) / 180) * way];
    sign('crossing', [p[0] - dx * 2.6, p[1] - dz * 2.6], dx, dz, width / 2, heightAt.get(p.map(round).join()));
  }
}
for (const [i, road] of carriageways.entries()) {
  const length = [...along(road)].at(-1)?.s ?? 0;
  const speed = SIGNS.find(k => k === `speed${road.tags.maxspeed}`);
  for (const way of road.oneway ? [1] as const : [1, -1] as const) {
    const put = (kind: SignKind, s: number) => {
      const { p, dx, dz, h } = pointAt(road, way > 0 ? s : length - s);
      sign(kind, p, dx * way, dz * way, road.half, h);
    };
    // On long pieces of road only, or there would be a forest of them.
    if (road.main && !road.link && !road.ring && length > 110) put('main', 14);
    if (speed && road.half > 2.4 && length > 180) put(speed, 45);
    if (road.rank >= 5 && !road.link && length > 260 && i % 2) put('noStopping', 75);
    // Side streets give way to main roads.
    if (road.main || road.half < 2.4 || length < 25) continue;
    const end = way > 0 ? road.line.at(-1)! : road.line[0];
    const across = roadAt.get(end.map(round).join())?.road.main ? roadAt.get(end.map(round).join())!.road : carriageways.length && [...roads.near(end, road)].find(o => o.road.main && Math.abs(o.side) < 0.2 && Math.abs(o.h) < 0.5)?.road;
    if (!across || Math.abs(road.y[0]) + Math.abs(road.y.at(-1)!) > 0) continue;
    const back = across.half + 1;
    const { p, dx, dz } = pointAt(road, way > 0 ? length - back : back);
    const [ux, uz] = [dx * way, dz * way];
    const middle = road.oneway ? 0 : road.half / 2;
    const stop: Pt = [p[0] - uz * middle, p[1] + ux * middle];
    if (!inCity(stop) || roads.covered(stop, road, 0)) continue;
    const { cell: target, local } = cell('detail', stop);
    (target.stops ??= []).push(...local([stop]), degrees(ux, uz), -round((road.oneway ? road.half * 2 : road.half) - 0.6));
    put('yield', length - back - 3);
  }
  // Nobody may drive into a one-way street from its far end.
  if (road.oneway && !road.ring && length > 30 && (road.link || !road.main)) {
    const { p, dx, dz, h } = pointAt(road, length - 1);
    const onward = [...roads.near([p[0] + dx * 6, p[1] + dz * 6], road)].some(o => o.dx * dx + o.dz * dz > 0.8 && Math.abs(o.side) < o.road.half);
    if (!onward) {
      const back = pointAt(road, length - 12);
      sign('noEntry', back.p, -dx, -dz, road.half, h);
    }
  }
}
console.log(`${spanCount} parapets over water, ${trackCount} railway crossings`);

// ---------- holes ----------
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
const repairs: number[] = [];
/** Holes the press wrote about are fenced off. */
function repair(p: Pt, angle: number) {
  const { cell: target, local } = cell('detail', p);
  (target.works ??= []).push(...local([p]), angle);
  repairs.push(...p.map(Math.round));
  const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  sign('works', [p[0] - dx * 26, p[1] - dz * 26], dx, dz, roads.near(p, null).next().value!.road.half);
}
function hole(p: Pt, angle: number, size: number) {
  const { cell: target, local } = cell('detail', p);
  target.holes.push(...local([p]), angle, round(size));
}
for (const { dealt: line, half, main, up } of carriageways) {
  if (!line || half < 2.4) continue;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.1) continue;
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    // Nobody publishes a register of potholes: these are strewn at random, more of them on small streets.
    for (let t = chance() * 120; t < length; t += (main ? 160 : 55) + chance() * 120) {
      const side = (chance() - 0.5) * 2 * (half - 0.9);
      const p: Pt = [a[0] + ux * t - uz * side, a[1] + uz * t + ux * side];
      if (!inCity(p)) continue;
      // Covers once lay in a third of these places; now covers.ts lays them in rows, as they are.
      if (chance() < 0.35) continue;
      const size = 0.6 + chance() ** 2 * 1.9;
      if (!up) hole(p, degrees(ux, uz), size);
    }
  }
}
// Collapses reported by the press in 2026: Glinka street (gazeta.uz, 3 September), the Temur Malik and
// Buyuk Ipak Yo'li interchange (daryo.uz, 12 March), and the road by the Olympic town on Yangi O'zbekiston avenue
// (upl.uz, 22 April): the article names no street, so it lies on the side road nearest to the ministry of sports, which is in the town.
const REPORTED: [street: RegExp, near: RegExp | null, size: number][] = [
  [/глинк|glinka/i, null, 7],
  [/темур\w* малик|temur malik|тимур\w* малик/i, /буюк ипак|buyuk ipak/i, 6],
];
const TOWN: Pt = [11608, -1352];
for (const [street, near, size] of REPORTED) {
  const all = [...elements.values()].filter(e => e.type === 'way' && e.tags?.highway && e.geometry);
  const named = (pattern: RegExp) => all.filter(e => pattern.test(Object.entries(e.tags!).filter(([k]) => k.startsWith('name')).map(([, v]) => v).join(' ')));
  const lines = named(street).map(e => points(e.geometry!));
  const others = near ? named(near).flatMap(e => points(e.geometry!)) : [];
  const spots = lines.flatMap(l => l.slice(1).flatMap((b, i) => {
    // In the middle of a stretch between two junctions, on the street and not on a bridge.
    const a = l[i];
    const p: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return Math.hypot(b[0] - a[0], b[1] - a[1]) > 30 && !heightAt.has(a.map(round).join()) && !heightAt.has(b.map(round).join()) ? [{ p, angle: degrees(b[0] - a[0], b[1] - a[1]) }] : [];
  }));
  if (!spots.length) {
    console.log('street not found:', String(street));
    continue;
  }
  const from = (p: Pt) => Math.min(...others.map(o => Math.hypot(o[0] - p[0], o[1] - p[1])));
  const best = near && others.length ? spots.reduce((a, b) => (from(b.p) < from(a.p) ? b : a)) : spots[spots.length >> 1];
  hole(best.p, best.angle, size);
  repair(best.p, best.angle);
  console.log('reported collapse', String(street), best.p.map(Math.round));
}

{
  const spots = carriageways.filter(r => /yangi o.?zbekiston/i.test(r.name ?? '') && r.type === 'secondary').flatMap(r => [...along(r, 5)]).filter(q => inCity(q.p));
  const best = spots.reduce((a, b) => (Math.hypot(b.p[0] - TOWN[0], b.p[1] - TOWN[1]) < Math.hypot(a.p[0] - TOWN[0], a.p[1] - TOWN[1]) ? b : a));
  console.log('collapse by the Olympic town', best.p.map(Math.round));
  hole(best.p, degrees(best.dx, best.dz), 5);
  repair(best.p, degrees(best.dx, best.dz));
}

// ---------- street lamps ----------
function lamp(p: Pt, angle: number) {
  const { cell: target, local } = cell('detail', p);
  target.lamps.push(...local([p]), angle);
}
// Hardly any lamps are mapped, so main roads get one every 35 m, on the right-hand side. Where another road runs
// right beside it, the lamp stands on the median or behind that road: the avenue must not stay dark.
for (const { line, offset, oneway, y } of lit) {
  let next = 10;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (; next < length; next += 35) {
      const h = y ? y[i - 1] + ((y[i] - y[i - 1]) * next) / length : 0;
      if (h < -0.3) continue; // an underpass has lights of its own
      if (h > 0.3) {
        // On a bridge they stand on the parapet.
        for (const side of oneway ? [offset - 0.7] : [0.7 - offset, offset - 0.7]) {
          const p: Pt = [a[0] + ux * next - uz * side, a[1] + uz * next + ux * side];
          if (!inCity(p) || roads.covered(p, null, h, 0.1)) continue;
          const { cell: target, local } = cell('detail', p);
          (target.bridgeLamps ??= []).push(...local([p]), degrees(uz * side, -ux * side), level(h));
        }
        continue;
      }
      for (const sides of oneway ? [[offset, -offset, offset + 4, -offset - 4, offset + 9, -offset - 9]] : [[-offset, -offset - 4, -offset - 9], [offset, offset + 4, offset + 9]]) {
        for (const side of sides) {
          const p: Pt = [a[0] + ux * next - uz * side, a[1] + uz * next + ux * side];
          // Behind the kerb, and never on another road or a crossing.
          if (!inCity(p) || roads.covered(p, null, 0, 0.5) || onZebra(p)) continue;
          lamp(p, degrees(uz * side, -ux * side));
          break;
        }
      }
    }
    next -= length;
  }
}

// ---------- metro, buses, airport ----------
const flat = (line: Pt[]): Points => line.flatMap(p => p.map(round));
const at = (e: Partial<LatLon>) => project(e.lon!, e.lat!);
const route = (e: Element) => joinRoute(e.members!.filter(m => m.type === 'way' && m.geometry && m.role === '').map(m => lifted.get(m.ref)?.line ?? points(m.geometry!)));
const METRO_COLOURS: Record<string, string> = { 1: '#e2352f', 2: '#2f6fe0', 3: '#2fa84f', 4: '#9a45e8' };
const stations = extra.filter(e => e.type === 'node' && e.tags?.station === 'subway').map(e => ({ name: name(e.tags!), p: at(e) }));
const transport: Transport = { metro: [], entrances: [], buses: [], busStops: [], runways: [], rails: [], stock: [], things: {}, fountains: [], levels: [], works: repairs, signals: [], posts: [], walks: [], walkPosts: [], queues: [], sites, scans: [], stadiums };
const surfaces: { p: Pt[]; w: number }[] = [];
const entrances: Pt[] = [];
/** The station of the viaduct at a stop as x, z, degrees and metres; nothing where the track is not up there. */
function hallAt(stop: Pt, raised: { p: Pt[]; y: number[] }[]): number[] {
  let best = { far: Infinity, p: stop, angle: 0, y: 0 };
  for (const { p, y } of raised) for (let i = 1; i < p.length; i++) {
    const far = Math.hypot(p[i][0] - stop[0], p[i][1] - stop[1]);
    if (far < best.far) best = { far, p: p[i], angle: Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]), y: y[i] };
  }
  if (best.far > 60 || best.y < HEIGHT) return [];
  const own = halls.filter(h => Math.hypot(h.p[0] - stop[0], h.p[1] - stop[1]) < 130).sort((a, b) => Math.hypot(a.p[0] - stop[0], a.p[1] - stop[1]) - Math.hypot(b.p[0] - stop[0], b.p[1] - stop[1]))[0];
  const { p, angle, length } = own ?? { ...best, length: 100 }; // where the map has no building, one of the usual size
  return [round(p[0]) / 10, round(p[1]) / 10, Math.round((angle * 180) / Math.PI), Math.round(length)];
}
for (const { p } of viaducts) taken.line(p, 7);
for (const e of extra) {
  const t = e.tags ?? {};
  if (t.route === 'subway' && !transport.metro.some(l => l.name === METRO_NAMES[t.ref])) {
    const { line, raised } = subway.get(METRO_NAMES[t.ref])!;
    const stops = e.members!.filter(m => m.type === 'node' && m.role.startsWith('stop')).map(m => {
      const p = at(m);
      const nearest = stations.reduce((a, b) => (Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) < Math.hypot(a.p[0] - p[0], a.p[1] - p[1]) ? b : a));
      return [nearest.name, Math.round(p[0]), Math.round(p[1])] as [string, number, number];
    });
    transport.metro.push({ name: METRO_NAMES[t.ref], colour: METRO_COLOURS[t.ref], p: flat(line), stops });
    if (raised.length) Object.assign(transport.metro.at(-1)!, { raised: raised.map(({ p, y }) => ({ p: flat(p), y: y.map(round), ...noColumns(p, y, 4.75, null) })), halls: stops.flatMap(([, x, z]) => hallAt([x, z], raised)) });
  } else if (t.railway === 'subway_entrance') entrances.push(at(e));
  else if (t.route === 'bus') {
    const line = route(e);
    const stops = e.members!.filter(m => m.type === 'node' && /^(stop|platform)/.test(m.role)).map(at);
    if (line.length > 20) transport.buses.push({ ref: t.ref ?? '', ...(t.to && { to: t.to }), p: flat(line), stops: stops.flatMap(p => p.map(Math.round)), ...heights(line) });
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
// Stations of the viaduct whose entrances nobody has mapped: one on each side of the track, on the nearest free ground, along the street.
for (const { halls: list = [] } of transport.metro) for (let i = 0; i < list.length; i += 4) {
  const [x, z, degrees] = list.slice(i, i + 3);
  const known = transport.entrances;
  if (known.some((_, j) => j % 3 === 0 && Math.hypot(known[j] - x, known[j + 1] - z) < 220)) continue;
  const [dx, dz] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const at = (along: number, out: number): Pt => [x + dx * along - dz * out, z + dz * along + dx * out];
  for (const side of [1, -1]) {
    const free = Array.from({ length: 40 }, (_, k) => 11 + k * 1.5).flatMap(out => [0, 15, -15, 30, -30, 45, -45].map(along => [along, out * side] as const))
      .find(([along, out]) => [-7, -3.5, 0, 3.5, 6].every(u => [-3.2, 0, 3.2].every(v => !taken.taken(...at(along + u, out + v)))));
    if (!free) continue;
    const spot = at(...free);
    transport.entrances.push(...spot.map(v => round(v) / 10), degrees);
    taken.line([spot, spot], 11);
  }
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
transport.levels = tracksOn.filter(p => inCity(p) && !roadAt.get(p.map(round).join())!.road.up).flat();
const tenth = (p: Pt) => p.map(v => Math.round(v * 10) / 10);
for (const { p, dx, dz, half, oneway } of more.keys()) {
  const middle = oneway ? 0 : half / 2, stop: Pt = [p[0] - dz * middle, p[1] + dx * middle], { cell: near, local: spot } = cell('detail', stop);
  (near.stops ??= []).push(...spot([stop]), degrees(dx, dz), round((oneway ? half * 2 : half) - 0.8));
}
const lights = [...green, ...more];
for (const [{ p, dx, dz, half, oneway }, from] of lights) {
  transport.signals.push(...tenth(p), degrees(dx, dz), round(half * 2), from);
  // Behind the kerb on the right, a step beyond the line, with the arm over the lanes of those who are to see it.
  const spot = (out: number): Pt => [p[0] + dx * 1.2 - dz * (half + out), p[1] + dz * 1.2 + dx * (half + out)], free = (o: number) => !roads.covered(spot(o), null, 0, 0.4);
  const out = [0.8, 1.6, 2.6, 4, 6].find(free), lanes = oneway ? half * 2 : half;
  // Where a slip road runs along on the right it stands on the left, between the carriageways, and the arm reaches the other way.
  const left = out || !oneway ? undefined : [-half * 2 - 0.8, -half * 2 - 1.6, -half * 2 - 2.6].find(free);
  const at = out ?? left ?? [8, 10, 12].find(free);
  if (at) transport.posts.push(...tenth(spot(at)), degrees(dx, dz), from, round(Math.min(8.6, Math.max(3, (left ? -half * 2 - left : at) + lanes * 0.7))) * (left ? -1 : 1));
}
// Zebras at these crossings: people go while the cars of that road stand, and have lights of their own at both ends.
for (const p of [...zebras.values()].flat()) {
  const { angle, width } = roadAt.get(p.map(round).join())!, [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  let near = 45, from: number | null = null;
  for (const [leg, moment] of lights) {
    const far = Math.hypot(leg.p[0] - p[0], leg.p[1] - p[1]);
    if (far < near && Math.abs(leg.dx * dx + leg.dz * dz) > 0.75 && Math.hypot(leg.middle[0] - p[0], leg.middle[1] - p[1]) < 45) [near, from] = [far, moment];
  }
  if (from === null) continue;
  transport.walks.push(...tenth(p), angle, round(width), from);
  for (const side of [1, -1]) {
    const spot = [0.9, 1.8, 3].flatMap(out => [2.2, -2.2].map((aside): Pt => [p[0] + dx * aside - dz * side * (width / 2 + out), p[1] + dz * aside + dx * side * (width / 2 + out)])).find(q => !roads.covered(q, null, 0, 0.3));
    if (spot) transport.walkPosts.push(...tenth(spot), degrees(dz * side, -dx * side), from);
  }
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
  else if (t.amenity === 'fountain') continue; // drawn from their real outlines below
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
transport.fountains = fountains(places, elements.values());
for (const f of transport.fountains) {
  const line = (f.p ?? f.j)!;
  const ring = Array.from({ length: line.length / 2 }, (_, i): Pt => [line[i * 2] / 10, line[i * 2 + 1] / 10]);
  if (f.p) taken.fill(ring);
  else for (const p of ring) taken.line([p, p], 3);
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
for (const { line, offset, bare } of lit) {
  if (bare) continue;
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
/** Squares of 5 metres with the metro overhead: a tree there would grow through the track. */
const overhead = new Set<string>();
const square = ([x, z]: Pt) => `${Math.floor(x / 5)}_${Math.floor(z / 5)}`;
for (const { p } of viaducts) for (let i = 1; i < p.length; i++) for (let t = 0; t < 1; t += 0.1) for (const u of [-6, -2, 2, 6]) for (const v of [-6, -2, 2, 6]) {
  overhead.add(square([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t + v]));
}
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
  if (!inCity(p) || overhead.has(square(p))) continue;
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
for (const { dealt: line, half, main, up } of carriageways) {
  if (!line || main || half < 1.7 || half > 3.6) continue;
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
      if (up || !inCity(p) || buildings.taken(...q) || buildings.taken(...r) || !clear(p)) continue;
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
/** Opening hours as the map writes them: x, z, text. See engine/hours.ts. */
const hours: [number, number, string][] = [];
const seen = new Set<string>();
for (const e of [...UNMAPPED, ...elements.values(), ...places]) {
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
  if (t.opening_hours) hours.push([Math.round(p[0]), Math.round(p[1]), t.opening_hours]);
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
// Lane lines are a third of the overview and cannot be seen from above: the browser asks for them later.
write('marks.json', Object.fromEntries([...cells.overview].filter(([, c]) => c.marks.length).map(([key, c]) => [key, c.marks])));
for (const c of cells.overview.values()) c.marks = [];
write('overview.json', Object.fromEntries(cells.overview));
write('search.json', named);
write('hours.json', hours);
write('transport.json', transport);
write('sites.json', cards);
write('sites-meta.json', siteMeta);
write('addresses.json', addresses);
write('walk.json', walk);
console.log(Object.entries(transport.things).map(([k, v]) => `${k} ${v.length / 4}`).join(', '), `, ${transport.signals.length / 5} signals, ${stationCount} filling stations`);
console.log(transport.metro.map(l => `${l.name}: ${l.stops.length} stations, ${l.p.length / 2} points`), `${transport.buses.length} bus routes, ${transport.busStops.length / 3} stops, ${transport.runways.length} runways`);
for (const [key, data] of cells.detail) write(`${key}.json`, data);
console.log(`${writeRegions(OUT)} regions of the overview`);
console.log(`${lifted.size} ways lifted for bridges`);
console.log(index.stats, `${index.cells.length} cells, ${named.length} names, ${(bytes / 1e6).toFixed(1)} MB`);
