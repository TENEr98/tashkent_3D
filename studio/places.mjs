// Words become a place that can be shown: a name, an address, a metro station, or two numbers. Needs no browser: it reads the same files the city is made of.
import { existsSync, readFileSync } from 'node:fs';
import { buildingGeometry } from '../engine/ground/geometry.ts';
import { arena } from '../engine/ground/landmark.ts';
import { contains, parkAt } from '../engine/ground/parks-layout.ts';
import { sloped } from '../engine/ground/sight.ts';
import { cellKey, cellOrigin } from '../engine/types.ts';
import { normalize } from '../engine/words.ts';
import { PLACES } from '../src/content/places.ts';
import { find, findAddress, prepare, prepareStreets, STREET } from '../src/ui/find.ts';
import { LANDMARKS } from '../tashkent/landmarks/index.ts';
import { entrance } from '../tashkent/metro.ts';
import { DESIGNS } from '../tashkent/stations.ts';

const read = file => JSON.parse(readFileSync(new URL(`../public/city/${file}.json`, import.meta.url), 'utf8'));
/** Every file is read once, and only when it is asked for. */
const files = new Map();
const city = file => files.get(file) ?? files.set(file, read(file)).get(file);

const FLOOR = 3.1;
const degrees = (x, z) => (Math.atan2(x, -z) * 180) / Math.PI;
/** Points of an outline or a line, one after another, in metres of the city. */
const points = (p, [ox, oz] = [0, 0]) => Array.from({ length: p.length / 2 }, (_, i) => [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10]);
/** The point of a stretch nearest to a place. */
function nearest([ax, az], [bx, bz], x, z) {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return [ax + dx * t, az + dz * t];
}
const edges = ring => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
/** Metres from an outline to a place outside of it. */
const gap = (ring, x, z) => Math.min(...edges(ring).map(([a, b]) => { const [px, pz] = nearest(a, b, x, z); return Math.hypot(px - x, pz - z); }));
/** A rectangle: its middle, how long it is towards `heading` (degrees from east to south) and how wide across. */
function rectangle(x, z, heading, [back, ahead], [left, right]) {
  const [c, s] = [Math.cos((heading * Math.PI) / 180), Math.sin((heading * Math.PI) / 180)];
  return [[back, left], [ahead, left], [ahead, right], [back, right]].flatMap(([u, v]) => [x + u * c - v * s, z + u * s + v * c]);
}

/** Squares within so many metres of a place: the houses, small streets and paths, pavements, parked cars, and all that stands like a post: trees, lamps, signs. */
function squares(x, z, reach) {
  const [[x0, z0], [x1, z1]] = [[x - reach, z - reach], [x + reach, z + reach]].map(p => cellKey(...p).split('_').map(Number));
  const found = [];
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
    const key = `${i}_${j}`;
    const own = existsSync(new URL(`../public/city/${key}.json`, import.meta.url)) ? city(key) : {};
    const { roads = [], pavements = [], trees = [], lamps = [], signs = [], boards = [], parked = [] } = own;
    // Of lamps and signs every third or fourth number is a direction or a kind.
    const posts = [...trees, ...lamps.filter((_, i) => i % 3 < 2), ...signs.filter((_, i) => i % 4 === 1 || i % 4 === 2), ...boards.flatMap(b => [b.x, b.z])];
    found.push({ corner: cellOrigin(key), houses: [...(city('overview')[key]?.buildings ?? []), ...(own.buildings ?? [])], roads: roads.filter(r => !r.y), pavements, posts, parked });
  }
  return found;
}

/** The house one means by this point: the one around it, or else the nearest within `reach` metres. */
function house(x, z, reach) {
  // Houses stick out of the square they belong to.
  const near = squares(x, z, 300).flatMap(({ corner: [ox, oz], houses }) => houses.flatMap(b => {
    const [lx, lz] = [(x - ox) * 10, (z - oz) * 10];
    if (contains(b.p, lx, lz)) return [{ b, away: 0, ring: points(b.p, [ox, oz]) }];
    if (!b.p.some((v, i) => i % 2 === 0 && Math.abs(v - lx) < 600 && Math.abs(b.p[i + 1] - lz) < 600)) return [];
    const ring = points(b.p, [ox, oz]);
    return [{ b, away: gap(ring, x, z), ring }];
  })).sort((a, b) => a.away - b.away);
  if (!(near[0]?.away <= reach)) return null;
  const size = ring => Math.abs(edges(ring).reduce((sum, [[ax, az], [bx, bz]]) => sum + ax * bz - bx * az, 0));
  const { ring, b } = near.filter(n => n.away === near[0].away).reduce((a, b) => (size(b.ring) > size(a.ring) ? b : a));
  // A tower and the lower floors around it are one house.
  const parts = near.filter(n => n.ring === ring || contains(ring.flat(), ...middle(n.ring)));
  const walls = Math.max(...parts.map(({ b }) => b.h)) / 10;
  // A dome, a minaret or a chimney may stand high over the walls.
  const { geometry } = buildingGeometry(parts.map(({ b }) => b));
  geometry.computeBoundingBox();
  return { p: ring.flat(), h: geometry.boundingBox.max.y, walls, sloped: sloped(b) || undefined, floors: Math.max(1, Math.round((walls - 0.6) / FLOOR)), since: b.y };
}

