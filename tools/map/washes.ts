// frontend/public/city/washes.json: the car washes of OpenStreetMap (ODbL), each moved to free ground with its entry to the road.
// A row is [x, z, degrees the entry looks to, number of bays, 0 by hand or 1 automatic, name or "", metres of drive to the road]; no bays: only a sign by a wall.
// Run: node tools/map/washes.ts, after the city is built (the city build runs it too).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { insideOf, toBox, toSegment } from '../../engine/ground/kit.ts';
import { type Cell, cellOrigin } from '../../engine/types.ts';
import { rect } from '../../engine/ground/walk.ts';
import { footprint, groundOf, type Wash as Row } from '../../engine/ground/wash.ts';
import { centroid, inside, joinRings, project, type Pt } from './geo.ts';

/** How far from its place on the map a wash may move, metres: first a little, and further only when nothing good is near. */
const REACH = [25, 45];
/** Free room kept around a wash. */
const MARGIN = 0.3;
/** Before the bays a car waits its turn: nobody walks there. */
const WAITING = 5;
/** Signs must not carry people's names. shortcut: a list of the names seen so far, look through the new ones after a fresh fetch. */
const PERSON = /Дим[аы]|Дилшод|Рустам|Максуд|Замира|Пулат|Абдурах|Ахбор|Татарин|Канструстор/i;

interface Segment { ax: number; az: number; bx: number; bz: number; half: number; road: boolean }
/** Rings are flat lists in decimetres of the city, as insideOf wants them. */
type Shape = number[][];
const SQUARE = 32;
const segments = new Map<string, Segment[]>();
const shapes = new Map<string, Shape[]>();
function spread<T>(grid: Map<string, T[]>, x0: number, z0: number, x1: number, z1: number, item: T) {
  for (let i = Math.floor(x0 / SQUARE); i <= Math.floor(x1 / SQUARE); i++) {
    for (let j = Math.floor(z0 / SQUARE); j <= Math.floor(z1 / SQUARE); j++) grid.get(`${i}_${j}`)?.push(item) ?? grid.set(`${i}_${j}`, [item]);
  }
}
function around<T>(grid: Map<string, T[]>, x: number, z: number, r: number) {
  const found = new Set<T>();
  for (let i = Math.floor((x - r) / SQUARE); i <= Math.floor((x + r) / SQUARE); i++) {
    for (let j = Math.floor((z - r) / SQUARE); j <= Math.floor((z + r) / SQUARE); j++) for (const item of grid.get(`${i}_${j}`) ?? []) found.add(item);
  }
  return found;
}
function addShape(rings: Shape) {
  const xs = rings[0].filter((_, i) => !(i % 2));
  const zs = rings[0].filter((_, i) => i % 2);
  spread(shapes, Math.min(...xs) / 10, Math.min(...zs) / 10, Math.max(...xs) / 10, Math.max(...zs) / 10, rings);
}
function addLine(p: number[], half: number, road: boolean) {
  for (let i = 2; i < p.length; i += 2) {
    const s: Segment = { ax: p[i - 2] / 10, az: p[i - 1] / 10, bx: p[i] / 10, bz: p[i + 1] / 10, half, road };
    spread(segments, Math.min(s.ax, s.bx) - half, Math.min(s.az, s.bz) - half, Math.max(s.ax, s.bx) + half, Math.max(s.az, s.bz) + half, s);
  }
}

