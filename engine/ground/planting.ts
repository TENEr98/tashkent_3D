import { city } from '../city.ts';
import { type Cell, cellOrigin, Kind, type Points, type Road } from '../types.ts';

/** The trees there are models of, three of each kind: how high they are, the radius of the crown and how high it begins, metres; see scripts/models/trees.mjs. */
export const TREES = {
  plane: { height: [19, 22, 16.5], radius: [7.6, 8.4, 6.6], clear: [4.2, 4.8, 3.6] },
  poplar: { height: [23.5, 27, 20], radius: [2, 2.3, 1.8], clear: [1.6, 1.9, 1.3] },
  elm: { height: [10.2, 11.8, 8.8], radius: [4.2, 4.8, 3.7], clear: [2.5, 2.8, 2.2] },
  apricot: { height: [6.3, 7.3, 5.4], radius: [3.5, 3.9, 3], clear: [1.5, 1.6, 1.35] },
  spruce: { height: [12.5, 15.5, 9.8], radius: [3, 3.5, 2.5], clear: [0.35, 0.5, 0.25] },
  maple: { height: [12.8, 14.6, 11], radius: [4.6, 5.2, 4], clear: [2.7, 3.1, 2.4] },
};
export type TreeKind = keyof typeof TREES;
/** Their order in the files of models and pictures. */
export const KINDS = Object.keys(TREES) as TreeKind[];

/** Trees of a square, in the order they were given. */
export interface Grove {
  /** x, z in metres from the corner of the square, then width and height as shares of the model. */
  spots: Float32Array;
  /** Which way it is turned, number of the model (kind * 3 + variant), a number of its own; all 0 to 255. */
  looks: Uint8Array;
}

/** The model with this number. */
export function modelOf(number: number) {
  const { height, radius, clear } = TREES[KINDS[Math.floor(number / 3)]];
  return { height: height[number % 3], radius: radius[number % 3], clear: clear[number % 3] };
}

type Mix = Partial<Record<TreeKind, number>>;
/** What a city says of its trees. */
export interface Greenery {
  /** Shares of the kinds along the widest streets and along the others, by the water, in parks, in the yards of private houses and of blocks; each list adds up to 1. */
  where: Record<'avenue' | 'street' | 'bank' | 'park' | 'houses' | 'blocks', Mix>;
  /** The year of a kind, in months counted from 1: buds open, all leaves are out, they begin to turn, all have, the first fall, the last. Evergreens have none. */
  year: Partial<Record<TreeKind, [number, number, number, number, number, number]>>;
  /** Blossom before there are leaves: it opens, all is open, it begins to fall, all has fallen. */
  blossom?: Partial<Record<TreeKind, [number, number, number, number]>>;
  /** Colours of lawns and of ground that nobody waters at some moments of the year, in order; from one to the next they change little by little. */
  grass?: [month: number, lawn: string, wild: string][];
}
/** In a city that says nothing everything grows everywhere. */
const ANY = Object.fromEntries(KINDS.map(kind => [kind, 1 / KINDS.length])) as Mix;

const pick = (mix: Mix, luck: number): TreeKind => {
  let sum = 0;
  for (const [kind, share] of Object.entries(mix) as [TreeKind, number][]) if (luck < (sum += share)) return kind;
  return Object.keys(mix)[0] as TreeKind;
};

/** 0 to 1, the same for the same place on every start. */
export function chance(a: number, b: number, salt: number) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const SQUARE = 250; // decimetres, like everything below
const ACROSS = 42; // one square more on every side
/** Pieces of lines by the squares they come near to: ends, then two numbers of their own. */
class Lines {
  private squares: (number[] | undefined)[] = [];
  private reach: number;
  constructor(reach: number) {
    this.reach = reach;
  }
  add(p: Points, half: number, tag: number, closed = false) {
    for (let i = closed ? 0 : 2, j = closed ? p.length - 2 : 0; i < p.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [p[j], p[j + 1], p[i], p[i + 1]];
      const far = this.reach + half;
      const [i0, i1] = [Math.max(0, Math.floor((Math.min(ax, bx) - far) / SQUARE) + 1), Math.min(ACROSS - 1, Math.floor((Math.max(ax, bx) + far) / SQUARE) + 1)];
      const [j0, j1] = [Math.max(0, Math.floor((Math.min(az, bz) - far) / SQUARE) + 1), Math.min(ACROSS - 1, Math.floor((Math.max(az, bz) + far) / SQUARE) + 1)];
      for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) (this.squares[u * ACROSS + v] ??= []).push(ax, az, bx, bz, half, tag);
    }
  }
  /** Distance to the edge of the nearest line and its tag; nothing beyond the reach. */
  nearest(x: number, z: number) {
    const list = this.squares[(Math.floor(x / SQUARE) + 1) * ACROSS + Math.floor(z / SQUARE) + 1];
    let [best, tag] = [this.reach, -1];
    for (let i = 0; i < (list?.length ?? 0); i += 6) {
      const [ax, az, dx, dz] = [list![i], list![i + 1], list![i + 2] - list![i], list![i + 3] - list![i + 1]];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.sqrt((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2) - list![i + 4];
      if (d < best) [best, tag] = [d, list![i + 5]];
    }
    return { far: best, tag };
  }
}