/** Where people walk around a place: the pavements, footpaths and the edges of small streets, x and z by turns. One point is enough for every ten degrees at every distance. */
function walks(x, z, reach) {
  const found = new Map();
  const walk = (line, aside = 0) => line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i];
    const length = Math.hypot(bx - ax, bz - az);
    for (let at = Math.min(2, length / 2), away; at < length; at += Math.max(4, away / 20)) {
      const [px, pz] = [ax + ((bx - ax) * at) / length - ((bz - az) * aside) / length, az + ((bz - az) * at) / length + ((bx - ax) * aside) / length];
      away = Math.hypot(px - x, pz - z);
      const from = `${Math.round(degrees(px - x, pz - z) / 10)} ${Math.round(Math.log(away) * 5)}`;
      if (away < reach && !found.has(from)) found.set(from, [Math.round(px * 10) / 10, Math.round(pz * 10) / 10]);
    }
  });
  for (const { corner, roads, pavements } of squares(x, z, reach)) {
    for (const p of pavements) walk(points(p, corner));
    for (const { p, c, w } of roads) {
      if (c === 3) walk(points(p, corner));
      if (c === 0) for (const side of [-1, 1]) walk(points(p, corner), side * Math.max(0, w / 20 - 0.6));
    }
  }
  return [...found.values()].flat();
}

/** What could come before the lens, around the place itself and around everybody who looks at it: trunks, lamps and traffic lights, x and z by turns, and parked cars with their directions. */
function obstacles(x, z, reach, stands) {
  const by = new Set(stands.flatMap((sx, i, all) => (i % 2 ? [] : [-8, 0, 8].flatMap(dx => [-8, 0, 8].map(dz => `${Math.round((sx + dx) / 8)} ${Math.round((all[i + 1] + dz) / 8)}`)))));
  const near = ([px, pz]) => Math.hypot(px - x, pz - z) < 120 || by.has(`${Math.round(px / 8)} ${Math.round(pz / 8)}`);
  const threes = list => Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3));
  // The lights themselves hang over the road, at the end of an arm.
  const lights = threes(city('transport').posts).flatMap(([px, pz, turn]) => [[px, pz], [px + 3.2 * Math.sin((turn * Math.PI) / 180), pz - 3.2 * Math.cos((turn * Math.PI) / 180)]]);
  const around = squares(x, z, reach);
  return {
    posts: [...around.flatMap(({ corner, posts }) => points(posts, corner)), ...lights].filter(near).flat(),
    parked: around.flatMap(({ corner: [ox, oz], parked }) => threes(parked).map(([px, pz, turn]) => [ox + px / 10, oz + pz / 10, turn])).filter(near).flat(),
  };
}

/** Main streets of the whole city: one can begin kilometres away from the place it passes. */
let avenues;
const mains = () => (avenues ??= Object.entries(city('overview')).flatMap(([key, { roads = [] }]) => roads.filter(r => r.c < 2 && !r.y).map(r => ({ line: points(r.p, cellOrigin(key)), width: r.w / 10, c: r.c }))));

