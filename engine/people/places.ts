import { chance, type Occasion, type Place, placeOf, roomIn, useOf, usual, type When, WHOLE } from './errands.ts';
import { hoursOf, openAt } from '../hours.ts';
import { entrancesOf, KERB } from '../ground/geometry.ts';
import { type Park, type ParksData, type Prop, reach } from '../ground/parks-layout.ts';
import type { Motion } from './motions.ts';
import type { Dressed } from '../ground/furnish.ts';
import { type Building, cellKey, Kind, type SearchEntry, type Transport } from '../types.ts';
import { FREE, type Ground, LANE, MODEL, PAVED, type Quarter, ROAD, THING, TRUNK, WALL, WATER, type Way, Ways } from './ways.ts';

/** Where a walk begins or ends: a node of the ways and the last steps from it, x, z, y by turns. */
export interface Spot { node: number; tail: number[]; /** Whoever comes here is seen no more. */ door: boolean; /** Where those who stay look, radians. */ turn: number; seats?: Seat[] }
/** A place to sit, and the steps to it from the end of the way, x, z, y by turns. */
export interface Seat { x: number; z: number; y: number; turn: number; motion: Motion; steps: number[] }
export interface Where {
  id: number;
  place: Place;
  /** Whom it holds, as in useOf. */
  size: number;
  x: number;
  z: number;
  name?: string;
  /** What the map says of its opening hours. */
  hours?: string;
  spots: Spot[];
  /** The topchans of a teahouse. */
  tables?: Spot[];
  event?: Occasion;
  /** Metres that are left to go beyond the plan. */
  beyond?: number;
}
/** A topchan, where its open side looks, radians, and the teahouse it belongs to. */
export interface Table { x: number; z: number; angle: number; name?: string }

/** What the city knows of itself and matters to those on foot; it grows as the files arrive. */
export interface Atlas {
  quarters: Map<string, Quarter>;
  transport?: Transport;
  /** Where buses stand. */
  halts: { x: number; z: number }[];
  /** Which entrances of the metro are open stairs. */
  pits: boolean[];
  /** Outlines of the building sites where people are at work, decimetres. */
  sites: number[][];
  parks?: ParksData;
  /** Kiosks and bins, swings and garages, walls with their gates, by square. */
  things: Map<string, Dressed>;
  /** Models of famous places, whose walls are not quite those of the map: where they stand, their topchans, and the squares they take, found out when first needed. */
  models: { x: number; z: number; topchans: Table[]; shape: () => number[]; points?: number[]; /** Those who meet the guests of a feast. */ hosts?: { x: number; z: number }[]; /** How high one stands there. */ floor?: (x: number, z: number) => number }[];
  names: SearchEntry[];
  /** Opening hours of the map, by "x,z" of a name. */
  hours?: Map<string, string>;
  sights: { name: string; clear: [x: number, z: number, radius: number][]; face: readonly [number, number] }[];
  occasions: Occasion[];
  /** Every place of the city that has a name or a sign, for those who go further than the plan reaches. */
  known?: Map<Place, { x: number; z: number; name?: string }[]>;
}

type Door = [x: number, z: number, dx: number, dz: number, /** An open wicket: behind it one is not out of sight yet. */ open?: true];
interface House { b: Building; ox: number; oz: number; x: number; z: number; room: number; use: { place: Place; size: number } | null; doors?: Door[]; spots?: Spot[]; places: Place[] }

/**
 * Mats of a topchan: metres towards its open side and to the right for whoever looks out of it, where one looks, radians
 * from there, and height. The middle of the back is the place of honour: it is kept for the visitor of the site.
 */
const MATS = [[0.55, 0.8, -1, 0.62], [0.55, -0.8, 1, 0.62], [0, 0.8, -1, 0.62], [0, -0.8, 1, 0.62], [-0.62, 0.55, 0, 0.7], [-0.62, -0.55, 0, 0.7]].map(([ahead, aside, turn, y]) => [ahead, aside, (turn * Math.PI) / 2, y]);
/** Turns places given ahead of something and to its right into places of the city. */
const placed = (x: number, z: number, angle: number) => (ahead: number, aside: number): [number, number] => [x + Math.cos(angle) * ahead - Math.sin(angle) * aside, z + Math.sin(angle) * ahead + Math.cos(angle) * aside];