const city = new URL('../../frontend/public/city/', import.meta.url);
const json = (file: string) => JSON.parse(readFileSync(new URL(file, city), 'utf8'));
const overview: [string, Cell][] = Object.entries(json('overview.json'));
for (const [key, cell] of [...overview, ...json('index.json').cells.map((key: string): [string, Cell] => [key, json(`${key}.json`)])]) {
  const [ox, oz] = cellOrigin(key);
  const world = (p: number[]) => p.map((v, i) => v + (i % 2 ? oz : ox) * 10);
  for (const b of cell.buildings) addShape([b.p, ...(b.o ?? [])].map(world));
  for (const a of cell.areas) if (a.k !== 'green') addShape([a.p, ...(a.o ?? [])].map(world));
  // A road on a bridge or in an underpass does not say where the entry looks.
  for (const r of cell.roads) addLine(world(r.p), r.w / 20, r.c < 2 && !r.y);
  for (const w of cell.waterways) addLine(world(w.p), w.w / 20, false);
  // Raised pavements are drawn 2.4 m wide.
  for (const p of cell.pavements ?? []) addLine(world(p), 1.2, false);
}
const transport = json('transport.json');
for (const site of transport.sites) addShape([site.p]);
for (const stadium of transport.stadiums) addShape([stadium.outer]);
// The roofs of filling stations, as they are drawn: metres for a station of size 1, see fuel and pumps in models.ts.
for (const [kind, roof] of [['fuel', [-0.86, 1.08, -0.56, 0.98]], ['pumps', [-0.51, 1.08, -0.05, 0.98]]] as const) {
  const list: number[] = transport.things[kind] ?? [];
  for (let i = 0; i < list.length; i += 4) addShape([rect(list[i], list[i + 1], list[i + 2], roof.map(v => (v * list[i + 3]) / 10)).p]);
}

/** The nearest point of a road a car can drive on. */
function nearestRoad(x: number, z: number) {
  for (const r of [60, 200, 1000]) {
    let best = r;
    let at: Pt | undefined;
    for (const s of around(segments, x, z, r)) {
      if (!s.road) continue;
      const d = toSegment(x, z, s.ax, s.az, s.bx, s.bz);
      if (d >= best) continue;
      const [dx, dz] = [s.bx - s.ax, s.bz - s.az];
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      [best, at] = [d, [s.ax + dx * t, s.az + dz * t]];
    }
    if (at) return at;
  }
}

/** Whether a house stands between two points. */
function walled([ax, az]: Pt, [bx, bz]: Pt) {
  const length = Math.hypot(bx - ax, bz - az);
  for (let t = 0; t < length; t += 1.5) {
    const [x, z] = [ax + ((bx - ax) * t) / length, az + ((bz - az) * t) / length];
    for (const rings of around(shapes, x, z, 1)) if (insideOf(rings, x, z)) return true;
  }
  return false;
}

