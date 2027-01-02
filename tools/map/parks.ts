// Writes frontend/public/city/parks.json, adds the parks to search.json and clears trees from under the rides.
// Runs after build-city.ts, which rewrites the whole folder.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hill, type Park, type ParksData, type Prop, reach } from '../../engine/ground/parks-layout.ts';
import type { SearchEntry } from '../../engine/types.ts';
import { centroid, inside, joinRings, joinRoute, Occupancy, project, type Pt, signedArea } from './geo.ts';
import { ABOUT, NAMED, SPECIES } from './park-facts.ts';

type LatLon = { lat: number; lon: number };
export interface Element extends Partial<LatLon> {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
}
interface Item { id: string; t: Record<string, string>; rings: Pt[][]; line: Pt[]; c: Pt; area: number; box: [number, number, number, number] }
interface Zone extends Item { park: Park; about: (typeof ABOUT)[string] }

const points = (line: LatLon[]) => line.map(p => project(p.lon, p.lat));
const pack = (line: Pt[]) => line.flatMap(p => p.map(v => Math.round(v * 10)));
const unpack = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i): Pt => [p[i * 2] / 10, p[i * 2 + 1] / 10]);
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = (a: Pt, b: Pt) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const length = (l: Pt[]) => l.slice(1).reduce((s, p, i) => s + dist(p, l[i]), 0);
/** The same number from 0 to 1 for the same place at every run. */
const chance = (x: number, z: number, salt = 0) => {
  const s = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + salt * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const extent = (l: Pt[]): [number, number, number, number] => {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of l) [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
  return box;
};
/** Kinds for rides that the map has only as points without a name. */
const RIDES: Prop[] = ['chairs', 'pirate', 'disc', 'swans', 'hammers', 'carousel'];
const BEACH = 'way1186827602';
/** Parks with boats for hire on the map or in the sources of park-facts.ts. */
const BOATS = ['way32003705', 'way1472538448', 'relation1843508'];
const JAPANESE = 'way31963687';

function item(e: Element): Item | null {
  const line = points(e.geometry ?? []);
  const rings = e.type === 'node' ? [] : joinRings(e.type === 'way' ? [line] : (e.members ?? []).filter(m => m.geometry && m.role !== 'inner').map(m => points(m.geometry!)));
  const c = e.type === 'node' ? project(e.lon!, e.lat!) : rings[0] ? centroid(rings[0]) : line.length ? centroid(line) : null;
  return c && { id: `${e.type}${e.id}`, t: e.tags ?? {}, rings, line, c, area: rings.reduce((s, r) => s + Math.abs(signedArea(r)), 0), box: extent(rings.length ? rings.flat() : line.length ? line : [c]) };
}

export function parks(elements: Iterable<Element>): ParksData {
  const items = [...elements].map(item).filter(i => !!i);
  const data: ParksData = { parks: [], pools: [], slides: [], towers: [], coasters: [], rails: [], props: {}, signs: [] };
  const put = (kind: Prop, [x, z]: Pt, degrees: number, size: number) => (data.props[kind] ??= []).push(Math.round(x * 10), Math.round(z * 10), Math.round(degrees), Math.round(size * 10));

  const zones: Zone[] = [];
  for (const i of items) {
    const { t } = i;
    if (!i.rings.length) continue;
    const about = ABOUT[i.id];
    const k = about?.k ?? (t.leisure === 'water_park' ? 'water' : t.tourism === 'zoo' ? 'zoo' : t.tourism === 'theme_park' ? 'fun' : /^(park|garden)$/.test(t.leisure ?? '') ? 'park' : null);
    const n = about?.n ?? t['name:ru'] ?? t.name;
    if (!k || !n || (i.area < 1500 && !about)) continue;
    const park: Park = { n, k, p: i.rings.map(pack), ...(about?.f && { f: about.f }) };
    zones.push({ ...i, park, about: about ?? {} });
    data.parks.push(park);
  }
  const within = (z: Zone, p: Pt) => p[0] >= z.box[0] && p[0] <= z.box[2] && p[1] >= z.box[1] && p[1] <= z.box[3] && z.rings.some(r => inside(p, r));
  const zoneOf = (p: Pt) => zones.filter(z => within(z, p)).sort((a, b) => a.area - b.area)[0] as Zone | undefined;
  const touches = (i: Item, z: Zone, by = 30) => i.box[0] < z.box[2] + by && i.box[2] > z.box[0] - by && i.box[1] < z.box[3] + by && i.box[3] > z.box[1] - by;

  // A quarter of a million buildings: looked up by squares of 100 m.
  const blocks = new Map<string, Item[]>();
  for (const b of items) {
    if (!b.t.building || !b.rings.length) continue;
    for (let x = Math.floor(b.box[0] / 100); x <= b.box[2] / 100; x++) for (let z = Math.floor(b.box[1] / 100); z <= b.box[3] / 100; z++) {
      const list = blocks.get(`${x}_${z}`);
      if (list) list.push(b);
      else blocks.set(`${x}_${z}`, [b]);
    }
  }
  const buildingsAt = ([x, z]: Pt, by = 0) => (blocks.get(`${Math.floor(x / 100)}_${Math.floor(z / 100)}`) ?? []).filter(b => x >= b.box[0] - by && x <= b.box[2] + by && z >= b.box[1] - by && z <= b.box[3] + by);
  const indoors = (p: Pt) => buildingsAt(p).some(b => b.rings.some(r => inside(p, r)));
  const paths = items.filter(i => /^(footway|pedestrian|path|service|living_street)$/.test(i.t.highway ?? '') && i.line.length > 1);

  // ---------- pools ----------
  // A water park has its pools mapped as pools or as plain water; anywhere else only pools count.
  const bathing = zones.filter(z => z.park.k === 'water');
  const pools: { ring: Pt[]; zone?: Zone; area: number }[] = [];
  for (const i of items) {
    if (i.id === BEACH) {
      data.pools.push({ p: pack(i.rings[0]), sand: 1, m: 14 });
      pools.push({ ring: i.rings[0], area: i.area, zone: zones.find(z => z.id === i.id) });
      continue;
    }
    const pool = i.t.leisure === 'swimming_pool';
    if ((!pool && i.t.natural !== 'water') || i.t.building || i.t.location === 'indoor' || i.area < 12) continue;
    const zone = bathing.find(z => within(z, i.c));
    // Outside water parks a pool drawn inside a building is a roofed one.
    if (!zone && (!pool || indoors(i.c))) continue;
    for (const ring of i.rings) {
      pools.push({ ring, zone, area: Math.abs(signedArea(ring)) });
      data.pools.push({ p: pack(ring), m: zone ? 6 : 2.2 });
    }
  }

  // ---------- free places ----------
  // What is already there, on a separate grid for every park.
  const grids = new Map<Zone, Occupancy>();
  const grid = (z: Zone) => {
    let g = grids.get(z);
    if (!g) {
      grids.set(z, (g = new Occupancy([z.box[0] - 30, z.box[1] - 30], [z.box[2] + 30, z.box[3] + 30])));
      for (const i of items) {
        if (i.id === z.id || !touches(i, z)) continue;
        if (i.t.building || i.t.natural === 'water' || /^(pitch|swimming_pool|water_park)$/.test(i.t.leisure ?? '')) {
          // Only the part inside the park: some rivers are twenty kilometres long.
          const [x0, z0, x1, z1] = [Math.max(i.box[0] - 2, z.box[0]), Math.max(i.box[1] - 2, z.box[1]), Math.min(i.box[2] + 2, z.box[2]), Math.min(i.box[3] + 2, z.box[3])];
          for (const r of i.rings) {
            for (let y = z0; y <= z1; y += 2) {
              const cuts = r.flatMap(([ax, az], k) => {
                const [bx, bz] = r[(k + 1) % r.length];
                return az > y !== bz > y ? [ax + ((y - az) / (bz - az)) * (bx - ax)] : [];
              }).sort((p, q) => p - q);
              for (let k = 1; k < cuts.length; k += 2) for (let x = Math.max(x0, cuts[k - 1]); x < Math.min(x1, cuts[k]); x += 2) g.mark(x, y);
            }
            for (let k = 0; k < r.length; k++) {
              const wall = [r[k], r[(k + 1) % r.length]];
              const b = extent(wall);
              if (b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0) g.line(wall, 2);
            }
          }
        } else if (i.t.highway && i.line.length > 1) g.line(i.line, /footway|path|steps|cycleway/.test(i.t.highway) ? 2 : 4);
      }
    }
    return g;
  };
  const free = (z: Zone, [x, y]: Pt, r: number) => {
    const g = grid(z);
    if (g.taken(x, y) || !within(z, [x, y])) return false;
    for (let a = -r; a <= r; a += 2) for (let b = -r; b <= r; b += 2) if (a * a + b * b <= r * r && (g.taken(x + a, y + b) || !within(z, [x + a, y + b]))) return false;
    return true;
  };
  const claim = (z: Zone | undefined, p: Pt, r: number) => z && grid(z).line([[p[0] - 0.1, p[1]], p], r);
  const pathsOf = new Map(zones.map(z => [z, paths.filter(p => touches(p, z, 0) && p.line.some(q => within(z, q))).map(p => p.line)]));
  /** An empty place of the given radius, close to a path and not too far from the middle. */
  const spot = (z: Zone, r: number, salt: number): Pt | null => {
    let best: Pt | null = null;
    let score = Infinity;
    const near = pathsOf.get(z)!.flat();
    for (let n = 0; n < 1500; n++) {
      const p: Pt = [z.box[0] + (z.box[2] - z.box[0]) * chance(n, salt, 1), z.box[1] + (z.box[3] - z.box[1]) * chance(n, salt, 2)];
      if (!free(z, p, r + 1.5)) continue;
      const away = near.reduce((m, q) => Math.min(m, dist(p, q)), near.length ? Infinity : r);
      const s = Math.max(0, away - r) + dist(p, z.c) * 0.12;
      if (s < score) [best, score] = [p, s];
    }
    return best;
  };

  // ---------- rides ----------
  /** People waiting in line. */
  const queue = (p: Pt, r: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = chance(...p, 5) * 6.28 + i * 0.16;
      const q: Pt = [p[0] + Math.cos(a) * (r + 1 + (i % 2) * 0.7), p[1] + Math.sin(a) * (r + 1 + (i % 2) * 0.7)];
      put('person', q, angle(q, p), 1.7);
    }
  };
  const ride = (kind: Prop, p: Pt, size: number, zone?: Zone, turn = chance(...p) * 360) => {
    put(kind, p, turn, size);
    const r = reach[kind]!(size);
    claim(zone, p, r);
    if (/^(wheel|swans|chairs|pirate|drop|hammers|disc|autodrome|carousel)$/.test(kind)) {
      queue(p, r, 4 + Math.floor(chance(...p, 3) * 4));
      const a = chance(...p, 5) * 6.28 - 0.5;
      put('booth', [p[0] + Math.cos(a) * (r + 1.6), p[1] + Math.sin(a) * (r + 1.6)], (a * 180) / Math.PI, 1.7);
    }
  };
  for (const i of items) {
    const { t } = i;
    const kind = t.attraction;
    if (!kind && t.leisure !== 'playground' && !/^(theatre|bandstand)$/.test(t.amenity ?? t.leisure ?? '')) continue;
    const zone = zoneOf(i.c);
    const across = Math.sqrt(i.area);
    if (t.leisure === 'playground') {
      const a = chance(...i.c) * 6.28;
      const at = (r: number, b: number): Pt => [i.c[0] + Math.cos(a + b) * r, i.c[1] + Math.sin(a + b) * r];
      put('playtower', i.c, (a * 180) / Math.PI, 5.5);
      if (across > 14 || !i.area) {
        put('swings', at(7, 2), chance(...i.c, 1) * 360, 6);
        put('playslide', at(7, 4.2), chance(...i.c, 2) * 360, 5.4);
        put('seesaw', at(5, 0.4), chance(...i.c, 3) * 360, 2);
      }
    } else if (kind === 'big_wheel') ride('wheel', i.c, Number(t.height) || Math.max(28, across * 2.6), zone, Number(t.direction) || undefined);
    else if (kind === 'carousel') ride('carousel', i.c, Math.min(14, across || 11), zone);
    else if (kind === 'bumper_car') {
      // The two of thousands of square metres are karting tracks.
      if (i.area < 2000 && !t.building) ride('autodrome', i.c, Math.min(20, across || 18), zone);
    } else if (kind === 'amusement_ride') {
      const size = Math.min(16, across || 12);
      const small = size < 8.5;
      const which = NAMED[t.name] ?? (small ? (chance(...i.c) < 0.5 ? 'bouncy' : 'trampoline') : RIDES[Math.floor(chance(...i.c) * RIDES.length)]);
      if (!t.building) ride(which, i.c, small ? Math.min(size, 7) : size, zone);
    } else if (kind === 'maze') {
      if (zone && !indoors(i.c)) ride('maze', i.c, Math.min(38, across || 14), zone);
    } else if (kind === 'animal') {
      const found = SPECIES.find(([word]) => word.test(t.name ?? ''));
      // The hippopotamus house is on the map next to its two residents.
      if (zone?.park.k !== 'zoo' || !found || i.rings.length) continue;
      put('pen', i.c, 0, 15);
      put(found[1], i.c, chance(...i.c) * 360, found[2]);
    } else if (!kind && !t.building && zone) ride('stage', i.c, 14, zone, angle(i.c, zone.c));
  }

  // Heights are made up everywhere; the plan of one roller coaster is on the map.
  const coaster = (line: Pt[], top: number) => data.coasters.push(line.flatMap((p, i) => [p[0], hill(i / line.length, top), p[1]].map(v => Math.round(v * 10))));
  const track = items.find(i => i.t.roller_coaster === 'track' && i.line.length > 30);
  if (track) coaster(resample(track.line, 91).slice(0, -1), 16);
  const loop = (c: Pt, size: number): Pt[] =>
    Array.from({ length: 80 }, (_, i) => {
      const a = (i / 80) * Math.PI * 2;
      return [c[0] + Math.cos(a) * size * 0.5, c[1] + Math.sin(a) * size * 0.24 * (1 + 0.35 * Math.cos(a * 2))];
    });

  for (const [n, z] of zones.entries()) {
    const { about, park } = z;
    if (about.coaster) {
      const mapped = items.find(i => i.t.attraction === 'roller_coaster' && !i.rings.length && within(z, i.c));
      const at = mapped?.c ?? spot(z, about.coaster * 0.42, n);
      if (at) {
        coaster(loop(at, about.coaster), about.coaster * 0.24);
        claim(z, at, about.coaster * 0.42);
        queue([at[0], at[1] + about.coaster * 0.3], 1, 6);
      } else console.warn(`${park.n}: no room for a roller coaster`);
    }
    for (const [i, [kind, size]] of (about.extra ?? []).entries()) {
      const pen = park.k === 'zoo';
      const at = spot(z, pen ? size / 2 : reach[kind]!(size), n * 40 + i);
      if (!at) console.warn(`${park.n}: no room for ${kind}`);
      else if (pen) {
        put('pen', at, 0, size);
        claim(z, at, size / 2);
        for (const k of [-1, 1]) put(kind, [at[0] + k * 3.5, at[1] + k * 2], chance(...at, k) * 360, { giraffe: 4.4, elephant: 5.6 }[kind as 'giraffe'] ?? 2.4);
      } else ride(kind, at, size, z);
    }
    if (park.k === 'park' || park.k === 'fun') beds(z, n);
    if (/парк|park/i.test(park.n) && park.k !== 'beach' && z.area > 9000) gates(z);
  }

  /** Flower beds along the paths; in parks with rides also stalls with a couple of tables. */
  function beds(z: Zone, salt: number) {
    let since = 14;
    let n = 0;
    for (const line of pathsOf.get(z)!) {
      for (let i = 1; i < line.length; i++) {
        const l = dist(line[i - 1], line[i]);
        const [ux, uz] = [(line[i][0] - line[i - 1][0]) / l, (line[i][1] - line[i - 1][1]) / l];
        for (let s = 0; s < l; s += 6) {
          since += 6;
          if (since < 34) continue;
          const side = chance(s, l, salt) < 0.5 ? 1 : -1;
          const size = 3 + chance(s, l, salt + 1) * 2.5;
          const p: Pt = [line[i - 1][0] + ux * s - uz * side * (3.4 + size / 2), line[i - 1][1] + uz * s + ux * side * (3.4 + size / 2)];
          if (!free(z, p, size / 2)) continue;
          put('bed', p, chance(...p) * 360, size);
          claim(z, p, size / 2);
          since = 0;
          const q: Pt = [p[0] + ux * 9, p[1] + uz * 9];
          if (z.park.k !== 'fun' || ++n % 5 || !free(z, q, 3)) continue;
          put('popcorn', q, angle(p, q) - 90 * side, 1.9);
          for (const k of [3, 6.5]) put('cafe', [q[0] + ux * k, q[1] + uz * k], chance(k, l) * 360, 2.6);
          claim(z, q, 6);
        }
      }
    }
  }
  /** Up to two arches where paths leave the park, the first one at the nearest big street. */
  function gates(z: Zone) {
    const roads = items.filter(i => /^(primary|secondary|tertiary|trunk)$/.test(i.t.highway ?? '') && touches(i, z, 200)).flatMap(i => i.line);
    const found: { p: Pt; a: number; s: number }[] = [];
    for (const line of pathsOf.get(z)!) {
      for (let i = 1; i < line.length; i++) {
        if (within(z, line[i - 1]) === within(z, line[i])) continue;
        const [from, to] = within(z, line[i - 1]) ? [line[i - 1], line[i]] : [line[i], line[i - 1]];
        let [a, b] = [from, to];
        for (let k = 0; k < 12; k++) {
          const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (within(z, m)) a = m;
          else b = m;
        }
        found.push({ p: a, a: angle(from, to), s: roads.reduce((m, r) => Math.min(m, dist(r, a)), 1e4) });
      }
    }
    const open = found.sort((a, b) => a.s - b.s).filter(g => !buildingsAt(g.p, 5).length);
    const second = open.find(g => dist(g.p, open[0].p) > 150);
    for (const g of [open[0], second]) {
      if (!g) continue;
      put('gate', g.p, g.a, 8);
      data.signs.push(z.park.n.replace(/ \(.*\)/, '').replace(/^Аквапарк /, ''));
    }
  }

  // ---------- slides ----------
  let colour = 0;
  const slide = (line: Pt[], top: number, kind: ParksData['slides'][number]['t']) => {
    const smooth = resample(line, Math.max(12, Math.round(length(line) / 1.6)));
    data.slides.push({
      p: smooth.flatMap(([x, z], i) => {
        const u = i / (smooth.length - 1);
        // Steep at first, flat at the end, wide ones with a wave.
        const y = 0.45 + (top - 0.45) * (1 - u) ** 1.25 + (kind === 'wide' ? Math.sin(u * Math.PI * 4) * 0.35 * (1 - u) : 0);
        return [x, y, z].map(v => Math.round(v * 10));
      }),
      t: kind,
      c: colour++,
    });
  };
  // On the map slides start at a common platform and run down.
  const platforms: Pt[][][] = [];
  for (const i of items) {
    if (i.t.attraction !== 'water_slide' || i.rings.length) continue;
    const platform = platforms.find(s => dist(s[0][0], i.line[0]) < 9);
    if (platform) platform.push(i.line);
    else platforms.push([i.line]);
  }
  for (const lines of platforms) {
    const top = Math.max(4, Math.min(13, Math.max(...lines.map(length)) * 0.24));
    const middle = centroid(lines.map(l => l[0]));
    data.towers.push(...pack([middle]), Math.round(top * 10));
    // Straight lanes side by side are one wide slide.
    const apart = lines.filter((l, i) => l.length > 4 || !lines.slice(0, i).some(m => m.length <= 4 && dist(m.at(-1)!, l.at(-1)!) < 4));
    apart.forEach((l, i) => slide([middle, ...l.filter(p => dist(p, middle) > 1.5)], top, l.length > 4 ? (i % 2 ? 'flume' : 'tube') : 'wide'));
  }
  // Water parks whose slides are not on the map get a platform behind the biggest pool.
  for (const z of bathing) {
    const own = pools.filter(p => p.zone === z).sort((a, b) => b.area - a.area);
    if (!own[0] || own[0].area < 250 || platforms.some(s => within(z, s[0][0]))) continue;
    const { ring } = own[0];
    let best = { edge: ring[0], n: [1, 0] as Pt, room: 0, score: -1 };
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      const l = dist(a, b);
      if (l < 2) continue;
      const edge: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n: Pt = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (inside([edge[0] + n[0], edge[1] + n[1]], ring)) n = [-n[0], -n[1]];
      let room = 0;
      while (room < 26) {
        const p: Pt = [edge[0] + n[0] * (room + 2), edge[1] + n[1] * (room + 2)];
        if (!within(z, p) || indoors(p) || own.some(o => inside(p, o.ring))) break;
        room += 2;
      }
      if (room + l * 0.1 > best.score) best = { edge, n, room, score: room + l * 0.1 };
    }
    const run = Math.min(24, Math.max(11, best.room - 2));
    const top = run * 0.36;
    const at = (out: number, side: number): Pt => [best.edge[0] + best.n[0] * out - best.n[1] * side, best.edge[1] + best.n[1] * out + best.n[0] * side];
    data.towers.push(...pack([at(run, 0)]), Math.round(top * 10));
    slide([at(run, 0), at(run * 0.5, 0), at(-2.5, 0)], top, 'wide');
    slide([at(run, 0), at(run + 1, 4), at(run * 0.75, 6.5), at(run * 0.5, 3.2), at(run * 0.25, 6.5), at(-2.5, 4.5)], top, 'tube');
    if (own[0].area > 600) slide([at(run, 0), at(run + 1.5, -4.5), at(run * 0.6, -8), at(run * 0.45, -3.4), at(run * 0.2, -7), at(-2.5, -5)], top, 'flume');
  }
  const ends = data.slides.flatMap(s => [s.p.slice(-3), s.p.slice(-15, -12)]).map(([x, , z]): Pt => [x / 10, z / 10]);
  for (let i = 0; i < data.towers.length; i += 3) ends.push([data.towers[i] / 10, data.towers[i + 1] / 10]);

  // ---------- around and in the pools ----------
  for (const { ring, zone, area } of pools) {
    const beach = zone?.park.k === 'beach';
    const box = extent(ring);
    const close = pools.filter(q => {
      const b = extent(q.ring);
      return b[0] < box[2] + 8 && b[2] > box[0] - 8 && b[1] < box[3] + 8 && b[3] > box[1] - 8;
    });
    const side = Math.sign(signedArea(ring));
    let since = 1;
    let n = 0;
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      const l = dist(a, b);
      const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const out: Pt = [uz * side, -ux * side];
      for (let s = 0.5; s < l; s += 0.5) {
        since += 0.5;
        if (since < 1.7 || (!zone && n >= 4)) continue;
        const o = beach ? 5 : 3.1;
        const p: Pt = [a[0] + ux * s + out[0] * o, a[1] + uz * s + out[1] * o];
        const wet = close.some(q => inside(p, q.ring) || resample([...q.ring, q.ring[0]], 60).some(v => dist(v, p) < 1.6));
        if (wet || (zone && !beach && !within(zone, p)) || ends.some(e => dist(e, p) < 5) || indoors(p)) continue;
        since = 0;
        // Every fifth place is left as a way to the water.
        if (n++ % 5 === 4) continue;
        put('lounger', p, angle(out, [0, 0]), 2);
        if (n % 2) put('umbrella', [p[0] + out[0] * 0.9 + ux * 0.85, p[1] + out[1] * 0.9 + uz * 0.85], n * 40, 2.5);
      }
    }
    const heads = zone ? Math.min(40, Math.round(area / (beach ? 90 : 38))) : 0;
    for (let i = 0, k = 0; i < heads * 4 && k < heads; i++) {
      const p: Pt = [box[0] + (box[2] - box[0]) * chance(i, ring[0][0], 7), box[1] + (box[3] - box[1]) * chance(i, ring[0][1], 8)];
      if (!inside(p, ring) || ring.some(v => dist(v, p) < 1)) continue;
      const float = k++ % 5 === 4;
      put(float ? 'ring' : 'swimmer', p, chance(i, k) * 360, float ? 1.1 : 0.5);
    }
  }

  // ---------- lakes ----------
  const hire = zones.filter(z => BOATS.includes(z.id));
  for (const lake of items.filter(i => i.t.natural === 'water' && i.area > 3000 && hire.some(z => touches(i, z, 0) && i.rings.some(r => r.some(p => within(z, p)))))) {
    const ring = [...lake.rings].sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0];
    const box = extent(ring);
    const shore = resample([...ring, ring[0]], 200);
    const placed: Pt[] = [];
    for (let i = 0; i < 600 && placed.length < 9; i++) {
      const p: Pt = [box[0] + (box[2] - box[0]) * chance(i, 3), box[1] + (box[3] - box[1]) * chance(i, 4)];
      if (!inside(p, ring) || shore.some(q => dist(q, p) < 11) || placed.some(q => dist(q, p) < 18)) continue;
      placed.push(p);
      put('swanboat', p, chance(i, 9) * 360, 3.1);
    }
  }

  const garden = zones.find(z => z.id === JAPANESE);
  const pond = garden && items.filter(i => i.t.natural === 'water' && i.rings.length && within(garden, i.c)).sort((a, b) => b.area - a.area)[0];
  if (garden && pond) {
    // The bridge crosses the pond at its narrowest place.
    const ring = resample([...pond.rings[0], pond.rings[0][0]], 81).slice(0, -1);
    let [best, a, b] = [Infinity, ring[0], ring[40]];
    for (let i = 0; i < 80; i++) for (let j = i + 24; j <= i + 56 && j < 80; j++) if (dist(ring[i], ring[j]) < best) [best, a, b] = [dist(ring[i], ring[j]), ring[i], ring[j]];
    put('bridge', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], angle(a, b), best + 4);
    for (let i = 0; i < 80; i += 16) {
      const l = dist(ring[i], pond.c);
      put('lantern', [ring[i][0] + ((ring[i][0] - pond.c[0]) / l) * 1.8, ring[i][1] + ((ring[i][1] - pond.c[1]) / l) * 1.8], i * 5, 1);
    }
    const tea = spot(garden, 4.5, 77);
    if (tea) put('teahouse', tea, angle(tea, pond.c), 6);
  }

  // ---------- small railways ----------
  const rest = items.filter(i => i.t.railway === 'narrow_gauge' && i.line.length > 1).map(i => i.line);
  while (rest.length) {
    const chain = [rest.pop()!];
    for (let grown = true; grown; ) {
      grown = false;
      for (const [k, w] of rest.entries()) {
        const meets = (l: Pt[]) => [l[0], l.at(-1)!].some(e => dist(e, w[0]) < 0.5 || dist(e, w.at(-1)!) < 0.5);
        if (!meets(chain.at(-1)!) && !meets(chain[0])) continue;
        if (meets(chain.at(-1)!)) chain.push(w);
        else chain.unshift(w);
        rest.splice(k, 1);
        grown = true;
        break;
      }
    }
    data.rails.push(pack(joinRoute(chain)));
  }
  return data;
}