/** Nobody is expected to walk further, metres. */
export const FAR = 420;
const RAD = Math.PI / 180;
const SQUARE = 60;

const inside = (p: number[], x: number, z: number) => {
  let within = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) within = !within;
  return within;
};
/** From a point to an outline, nothing for those within. */
function gap(p: number[], x: number, z: number) {
  if (inside(p, x, z)) return 0;
  let least = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [dx, dz] = [p[i] - p[j], p[i + 1] - p[j + 1]];
    const t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1)));
    least = Math.min(least, Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t));
  }
  return least;
}
/** Area and middle of an outline, in its own units. */
function measure(p: number[]) {
  let [area, x, z] = [0, 0, 0];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    area += p[j] * p[i + 1] - p[i] * p[j + 1];
    x += p[i];
    z += p[i + 1];
  }
  return { area: Math.abs(area) / 2, x: (x * 2) / p.length, z: (z * 2) / p.length };
}

/** Sorts all places of the city by what they are, bit by bit. */
export function* know(atlas: Atlas): Generator<void> {
  const known: NonNullable<Atlas['known']> = new Map();
  const add = (place: Place, x: number, z: number, name?: string) => {
    const list = known.get(place);
    if (list) list.push({ x, z, name });
    else known.set(place, [{ x, z, name }]);
  };
  for (const [i, [name, x, z, more]] of atlas.names.entries()) {
    const place = placeOf(`${name} ${more ?? ''}`);
    if (place) add(place, x, z, name);
    if (i % 50 === 0) yield;
  }
  for (const { x, z } of atlas.halts) add('stop', x, z);
  const { entrances = [] } = atlas.transport ?? {};
  for (let i = 0; i < entrances.length; i += 3) add('metro', entrances[i], entrances[i + 1]);
  for (const { n, p } of atlas.parks?.parks ?? []) add('park', p[0][0] / 10, p[0][1] / 10, n);
  atlas.known = known;
}

/** The part of the city around the viewer as those on foot know it: ways, and places worth going to. */
export class Neighbourhood {
  readonly ways: Ways;
  places: Where[] = [];
  kinds = new Map<Place, Where[]>();
  tables: Table[] = [];
  private atlas: Atlas;
  /** Nodes at the edge of the plan. */
  private edge: number[] = [];

  constructor(atlas: Atlas, x: number, z: number, half: number) {
    this.atlas = atlas;
    this.ways = new Ways(x, z, half);
  }

  private near = (x: number, z: number) => Math.abs(x - this.ways.x) < this.ways.half - 8 && Math.abs(z - this.ways.z) < this.ways.half - 8;

  private add(place: Place, size: number, x: number, z: number, spots: Spot[], name?: string) {
    if (!spots.length) return null;
    const where: Where = { id: Math.round(x * 10) * 7919 + Math.round(z * 10) * 31 + place.charCodeAt(0) * 3 + place.charCodeAt(1), place, size, x, z, name, spots, hours: this.atlas.hours?.get(`${x},${z}`) };
    this.places.push(where);
    const kind = this.kinds.get(place);
    if (kind) kind.push(where);
    else this.kinds.set(place, [where]);
    return where;
  }
  /** One spot, or none when there is no way to it. */
  private spot(x: number, z: number, rest: Partial<Spot> = {}, far = 32): Spot[] {
    const here = this.ways.ground.at(x, z);
    if (!this.near(x, z) || (here >= WATER && here !== THING)) return [];
    const node = this.ways.add(x, z);
    return this.ways.tie(node, far, 3) ? [{ node, tail: [], door: false, turn: 0, ...rest }] : [];
  }
  private doors(h: House) {
    return (h.doors ??= this.gate(h) ?? entrancesOf(h.b).map(([x, z, dx, dz]) => [h.ox + x, h.oz + z, dx, dz]));
  }
  /** Who lives behind a wall comes out of its gate. */
  private gate({ b, ox, oz, x, z }: House): Door[] | null {
    let [best, least] = [null as Dressed['gates'][number] | null, 25];
    if (b.k === Kind.house) for (const gate of this.atlas.things.get(cellKey(ox + 1, oz + 1))?.gates ?? []) {
      const away = Math.hypot(gate[0] - x, gate[1] - z);
      if (away < least) [best, least] = [gate, away];
    }
    return best && [[...best, true]];
  }
  private entrances(h: House) {
    if (h.spots) return h.spots;
    h.spots = [];
    // One goes in as far as the wall hides the whole of them.
    for (const [x, z, dx, dz, open] of this.doors(h)) if (h.spots.length < 4) {
      const [ix, iz] = [x - dx * 0.7, z - dz * 0.7];
      h.spots.push(...this.spot(x + dx * 1.1, z + dz * 1.1, { door: true, tail: [ix, iz, 0, ...(open ? [ix + dz * 2.4, iz - dx * 2.4, 0] : [])] }));
    }
    return h.spots;
  }