/** How far ahead of the wash the road begins. */
function driveOf({ x, z, angle }: Spot, bays: number, kind: 0 | 1) {
  const [, x1] = footprint(bays, kind), [fx, fz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  for (let t = 0; t < 40; t += 0.2) {
    const [px, pz] = [x + fx * (x1 + t), z + fz * (x1 + t)];
    for (const s of around(segments, px, pz, 1)) if (s.road && toSegment(px, pz, s.ax, s.az, s.bx, s.bz) < s.half) return round(t);
  }
  return 0;
}

interface Spot { x: number; z: number; angle: number; score: number }

/** Whether some ground before or under a wash standing so is free of houses, water and other washes, and of whatever one walks or drives on unless that may be `crossed`. */
function free({ x, z, angle }: Spot, [x0, x1, z0, z1]: number[], crossed = false) {
  const [fx, fz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const [a, b] = [(x1 - x0) / 2 + MARGIN, (z1 - z0) / 2 + MARGIN];
  const [cx, cz] = [x + fx * (x0 + x1) / 2 - fz * (z0 + z1) / 2, z + fz * (x0 + x1) / 2 + fx * (z0 + z1) / 2];
  const r = Math.hypot(a, b);
  const to = (ax: number, az: number, bx: number, bz: number) =>
    toBox((ax - cx) * fx + (az - cz) * fz, (az - cz) * fx - (ax - cx) * fz, (bx - cx) * fx + (bz - cz) * fz, (bz - cz) * fx - (bx - cx) * fz, a, b);
  if (!crossed) for (const s of around(segments, cx, cz, r)) if (to(s.ax, s.az, s.bx, s.bz) <= s.half) return false;
  for (const rings of around(shapes, cx, cz, r)) {
    if (insideOf(rings, cx, cz)) return false;
    for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (!to(p[j] / 10, p[j + 1] / 10, p[i] / 10, p[i + 1] / 10)) return false;
  }
  return true;
}

const round = (v: number) => Math.round(v * 10) / 10;
const degrees = (dx: number, dz: number) => Math.round((Math.atan2(dz, dx) * 180) / Math.PI);

/** Places along the walls of the house that stands on the point, the wash backed against them. */
function byWalls([px, pz]: Pt, back: number, anySide: boolean, reach: number) {
  const spots: Spot[] = [];
  const road = nearestRoad(px, pz);
  for (const rings of around(shapes, px, pz, 1)) {
    if (!insideOf(rings, px, pz)) continue;
    for (const p of rings) {
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const [ax, az, bx, bz] = [p[j] / 10, p[j + 1] / 10, p[i] / 10, p[i + 1] / 10];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 1) continue;
        let [nx, nz] = [(bz - az) / length, (ax - bx) / length];
        if (insideOf(rings, (ax + bx) / 2 + nx * 0.2, (az + bz) / 2 + nz * 0.2)) [nx, nz] = [-nx, -nz];
        const toRoad = road ? (nx * (road[0] - px) + nz * (road[1] - pz)) / (Math.hypot(road[0] - px, road[1] - pz) || 1) : 0;
        if (!anySide && toRoad < 0.2) continue;
        for (let t = 0; t <= length; t += 1) {
          const x = round(ax + ((bx - ax) * t) / length + nx * (back + MARGIN + 0.15));
          const z = round(az + ((bz - az) * t) / length + nz * (back + MARGIN + 0.15));
          const d = Math.hypot(x - px, z - pz);
          if (d <= reach + back) spots.push({ x, z, angle: degrees(nx, nz), score: d - 6 * toRoad });
        }
      }
    }
  }
  return spots;
}

/** Free places around the point, the entry to the nearest road. */
function inTheOpen([px, pz]: Pt, reach: number) {
  const spots: Spot[] = [];
  for (let dx = -reach; dx <= reach; dx++) {
    for (let dz = -reach; dz <= reach; dz++) {
      const score = Math.hypot(dx, dz);
      if (score <= reach) spots.push({ x: round(px + dx), z: round(pz + dz), angle: 0, score });
    }
  }
  return spots;
}

/** How good a free place is: 2 when cars drive in past no house and wait on ground where nobody walks, 1 when only the first is true. */
function worth(spot: Spot, bays: number, kind: 0 | 1) {
  if (!bays) return 2;
  const drive = driveOf(spot, bays, kind), [x0, x1, z0, z1] = footprint(bays, kind);
  const [, ...lane] = groundOf([spot.x, spot.z, spot.angle, bays, kind, '', drive]);
  if (!drive || !free(spot, [x1 + MARGIN, x1 + Math.min(drive, 7), z0, z1], true) || !lane.every(area => free(spot, area, true))) return 0;
  // Less its own margin, or the drive would be taken for occupied by the very road it leads to.
  return free(spot, [x0, x1 + Math.min(drive - 2 * MARGIN - 0.1, WAITING), z0, z1]) ? 2 : 1;
}

/** The best free place, the nearer to the map the better. */
function find(at: Pt, bays: number, kind: 0 | 1, reach: number) {
  const area = footprint(bays, kind);
  // Against the wall of its own house first.
  const walls = byWalls(at, -area[0], !bays, reach).sort((a, b) => a.score - b.score);
  const open = inTheOpen(at, reach).sort((a, b) => a.score - b.score);
  let best: (Spot & { bays: number; worth: number }) | undefined;
  for (const spots of [walls, open]) for (const spot of spots) {
    if (spots === open) {
      const road = nearestRoad(spot.x, spot.z);
      if (!road) continue;
      spot.angle = degrees(road[0] - spot.x, road[1] - spot.z);
    }
    if (!free(spot, area)) continue;
    const good = worth(spot, bays, kind);
    if (!best || good > best.worth) best = { ...spot, bays, worth: good };
    if (good === 2) return best;
  }
  return best;
}