/** `n` points at equal steps along a line. */
export function resample(line: Pt[], n: number): Pt[] {
  const total = length(line);
  const out: Pt[] = [];
  let [i, done] = [1, 0];
  for (let k = 0; k < n; k++) {
    const s = (total * k) / (n - 1);
    while (i < line.length - 1 && done + dist(line[i - 1], line[i]) < s) done += dist(line[i - 1], line[i++]);
    const t = Math.min(1, (s - done) / (dist(line[i - 1], line[i]) || 1));
    out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]);
  }
  return out;
}

if (process.argv[1]?.endsWith('parks.ts')) {
  const CACHE = new URL('../data-cache/', import.meta.url);
  const OUT = new URL('../../frontend/public/city/', import.meta.url);
  const elements = new Map<string, Element>();
  for (const file of readdirSync(CACHE).filter(f => /^(\d_\d(\.street)?|places|parks)\.json$/.test(f))) {
    for (const e of JSON.parse(readFileSync(new URL(file, CACHE), 'utf8')).elements as Element[]) elements.set(`${e.type}${e.id}`, e);
  }
  const data = parks(elements.values());
  const text = JSON.stringify(data);
  writeFileSync(new URL('parks.json', OUT), text);

  const search = new URL('search.json', OUT);
  const names: SearchEntry[] = JSON.parse(readFileSync(search, 'utf8'));
  const known = new Set(names.map(e => e[0]));
  for (const { n, p } of data.parks) if (!known.has(n)) names.push([n, ...(centroid(unpack(p[0])).map(Math.round) as Pt)]);
  writeFileSync(search, JSON.stringify(names));

  // Trees were planted before anybody knew about the rides.
  const spots: [x: number, z: number, r: number][] = [];
  for (const [kind, list] of Object.entries(data.props) as [Prop, number[]][]) {
    const r = reach[kind];
    if (r) for (let i = 0; i < list.length; i += 4) spots.push([list[i] / 10, list[i + 1] / 10, r(list[i + 3] / 10) + 2]);
  }
  for (const line of [...data.coasters, ...data.slides.map(s => s.p)]) for (let i = 0; i < line.length; i += 3) spots.push([line[i] / 10, line[i + 2] / 10, 4]);
  const pools = data.pools.map(p => unpack(p.p));
  for (const r of pools) for (const [x, z] of resample([...r, r[0]], 60)) spots.push([x, z, 5]);
  let cut = 0;
  for (const file of readdirSync(OUT).filter(f => /^-?\d+_-?\d+\.json$/.test(f))) {
    const [ox, oz] = file.slice(0, -5).split('_').map(v => Number(v) * 1000);
    const near = spots.filter(([x, z, r]) => x > ox - r && x < ox + 1000 + r && z > oz - r && z < oz + 1000 + r);
    const wet = pools.filter(r => r.some(([x, z]) => x > ox - 200 && x < ox + 1200 && z > oz - 200 && z < oz + 1200));
    if (!near.length) continue;
    const cell = JSON.parse(readFileSync(new URL(file, OUT), 'utf8'));
    const before = cell.trees.length;
    cell.trees = unpack(cell.trees).filter(([x, z]) => !near.some(([sx, sz, r]) => Math.hypot(sx - ox - x, sz - oz - z) < r) && !wet.some(r => inside([x + ox, z + oz], r))).flatMap(p => p.map(v => Math.round(v * 10)));
    if (cell.trees.length === before) continue;
    cut += (before - cell.trees.length) / 2;
    writeFileSync(new URL(file, OUT), JSON.stringify(cell));
  }
  console.log(`${data.parks.length} parks, ${data.pools.length} pools, ${data.slides.length} slides, ${data.coasters.length} roller coasters, ${data.rails.length} small railways, ${cut} trees cut, ${(text.length / 1e3).toFixed(0)} kB`);
  console.log(Object.entries(data.props).map(([k, v]) => `${k} ${v.length / 4}`).join(', '));
}