  /** Draws the plan bit by bit, so that no frame waits for it. */
  *survey(): Generator<void> {
    const { ways, near, atlas } = this;
    const { transport: t } = atlas;
    const quarters = [...atlas.quarters.values()].filter(({ ox, oz }) => Math.abs(ox + 500 - ways.x) < ways.half + 900 && Math.abs(oz + 500 - ways.z) < ways.half + 900);
    const houses: House[] = [];
    const squares = new Map<string, House[]>();
    let count = 0;
    for (const { ox, oz, cell } of quarters) for (const b of cell.buildings) {
      if (++count % 250 === 0) yield;
      const { area, x, z } = measure(b.p);
      const h: House = { b, ox, oz, x: ox + x / 10, z: oz + z / 10, room: roomIn(b, area / 100), use: null, places: [] };
      if (!near(h.x, h.z)) continue;
      h.use = useOf(b, area / 100);
      if (h.use) h.places.push(h.use.place);
      houses.push(h);
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < b.p.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, b.p[i]), Math.min(z0, b.p[i + 1]), Math.max(x1, b.p[i]), Math.max(z1, b.p[i + 1])];
      for (let i = Math.floor((ox + x0 / 10 - 15) / SQUARE); i <= (ox + x1 / 10 + 15) / SQUARE; i++) for (let j = Math.floor((oz + z0 / 10 - 15) / SQUARE); j <= (oz + z1 / 10 + 15) / SQUARE; j++) {
        const list = squares.get(`${i}_${j}`);
        if (list) list.push(h);
        else squares.set(`${i}_${j}`, [h]);
      }
    }
    // Shops, schools and teahouses that the map knows as a point belong to the house they are in or stand by.
    const points: { place: Place; name: string; x: number; z: number; house?: House }[] = [];
    for (const [name, x, z, more] of atlas.names) {
      if (++count % 4000 === 0) yield;
      if (!near(x, z)) continue;
      const place = placeOf(`${name} ${more ?? ''}`);
      if (!place) continue;
      let [house, least] = [undefined as House | undefined, 15];
      for (const h of squares.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []) {
        const d = gap(h.b.p, (x - h.ox) * 10, (z - h.oz) * 10) / 10;
        if (d < least) [house, least] = [h, d];
      }
      if (house?.places.includes(place)) continue;
      house?.places.push(place);
      if (house && WHOLE.includes(place)) house.use = null;
      points.push({ place, name, x, z, house });
    }
    yield;

    for (const m of atlas.models) if (!m.points && Math.hypot(m.x - ways.x, m.z - ways.z) < ways.half * 1.5 + 100) {
      m.points = m.shape();
      yield;
    }

    /** Topchans of every teahouse, by its place. */
    const seats = new Map<object, Table[]>();
    yield* ways.build(quarters, ground => {
      this.paint(ground, atlas);
      for (const tea of [...houses.filter(h => h.use?.place === 'teahouse').map(h => ({ of: h as object, name: h.b.n, x: h.x, z: h.z, house: h })), ...points.filter(p => p.place === 'teahouse').map(p => ({ of: p as object, ...p }))]) {
        const tables = this.seat(tea.house ? nearestFirst(this.doors(tea.house), tea.x, tea.z) : [], tea.x, tea.z).map(s => ({ ...s, name: tea.name }));
        seats.set(tea.of, tables);
        for (const { x, z, angle } of tables) ground.stand(x, z, angle, [-1.3, 1.3, -1.5, 1.5]);
        this.tables.push(...tables);
      }
      for (const m of atlas.models) if (m.topchans.length && near(m.x, m.z)) {
        seats.set(m, m.topchans);
        for (const { x, z, angle } of m.topchans) ground.stand(x, z, angle, [-1.3, 1.3, -1.5, 1.5]);
        this.tables.push(...m.topchans);
      }
    }, t?.entrances ?? []);

    const laid = (of: object, where: Where | null, x: number, z: number, name?: string) => {
      const tables = (seats.get(of) ?? []).flatMap(({ x, z, angle }) => {
        const at = placed(x, z, angle);
        // Up over the edge of the open side, beside the table.
        const mats = MATS.map(([ahead, aside, turn, y]): Seat => ({ x: at(ahead, aside)[0], z: at(ahead, aside)[1], y, turn: angle + turn, motion: 'tea', steps: [...at(1.55, aside * 0.95), 0, ...at(1.1, aside * 0.95), 0.55] }));
        return this.spot(...at(2.2, 0), { turn: angle + Math.PI, seats: mats });
      });
      if (!tables.length) return;
      // Some stand under the open sky and have no door at all.
      const tea = where ?? this.add('teahouse', usual('teahouse'), x, z, tables, name);
      if (tea) tea.tables = tables;
    };
    for (const h of houses) {
      if (!h.use) continue;
      if (++count % 12 === 0) yield;
      const where = this.add(h.use.place, h.use.size, h.x, h.z, this.entrances(h), h.use.place === 'home' ? undefined : h.b.n);
      if (h.use.place === 'teahouse') laid(h, where, h.x, h.z, h.b.n);
    }
    for (const p of points) {
      if (++count % 12 === 0) yield;
      const doors = p.house ? nearestFirst(this.entrances(p.house).map(s => [ways.xs[s.node], ways.zs[s.node], s] as const), p.x, p.z).slice(0, 2).map(d => d[2]) : [];
      const where = this.add(p.place, usual(p.place, WHOLE.includes(p.place) ? p.house?.room : undefined), p.x, p.z, doors, p.name);
      if (p.place === 'teahouse') laid(p, where, p.x, p.z, p.name);
    }
    for (const { name, clear: [[x, z, r]], face: [fx, fz] } of atlas.sights) {
      if (!near(x, z)) continue;
      yield;
      const model = atlas.models.find(m => m.x === x && m.z === z), { hosts = [], floor = () => 0 } = model ?? {};
      const mean = (of: (u: number, v: number) => number) => hosts.reduce((sum, h) => sum + of(h.x - x, h.z - z) / hosts.length, 0);
      const [ahead, aside] = [mean((u, v) => u * fx + v * fz), mean((u, v) => v * fx - u * fz)];
      const at = (d: number): [x: number, z: number] => [x + fx * d - fz * aside, z + fz * d + fx * aside];
      const solid = (d: number) => ways.ground.at(...at(d)) === WALL;
      // One arrives from the side of the front and comes up to its wall: where the hosts stand, as the door is not always in the middle.
      let wall: number | undefined;
      if (hosts.length) for (let d = ahead; d > ahead - 15 && wall === undefined; d -= 0.5) wall = solid(d) ? d : undefined;
      else for (let d = 0; d < r + 70 && !(d > r && d - (wall ?? 0) > 3); d += 0.5) if (solid(d)) wall = d;
      const kind = placeOf(name);
      const event = atlas.occasions.find(o => o.inside && Math.hypot(o.x - x, o.z - z) < 5);
      const door: Spot[] = [];
      if (wall !== undefined && ((kind && kind !== 'sight') || event)) {
        // Out of the door over its landing and down the steps; what drops at once is a thing on the ground.
        let [d, steps] = [wall + 1.1, [] as number[]];
        for (let y = floor(...at(d)), next; y > KERB && d < wall + 20; y = next) {
          steps.unshift(...at(d), y);
          next = floor(...at((d += 0.3)));
          yield;
          if (Math.abs(next - y) < 0.3) continue;
          [d, steps] = [wall + 1.1, []];
          break;
        }
        const tail = [...steps, ...at(wall - 0.6), steps.at(-1) ?? 0];
        for (const far = d + 6.9; !door.length && d < far; d += 0.4) if (ways.leads(...at(d), 60)) door.push(...this.spot(...at(d), { door: true, tail }, 60));
      }
      if (kind) this.add(kind, usual(kind) * 2, x, z, door, name);
      const feast = event && this.add('event', event.guests, x, z, door, name);
      if (feast) feast.event = event;
      if (model) laid(model, null, x, z, name);
      const angle = Math.atan2(fz, fx);
      const away = Math.max(wall ?? 0, r * 0.5) + 7;
      if (kind === 'bazaar' && !wall) this.add(kind, usual(kind) * 2, x, z, this.stalls(model?.points ?? []), name);
      this.add('sight', 60, x, z, [-0.5, -0.2, 0.1, 0.4].flatMap(a => this.spot(x + Math.cos(angle + a) * away, z + Math.sin(angle + a) * away, { turn: angle + a + Math.PI }, 60)), name);
    }
    for (const event of atlas.occasions.filter(o => !o.inside)) {
      const where = this.add('event', event.guests, event.x, event.z, this.spot(event.x, event.z, {}, 60));
      if (where) where.event = event;
    }
    for (const p of atlas.sites) {
      const { x, z } = measure(p);
      if (!near(x / 10, z / 10)) continue;
      // The gate is in the fence before the first wall, where the crews are.
      const [gx, gz] = [(p[0] + p[2]) / 20, (p[1] + p[3]) / 20];
      const away = Math.hypot(gx - x / 10, gz - z / 10) || 1;
      const [dx, dz] = [(gx - x / 10) / away, (gz - z / 10) / away];
      this.add('site', 24, x / 10, z / 10, this.spot(gx + dx * 4.8, gz + dz * 4.8, { door: true, tail: [gx + dx * 1.8, gz + dz * 1.8, 0] }, 60));
    }
    yield;
    if (t) {
      for (let i = 0; i < t.busStops.length; i += 3) {
        const [x, z, degrees] = t.busStops.slice(i, i + 3);
        const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
        // Only where a bus really stops, and on this side of the street.
        if (near(x, z) && atlas.halts.some(h => Math.hypot(h.x - x, h.z - z) < 20 && (h.x - x) * c + (h.z - z) * s > 0)) {
          const at = placed(x, z, degrees * RAD);
          const bench = [0, 0.85, -0.85].map((aside): Seat => ({ x: at(-0.38, aside)[0], z: at(-0.38, aside)[1], y: 0.09, turn: degrees * RAD, motion: 'sit', steps: [] }));
          this.add('stop', 60, x, z, this.spot(x + c * 0.9, z + s * 0.9, { turn: degrees * RAD, seats: bench }));
        }
      }
      yield;
      for (let i = 0; i < t.entrances.length; i += 3) {
        const [x, z, degrees] = t.entrances.slice(i, i + 3);
        const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
        if (!near(x, z)) continue;
        const steps = atlas.pits[i / 3] ? [[-3.4, 0], [3.8, -3.8]] : [[-2.8, 0]];
        const [[station]] = nearestFirst(t.metro.flatMap(l => l.stops).map(([name, sx, sz]) => [sx, sz, name] as const), x, z).map(m => [m[2]]);
        this.add('metro', 600, x, z, this.spot(x - c * 4.6, z - s * 4.6, { door: true, tail: steps.flatMap(([u, y]) => [x + c * u, z + s * u, y]) }), `станция «${station}»`);
      }
      for (const kind of ['bench', 'playground'] as const) {
        const list = t.things[kind] ?? [];
        for (let i = 0; i < list.length; i += 4) {
          const [x, z, degrees] = list.slice(i, i + 3);
          if (!near(x, z)) continue;
          const at = placed(x, z, degrees * RAD);
          if (kind === 'bench') this.add(kind, 2, x, z, this.spot(...at(0.75, 0), { turn: degrees * RAD, seats: [0.42, -0.42].map(aside => ({ x: at(0, aside)[0], z: at(0, aside)[1], y: 0, turn: degrees * RAD, motion: 'sit', steps: [] })) }));
          else this.add(kind, 14, x, z, [0, 1.6, 3.2, 4.8].flatMap(a => this.spot(x + Math.cos(a) * 5.5, z + Math.sin(a) * 5.5, { turn: a + Math.PI })));
          if (++count % 20 === 0) yield;
        }
      }
    }
    for (const park of atlas.parks?.parks ?? []) {
      if (this.lawns(park)) yield;
    }
    this.edge = ways.xs.flatMap((x, i) => (Math.max(Math.abs(x - ways.x), Math.abs(ways.zs[i] - ways.z)) > ways.half - 24 ? [i] : []));
    yield* ways.bridge();
    // From a walled yard nobody gets anywhere: only what is on the largest part of the ways counts.
    for (const [kind, list] of this.kinds) this.kinds.set(kind, list.filter(p => {
      const main = p.spots.map(s => ways.island(s.node)).reduce((a, b) => (b.size > a.size ? b : a));
      const there = (s: Spot) => ways.connected(s.node, main.id);
      [p.spots, p.tables] = [p.spots.filter(there), p.tables?.filter(there)];
      return main.size > 150;
    }));
    this.places = [...this.kinds.values()].flat();
  }

  /** Whatever else nobody walks through: shelters, posts, monuments, rides, building sites, stadiums, stairs of the metro. */
  private paint(ground: Ground, { transport: t, parks, things, models }: Atlas) {
    const { near } = this;
    for (const { points = [] } of models) for (let i = 0; i < points.length; i += 2) if (ground.at(points[i], points[i + 1]) < WALL) ground.dot(points[i], points[i + 1], MODEL);
    for (const { things: standing, walls } of things.values()) {
      for (const { x, z, angle, edges } of standing) if (near(x, z)) ground.stand(x, z, angle, edges);
      for (const [ax, az, bx, bz] of walls) if (near(ax, az) || near(bx, bz)) ground.strip(ax, az, bx, bz, 0.3, WALL);
    }
    if (!t) return;
    for (let i = 0; i < t.posts.length; i += 3) ground.stand(t.posts[i], t.posts[i + 1], 0, TRUNK);
    for (let i = 0; i < t.busStops.length; i += 3) if (near(t.busStops[i], t.busStops[i + 1])) ground.stand(t.busStops[i], t.busStops[i + 1], t.busStops[i + 2] * RAD, [-0.8, 0, -2.1, 2.1]);
    for (const [kind, list] of Object.entries(t.things)) for (let i = 0; i < list.length; i += 4) {
      const [x, z, degrees, size] = list.slice(i, i + 4);
      if (!near(x, z)) continue;
      if (kind === 'bench') ground.stand(x, z, degrees * RAD, [-0.3, 0.25, -0.9, 0.9]);
      else if (/^(statue|bust|obelisk|stele|sculpture|rider|flame|pumps)$/.test(kind)) ground.disc(x, z, Math.min(3, 0.5 + size / 40), WALL);
    }
    for (const [kind, list] of Object.entries(parks?.props ?? {}) as [Prop, number[]][]) {
      const room = reach[kind];
      if (room && !['gate', 'bed'].includes(kind)) for (let i = 0; i < list.length; i += 4) if (near(list[i] / 10, list[i + 1] / 10)) ground.disc(list[i] / 10, list[i + 1] / 10, room(list[i + 3] / 10) * 0.8, WALL);
    }
    for (const { p } of t.sites) {
      if (!near(p[0] / 10, p[1] / 10)) continue;
      const ring = p.map(v => v / 10);
      ground.fill([ring], WALL);
      // The fence stands three metres from the walls.
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) ground.strip(ring[j], ring[j + 1], ring[i], ring[i + 1], 3.3, WALL);
    }
    for (const { outer } of t.stadiums) if (near(outer[0] / 10, outer[1] / 10)) ground.fill([outer.map(v => v / 10)], WALL);
    for (let i = 0; i < t.entrances.length; i += 3) if (near(t.entrances[i], t.entrances[i + 1])) ground.box(t.entrances[i], t.entrances[i + 1], t.entrances[i + 2] * RAD, [-3.4, 4.5, -2.2, 2.2], WALL);
  }

  /** Two to four topchans on open ground by a teahouse: off every path and street, and not in front of a door. */
  private seat(doors: Door[], x: number, z: number): Table[] {
    const { ground } = this.ways;
    const seed = Math.round(x * 10) * 31 + Math.round(z * 10);
    const facing = chance(seed, 1) * 6.28;
    const [[ax, az, dx, dz]] = doors.length ? doors : [[x, z, Math.cos(facing), Math.sin(facing)]];
    const angle = Math.atan2(dz, dx);
    const rough: [away: number, x: number, z: number][] = [];
    for (let out = doors.length ? 3 : -12; out < 16; out++) for (let side = -16; side <= 16; side++) rough.push([Math.hypot(out, side), ax + dx * out - dz * side, az + dz * out + dx * side]);
    const free = (px: number, pz: number) => {
      for (let u = -2.3; u <= 3.8; u += 0.5) for (let v = -2.6; v <= 2.6; v += 0.5) {
        const what = ground.at(px + dx * u - dz * v, pz + dz * u + dx * v);
        if (what === LANE || what === ROAD || (what !== FREE && u > -1.6 && u < 3 && Math.abs(v) < 2)) return false;
      }
      return true;
    };
    const found: Table[] = [];
    const want = 2 + Math.floor(chance(seed, 2) * 3);
    for (const [, px, pz] of rough.sort((a, b) => a[0] - b[0])) {
      if (found.length === want) break;
      if (found.some(f => Math.hypot(f.x - px, f.z - pz) < 4.4) || doors.some(([gx, gz, ex, ez]) => (px - gx) * ex + (pz - gz) * ez > -1 && (px - gx) * ex + (pz - gz) * ez < 9 && Math.abs((pz - gz) * ex - (px - gx) * ez) < 2.8)) continue;
      if (free(px, pz) && ground.straight(ax + dx * 1.1, az + dz * 1.1, px + dx * 1.8, pz + dz * 1.8) === 0) found.push({ x: px, z: pz, angle });
    }
    return found;
  }

  /** A bazaar under the open sky has no door: its buyers stand at the counters of its model. */
  private stalls(counters: number[]) {
    const { ground } = this.ways;
    const spots: Spot[] = [];
    for (let i = 0; i < counters.length && spots.length < 110; i += 2) {
      const [x, z, turn] = [counters[i], counters[i + 1], Math.floor(chance(i, 24) * 16) * (Math.PI / 8)];
      const [px, pz] = [x - Math.cos(turn) * 0.75, z - Math.sin(turn) * 0.75];
      if (chance(i, 25) < 0.06 && ground.at(px, pz) <= PAVED && spots.every(s => Math.hypot(this.ways.xs[s.node] - px, this.ways.zs[s.node] - pz) > 1.2)) spots.push(...this.spot(px, pz, { turn }));
    }
    return spots;
  }

  /** A park is where its paths are: some of their corners to rest at. */
  private lawns({ p, n }: Park) {
    const { ways, near } = this;
    const ring = p.map(r => r.map(v => v / 10)).find(r => r.some((_, i) => i % 2 === 0 && near(r[i], r[i + 1])));
    if (!ring) return null;
    const spots: Spot[] = [];
    let [x, z] = [0, 0];
    for (let i = 0; i < ways.xs.length; i++) {
      const seed = Math.round(ways.xs[i] * 10) * 31 + Math.round(ways.zs[i] * 10);
      if (chance(seed, 11) > 0.05 || !near(ways.xs[i], ways.zs[i]) || !inside(ring, ways.xs[i], ways.zs[i])) continue;
      spots.push({ node: i, tail: [], door: false, turn: chance(seed, 12) * 6.28 });
      [x, z] = [x + ways.xs[i], z + ways.zs[i]];
    }
    return this.add('park', Math.min(260, measure(ring).area / 120), x / spots.length, z / spots.length, spots, n);
  }

  /** The other end of an errand: something of the first wanted kind there is, the nearer and the bigger the likelier. */
  pick(kinds: Place[], x: number, z: number, node: number, seed: number, now?: When): Where | null {
    for (const kind of kinds) {
      let [best, least] = [null as Where | null, Infinity];
      for (const k of kind === 'park' ? (['park', 'bench'] as const) : [kind === 'visit' ? 'home' : kind]) for (const p of this.kinds.get(k) ?? []) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < 25 || d > FAR) continue;
        // Nobody sets out for a door that the map says will be shut.
        if (now && p.hours && !openAt(hoursOf(p.place, { weekday: now.rest ? 6 : 0, ...now }, p.hours).spans, now.hour + 0.3)) continue;
        const score = -Math.log(chance(seed ^ p.id, 30) + 1e-9) / (Math.sqrt(p.size) * Math.exp(-d / 150));
        if (score < least && this.ways.connected(p.spots[0].node, node)) [best, least] = [p, score];
      }
      best ??= this.beyond(kind, x, z, node, seed);
      if (best) return best;
    }
    return null;
  }
  /** Nothing of the kind is on the plan: then one goes to the nearest in the city, by the edge of the plan that lies on the way. */
  private beyond(place: Place, x: number, z: number, node: number, seed: number): Where | null {
    const { ways } = this;
    let [best, least] = [null as { x: number; z: number; name?: string } | null, Infinity];
    for (const p of this.atlas.known?.get(place) ?? []) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > 1800 || Math.max(Math.abs(p.x - ways.x), Math.abs(p.z - ways.z)) < ways.half) continue;
      const score = -Math.log(chance(seed ^ Math.round(p.x * 31 + p.z), 30) + 1e-9) * Math.exp(d / 300);
      if (score < least) [best, least] = [p, score];
    }
    if (!best) return null;
    let [gate, way] = [-1, Infinity];
    for (const i of this.edge) {
      const d = Math.hypot(ways.xs[i] - x, ways.zs[i] - z) + Math.hypot(ways.xs[i] - best.x, ways.zs[i] - best.z);
      if (d < way && ways.connected(i, node)) [gate, way] = [i, d];
    }
    if (gate < 0) return null;
    return { id: Math.round(best.x) * 7919 + Math.round(best.z), place, size: 1, x: ways.xs[gate], z: ways.zs[gate], name: best.name, spots: [{ node: gate, tail: [], door: false, turn: 0 }], beyond: Math.hypot(ways.xs[gate] - best.x, ways.zs[gate] - best.z) * 1.2 };
  }

  route(from: Spot, to: Spot): Way | null {
    const { ways } = this;
    const nodes = ways.find(from.node, to.node);
    if (!nodes) return null;
    const points: number[] = [];
    for (let i = from.tail.length - 3; i >= 0; i -= 3) points.push(from.tail[i], from.tail[i + 1], from.tail[i + 2]);
    for (const n of ways.straighten(nodes)) points.push(ways.xs[n], ways.zs[n], ways.ys[n]);
    points.push(...to.tail);
    return points.length > 3 ? ways.way(points) : null;
  }
}

const nearestFirst = <T extends readonly [number, number, ...unknown[]]>(list: T[], x: number, z: number) => [...list].sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