/** The street something stands on: its middle line, x and z by turns, how many metres along it the place is, and its width. For a high house a main street counts even when a lane or a driveway is nearer; a low one is not seen from there. */
function street(ring, h) {
  const [x, z] = middle(ring);
  const by = ({ line }) => line.some(([px, pz]) => Math.abs(px - x) < 500 && Math.abs(pz - z) < 500);
  const all = [...mains(), ...squares(x, z, 200).flatMap(({ corner, roads }) => roads.filter(r => r.c === 0).map(r => ({ line: points(r.p, corner), width: r.w / 10, c: 0 })))].filter(by);
  let best = null;
  for (const road of all) for (const [i, b] of road.line.slice(1).entries()) {
    const [px, pz] = nearest(road.line[i], b, x, z);
    const away = ring.length > 1 ? gap(ring, px, pz) : Math.hypot(px - x, pz - z);
    const worse = away - (road.c ? Math.min(60, h * 4) : road.width > 5 ? 0 : -Math.min(40, h * 3));
    if (away < 150 && !(worse >= best?.worse)) best = { worse, road, px, pz };
  }
  if (!best) return undefined;
  const { road, px, pz } = best;
  // On the map a street is cut into pieces: it goes on where another begins and runs in much the same direction.
  const left = new Set(all);
  left.delete(road);
  const grow = line => {
    for (let last = line.at(-1); Math.hypot(last[0] - x, last[1] - z) < 300; last = line.at(-1)) {
      const course = ([ax, az], [bx, bz]) => degrees(bx - ax, bz - az);
      const on = [...left].flatMap(one => [one.line, [...one.line].reverse()].map(l => ({ one, l }))).find(({ l }) => Math.hypot(l[0][0] - last[0], l[0][1] - last[1]) < 1 && Math.cos(((course(l[0], l[1]) - course(line.at(-2), last)) * Math.PI) / 180) > 0.8);
      if (!on) break;
      left.delete(on.one);
      line.push(...on.l.slice(1));
    }
    return line;
  };
  const line = grow(grow([...road.line]).reverse());
  let [at, least, gone] = [0, Infinity, 0];
  for (const [i, b] of line.slice(1).entries()) {
    const [qx, qz] = nearest(line[i], b, px, pz);
    const off = Math.hypot(qx - px, qz - pz);
    if (off < least) [at, least] = [gone + Math.hypot(qx - line[i][0], qz - line[i][1]), off];
    gone += Math.hypot(b[0] - line[i][0], b[1] - line[i][1]);
  }
  return { p: line.flat().map(v => Math.round(v * 10) / 10), at, width: road.width, x: px, z: pz };
}
const middle = ring => { const [xs, zs] = [0, 1].map(k => ring.map(q => q[k])); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; };

/** A house looks at its street with the wall that is turned to it most. */
function front(ring, line) {
  const around = edges(ring).map(([[ax, az], [bx, bz]]) => ({ x: (ax + bx) / 2, z: (az + bz) / 2, nx: bz - az, nz: ax - bx, length: Math.hypot(bx - ax, bz - az) }));
  const out = Math.sign(edges(ring).reduce((sum, [[ax, az], [bx, bz]]) => sum + ax * bz - bx * az, 0)) || 1;
  const long = Math.max(...around.map(e => e.length)) / 4;
  const faces = around.filter(e => e.length >= long).map(e => ({ ...e, turned: (out * (e.nx * (line.x - e.x) + e.nz * (line.z - e.z))) / e.length / Math.hypot(line.x - e.x, line.z - e.z) }));
  const best = faces.reduce((a, b) => (b.turned > a.turned ? b : a));
  return degrees(out * best.nx, out * best.nz);
}

// shortcut: places of community/ are not known by their names here, read their place.json when the first of them comes.
const landmarks = () => [...LANDMARKS, ...city('transport').stadiums.map(arena)];
const stops = () => city('transport').metro.flatMap(line => line.stops.map(([name, x, z]) => ({ name: `Станция «${name}»`, stop: name, line, x, z })));
/** In the shape of search.json. */
const famous = () => landmarks().map(({ name, clear: [[x, z]] }) => [name, x, z]);
const familiar = PLACES.map(([name, x, z]) => [name, x, z]);
const metro = () => stops().map(({ name, stop, x, z }) => [name, x, z, `метро ${DESIGNS[stop]?.latin ?? ''} metro`]);

/** The way in from the street, or all of the station where the line runs above the ground. */
function station({ name, stop, line, x, z }) {
  const { halls = [] } = line;
  for (let i = 0; i < halls.length; i += 4) {
    const [hx, hz, heading, length] = halls.slice(i, i + 4);
    if (Math.hypot(hx - x, hz - z) > 130) continue;
    // As in models.station(). Seen from its long side, the one in the sun.
    return { name, face: Math.cos((heading * Math.PI) / 180) > 0 ? heading + 180 : heading, p: rectangle(hx, hz, heading, [-length / 2, length / 2], [-9.4, 9.4]), h: 15 };
  }
  const doors = city('transport').entrances;
  const [door] = Array.from({ length: doors.length / 3 }, (_, i) => doors.slice(i * 3, i * 3 + 3)).sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
  // As in stationEntrances.ts: people come from the back.
  return { name, p: rectangle(...door, [-4.6, 4.4], [-2.4, 3]), h: { stairs: 4.7, canopy: 5.4, house: 5, lift: 8.7 }[entrance(stop, line.name)], face: door[2] - 90 };
}