// ---------- the places of the map ----------

interface Wash { id: number; at: Pt; ring?: Pt[]; tags: Record<string, string> }
const cache = new URL('../data-cache/', import.meta.url);
const places = new Map<string, Wash>();
for (const file of readdirSync(cache).filter(f => /^\d_\d\.json$/.test(f))) {
  for (const e of JSON.parse(readFileSync(new URL(file, cache), 'utf8')).elements) {
    if (e.tags?.amenity !== 'car_wash') continue;
    const ring = e.type === 'node' ? undefined : joinRings([e.geometry.map((p: any) => project(p.lon, p.lat))])[0];
    const at = ring ? centroid(ring) : e.type === 'node' ? project(e.lon, e.lat) : undefined;
    if (at) places.set(`${e.type}${e.id}`, { id: e.id, at, ring, tags: e.tags });
  }
}
if (!places.size) throw new Error('no car washes in data-cache');
const contours = [...places.values()].filter(w => w.ring);
// A point inside the outline of a wash is the same wash mapped twice.
const all = [...places.values()].filter(w => w.ring || !contours.some(c => inside(w.at, c.ring!)))
  .sort((a, b) => Number(!a.ring) - Number(!b.ring) || a.id - b.id);

const rows: Row[] = [];
let lost = 0, bare = 0, walked = 0;
for (const { at, ring, tags } of all) {
  const kind = (tags.automated === 'yes' && tags.self_service !== 'yes') || /автомат мойка/i.test(tags.name ?? '') ? 1 : 0;
  // An outline says how many bays by its longest wall, a point takes as many as there is room for.
  const most = ring ? Math.max(2, Math.min(4, Math.floor(Math.max(...ring.map((p, i) => Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]))) / 4))) : 4;
  let found: ReturnType<typeof find>;
  for (const reach of REACH) {
    if (found?.worth === 2) break;
    let here = find(at, kind || 2, kind, reach);
    if (!kind) for (let bays = 3; here && bays <= most; bays++) {
      const next = find(at, bays, 0, reach);
      // A bigger one is not worth moving further or a worse way in.
      if (!next || Math.hypot(next.x - at[0], next.z - at[1]) > Math.hypot(here.x - at[0], here.z - at[1]) + 5 || here.worth > next.worth) break;
      here = next;
    }
    if (here && (!found || here.worth > found.worth)) found = here;
  }
  // Nobody builds bays where no car gets to them.
  if (!found?.worth) {
    bare++;
    found = find(at, 0, 0, REACH[0]);
  }
  if (!found) {
    lost++;
    continue;
  }
  if (found.worth === 1) walked++;
  const name: string = tags['name:ru'] ?? tags.name ?? '';
  const sign = PERSON.test(`${name} ${tags.name ?? ''}`) ? 'Автомойка' : name;
  rows.push([found.x, found.z, found.angle, found.bays, found.bays ? kind : 0, sign, found.bays ? driveOf(found, found.bays, kind) : 0]);
  // The next washes keep off this one.
  const [x0, x1, z0, z1] = footprint(found.bays, found.bays ? kind : 0);
  const [fx, fz] = [Math.cos((found.angle * Math.PI) / 180), Math.sin((found.angle * Math.PI) / 180)];
  addShape([[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([u, v]) => [(found.x + fx * u - fz * v) * 10, (found.z + fz * u + fx * v) * 10])]);
}
writeFileSync(new URL('washes.json', city), JSON.stringify(rows));
const count = (test: (r: (typeof rows)[number]) => boolean) => rows.filter(test).length;
console.log(`${places.size} on the map (${contours.length} outlines), ${places.size - all.length} drawn twice, ${rows.length} placed: ` +
  `${[2, 3, 4].map(n => `${count(r => r[3] === n && !r[4])} with ${n} bays`).join(', ')}, ${count(r => r[4] === 1)} automatic; ` +
  `${bare} without room for bays (only a sign), ${lost} nowhere at all, ${walked} with a path right before the bays`);