const areaOf = (p: Points) => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(sum) / 2;
};
const within = (p: Points, x: number, z: number) => {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
};

/** Main roads in and beside a square, measured from its corner: roads of the overview belong to the square they begin in. */
export const mainsAround = (mains: Iterable<[key: string, roads: Road[]]>, ox: number, oz: number): Road[] => [...mains].flatMap(([key, list]) => {
  const [x, z] = cellOrigin(key);
  return Math.abs(x - ox) > 1000 || Math.abs(z - oz) > 1000 ? [] : list.map(r => ({ ...r, p: r.p.map((v, i) => v + (i % 2 ? z - oz : x - ox) * 10) }));
});

/**
 * Decides what every tree of a square is by the place it stands in. `trees` are the points of the map and stay where they are.
 * `mains`: main roads in and beside the square, measured from its corner.
 */
export function plant(key: string, cell: Cell, trees: Points, mains: Road[]): Grove {
  const [ox, oz] = cellOrigin(key);
  const roads = new Lines(65);
  const grows = (place: keyof Greenery['where']) => city.trees?.where[place] ?? ANY;
  const rows: Mix[] = [];
  const names: number[] = [];
  for (const { p, w, c } of [...cell.roads, ...mains]) {
    if (c > 1) continue;
    roads.add(p, w / 2, rows.length);
    rows.push(grows(c === 1 || w >= 85 ? 'avenue' : 'street'));
    // One road is lined with one kind, in every square it goes through.
    names.push(chance(Math.round(ox * 10 + p[0]), Math.round(oz * 10 + p[1]), 1));
  }
  const walls = new Lines(110);
  for (const b of cell.buildings) for (const ring of [b.p, ...(b.o ?? [])]) walls.add(ring, 0, 0, true);
  const water = new Lines(120);
  for (const { p, w } of cell.waterways) water.add(p, w / 2, 0);
  const parks: { p: Points; o?: Points[]; box: number[] }[] = [];
  for (const { k, p, o } of cell.areas) {
    if (k === 'water') water.add(p, 0, 0, true);
    // Lawns between houses belong to the yards.
    if (k !== 'green' || areaOf(p) < 400_000) continue;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 2) box.splice(0, 4, Math.min(box[0], p[i]), Math.min(box[1], p[i + 1]), Math.max(box[2], p[i]), Math.max(box[3], p[i + 1]));
    parks.push({ p, o, box });
  }
  const homes = new Int16Array(ACROSS * ACROSS);
  for (const { p, k } of cell.buildings) {
    const at = (Math.floor(p[0] / SQUARE) + 1) * ACROSS + Math.floor(p[1] / SQUARE) + 1;
    if (at >= 0 && at < homes.length) homes[at] += k === Kind.house ? 1 : -4;
  }

  const count = trees.length / 2;
  const grove: Grove = { spots: new Float32Array(count * 4), looks: new Uint8Array(count * 4) };
  for (let i = 0; i < count; i++) {
    const [x, z] = [trees[i * 2], trees[i * 2 + 1]];
    const luck = (salt: number) => chance(ox * 10 + x, oz * 10 + z, salt);
    const road = roads.nearest(x, z);
    const room = walls.nearest(x, z).far / 10 + 1;
    let kind: TreeKind;
    if (road.tag >= 0) kind = pick(rows[road.tag], luck(2) < 0.88 ? names[road.tag] : luck(3));
    else if (water.nearest(x, z).tag >= 0) kind = pick(grows('bank'), luck(3));
    else if (parks.some(({ p, o, box }) => x > box[0] && z > box[1] && x < box[2] && z < box[3] && within(p, x, z) && !o?.some(h => within(h, x, z)))) {
      // Groves of one kind with others among them.
      const grown = chance(Math.floor((ox * 10 + x + 60 * Math.sin(z / 130)) / 320), Math.floor((oz * 10 + z + 60 * Math.sin(x / 110)) / 320), 4);
      kind = pick(grows('park'), luck(2) < 0.55 ? grown : luck(3));
    } else {
      let near = 0;
      const at = (Math.floor(x / SQUARE) + 1) * ACROSS + Math.floor(z / SQUARE) + 1;
      for (const step of [0, 1, -1, ACROSS, -ACROSS]) near += homes[at + step] ?? 0;
      kind = pick(grows(near > 0 ? 'houses' : 'blocks'), luck(3));
    }
    let variant = Math.floor(luck(5) * 3);
    if (road.tag >= 0 && luck(11) < 0.5) variant = 2; // streets have younger trees than parks
    // No crown goes through a wall: where there is little room something narrower grows, or something smaller.
    if (TREES[kind].radius[variant] > room) {
      const slim = road.tag >= 0 || luck(6) < 0.25;
      [kind, variant] = room > 3.2 && !slim ? ['apricot', 2] : room > 1.9 && slim ? ['poplar', 2] : ['apricot', 2];
    }
    const { height, radius } = TREES[kind];
    const tall = Math.min(0.92 + 0.16 * luck(7), Math.max(0.5, room / radius[variant]));
    grove.spots.set([x / 10, z / 10, tall * (0.92 + 0.16 * luck(8)), tall], i * 4);
    grove.looks.set([luck(9) * 256, KINDS.indexOf(kind) * height.length + variant, luck(10) * 256, 0], i * 4);
  }
  return grove;
}