/** All that has to be known about what stands at a point to choose a view of it. */
function describe(name, x, z) {
  const landmark = landmarks().find(l => l.name === name) ?? LANDMARKS.find(l => l.clear.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r));
  if (landmark) return around({ name: landmark.name, landmark: true, p: rectangle(...landmark.clear[0].slice(0, 2), 0, [-20, 20], [-20, 20]), h: 400, face: degrees(...landmark.face) });
  const stop = stops().find(s => s.name === name);
  if (stop) return around(station(stop));
  const road = normalize(name).search(STREET) >= 0;
  const here = house(x, z, 0);
  const park = parkAt(city('parks').parks, x, z);
  // The point of every fourth park is in some small house inside it.
  const same = park && [[park.n, name], [name, park.n]].some(([a, b]) => normalize(a).includes(normalize(b)));
  if (park && (same || (!here && /парк|сквер|сад|аллея|bog|xiyobon|park/i.test(name)))) {
    // Higher than its trees: they belong to it and hide nothing.
    return around({ name, p: points(park.p.find(p => contains(p, x * 10, z * 10))).flat(), h: 20, heart: [x, z] });
  }
  if (here) return around({ name, ...here });
  if (!road) {
    const near = house(x, z, 12);
    if (near) return around({ name, ...near });
  }
  return around({ ...square(x, z), name, road });
}
/** A piece of the ground with people and trees on it. */
export const square = (x, z) => ({ name: `${x},${z}`, x, z, p: rectangle(x, z, 0, [-12, 12], [-12, 12]), h: 12 });

function around(place) {
  const ring = Array.from({ length: place.p.length / 2 }, (_, i) => place.p.slice(i * 2, i * 2 + 2));
  const [x, z] = middle(ring);
  const line = place.road ? street([[x, z]], 0) : street(ring, place.h);
  const wide = Math.max(...ring.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  const { road, ...rest } = place;
  const reach = Math.min(700, 40 + wide * 2.5 + place.h * 1.6);
  const stands = walks(x, z, reach);
  return {
    ...rest, x, z, line,
    face: place.face ?? (place.floors && line ? front(ring, line) : undefined),
    street: road || undefined,
    walks: stands, ...obstacles(x, z, reach, stands),
  };
}

/** How many letters have to be changed to get one word from another. */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Three names that look most like what was typed. */
function similar(text, names) {
  const words = normalize(text).split(/[\s,:]+/).filter(Boolean);
  const seen = words.map(() => new Map());
  // A word that is only begun is as good as the whole of it.
  const miss = (i, word) => seen[i].get(word) ?? seen[i].set(word, Math.min(apart(words[i], word), apart(words[i], word.slice(0, words[i].length)) + 0.3) / words[i].length).get(word);
  const best = names.map(([name, x, z, alt = '']) => {
    const own = normalize(`${name} ${alt}`).split(/[\s,]+/).filter(Boolean);
    return { name, miss: words.reduce((sum, _, i) => sum + Math.min(...own.map(word => miss(i, word))), 0) + own.length * 0.01 };
  }).sort((a, b) => a.miss - b.miss);
  return [...new Set(best.slice(0, 40).map(b => b.name))].slice(0, 3);
}

/** Finds what the words mean. `others` are the places that could have been meant as well. Says what is similar when there is no such place. */
export function place(text) {
  const words = text.trim();
  const named = list => find(prepare(list), words, 6);
  // A station has to be called one: a square, a street and a district are known by the same names.
  const stations = named(metro());
  const said = /станц|метро|metro|bekat|station/i.test(words) ? stations : [];
  const found = [...named(famous()), ...named(familiar), ...said, ...findAddress(city('addresses'), prepareStreets(city('addresses')), words), ...named(city('search')), ...stations];
  if (!found.length) {
    const number = normalize(words.split(/\s+/).at(-1));
    const houses = /^\d/.test(number) ? Object.entries(city('addresses')).flatMap(([name, list]) => list.map(([n, x, z]) => [`${name}, ${n}`, x, z])) : [];
    const same = houses.filter(([name]) => normalize(name).endsWith(` ${number}`));
    const names = same.length ? same : houses.length ? houses : [...famous(), ...familiar, ...metro(), ...city('search')];
    throw new Error(`«${words}» в городе не нашлось. Похоже на это: ${similar(words, names).join('; ')}`);
  }
  const [[name, x, z], ...others] = found;
  return { ...describe(name, x, z), others: [...new Set(others.map(([n, ox, oz]) => `${n} (${ox},${oz})`))] };
}

/** What stands at a point of the city. */
export const spot = (x, z) => describe(`${x},${z}`, x, z);
