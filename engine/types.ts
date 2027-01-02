// The format tools/map/build-city.ts writes and the browser reads.
// Coordinates are decimetres from cellOrigin(): x grows east, z grows south.

import type { Fountain } from './ground/fountains.ts';

export const CELL = 1000; // metres

/** Flat list x0, z0, x1, z1, ... of a ring or a line. Rings are not closed. */
export type Points = number[];

export const Kind = { house: 0, block: 1, public: 2, tower: 3 } as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

export interface Building {
  p: Points;
  /** Holes (courtyards). */
  o?: Points[];
  /** Top and bottom above ground, decimetres. */
  h: number;
  m?: number;
  k: Kind;
  /** Height is a guess: OpenStreetMap has neither height nor levels. */
  e?: 1;
  /** Levels, when known. */
  l?: number;
  n?: string;
  a?: string;
  /** Wall and roof colour, CSS. */
  c?: string;
  rc?: string;
  /** Year the place is first built up, when after 1985; 2016 means after 2015. */
  y?: number;
  /** Height of the dome or cone inside h, decimetres. */
  r?: number;
  rs?: 'dome' | 'cone';
  /** Set for hand-made landmarks: facts for the card, the pages they come from, the day these were last read, and why it is closed when it is. */
  about?: string;
  sources?: string[];
  checked?: string;
  closed?: string;
  /** Name of the small landmark that takes its place whenever somebody is near. */
  by?: string;
  /** Where the front of a landmark leans on its ground floor: x, z and half the width, decimetres. */
  fronts?: [x: number, z: number, half: number][];
  /** A university or college: gets a front entrance with columns. */
  u?: 1;
  /** Gets domes and minarets, or cupolas with crosses. */
  w?: 'mosque' | 'church';
}

export interface Road {
  p: Points;
  /** Height of every point above the ground, decimetres, when the road rises to a bridge; negative in an underpass. */
  y?: number[];
  /** For every stretch of a raised road: 1 where no column may stand. */
  open?: (0 | 1)[];
  /** Where a raised or sunk road has no parapet, because others join it: 0 left or 1 right, from, to, decimetres along the road. */
  rim?: number[];
  /** Parts of an underpass that have a ceiling: from, to, from, to, ... decimetres along the road. */
  cover?: number[];
  /** Width, decimetres. */
  w: number;
  /** 0 street, 1 avenue (has a centre line), 2 railway, 3 footpath, 4 runway or taxiway. */
  c: 0 | 1 | 2 | 3 | 4;
  /** One-way, in the direction of the line. */
  o?: 1;
  /** People walk beside it: on both sides, or only on the right of a one-way road. */
  s?: 1;
}

export type Sport = 'soccer' | 'tennis' | 'basketball' | 'volleyball' | 'other';
export interface Area {
  p: Points;
  o?: Points[];
  /** What is played on a pitch. */
  s?: Sport;
  k: 'green' | 'water' | 'pitch' | 'apron' | 'plaza';
}

export interface Cell {
  buildings: Building[];
  roads: Road[];
  areas: Area[];
  waterways: { p: Points; w: number }[];
  /** x, z pairs. */
  trees: Points;
  /** Main roads, where lane lines are painted. */
  marks: Mark[];
  /** Painted wedges where a slip road parts from a road: points on the edge of one and of the other by turns. */
  gores?: { p: Points; y?: number[]; /** Wide enough for hatching. */ h?: 1 }[];
  /** Arrows on the lanes: x, z, direction in degrees, number of the picture. */
  arrows?: number[];
  /** Lines to stop at: x, z of the middle, direction of the traffic in degrees, length in decimetres, negative where one only gives way. */
  stops?: number[];
  /** Index in SIGNS, x, z, direction of the traffic it is for in degrees. */
  signs?: number[];
  boards?: Board[];
  /** Asphalt that rounds off corners: corner, begin and end of the curve. */
  corners?: Points;
  /** The same where a road gets narrower, with an edge line along the curve. */
  tapers?: Points;
  /** Guard rails of fast roads. */
  guards?: Points[];
  /** Asphalt in the middle of crossings of two avenues. */
  middles?: Points[];
  /** Kerbs around islands, medians and verges. */
  kerbs?: Points[];
  /** Parapets of level bridges over water. */
  spans?: Points[];
  /** Railway crossings: x, z, direction of the track in degrees, width of the road measured along the track, decimetres; direction of the road; barriers: 1 for those who drive that way, 2 for the others. */
  tracks?: number[];
  /** Fenced off for repair: x, z, direction of the road in degrees. */
  works?: number[];
  /** x, z, direction of the road in degrees, size in decimetres; negative size is a manhole. */
  holes: number[];
  /** Cars left in yards and side streets: x, z, direction in degrees. */
  parked: number[];
  /** Fenced strips between the two directions of an avenue. */
  fences: Points[];
  /** Middle lines of the raised pavements, already interrupted at every road they meet. */
  pavements: Points[];
  /** x, z, direction of the road in degrees, width of the road in decimetres. */
  crossings: number[];
  /** x, z, direction towards the road in degrees. */
  lamps: number[];
  /** The same on bridges, and the height of the road there, decimetres. */
  bridgeLamps?: number[];
}

/** What a cell may leave out. */
export const BARE: Cell = { buildings: [], roads: [], areas: [], waterways: [], trees: [], marks: [], holes: [], parked: [], fences: [], pavements: [], crossings: [], lamps: [] };

export interface Mark {
  p: Points;
  w: number;
  o?: 1;
  y?: number[];
  /** The rightmost lane is for buses. */
  b?: 1;
  /** Where lines are interrupted: number of the line in laneLines, from, to, decimetres along the road. */
  cut?: number[];
}
/** Direction board: names of the streets to the left, ahead and to the right. */
export interface Board { x: number; z: number; a: number; l?: string; f?: string; r?: string }
export const SIGNS = ['main', 'yield', 'crossing', 'noStopping', 'roundabout', 'noEntry', 'railway', 'works', 'speed20', 'speed30', 'speed40', 'speed50', 'speed60', 'speed70', 'speed80', 'speed100'] as const;
export type SignKind = (typeof SIGNS)[number];

/** Both ends, metres. */
export type Runway = [ax: number, az: number, bx: number, bz: number];

export const STOCK = ['engine', 'coach', 'box', 'tank', 'hopper'] as const;
export type Stock = (typeof STOCK)[number];

export const THINGS = ['rider', 'statue', 'bust', 'obelisk', 'stele', 'sculpture', 'flame', 'plane', 'tank', 'locomotive', 'bench', 'playground', 'fuel', 'pumps', 'wheel', 'carousel', 'ride', 'billboard', 'hospital', 'police', 'fire'] as const;
export type Thing = (typeof THINGS)[number];

/** A building going up. Outline in decimetres from the city centre. */
export interface Site {
  p: Points;
  floors: number;
  /** Share of the work done by the calendar, 0-1; null when the register does not know the site. */
  done: number | null;
  /** Number in sites.json: several blocks can belong to one site. */
  s?: number;
  n?: string;
}

/** sites.json: what the state register says about a site. */
export interface SiteCard {
  id: number;
  x: number;
  z: number;
  name: string;
  status: 'building' | 'frozen' | 'stopped' | 'finished';
  customer: string;
  district?: string;
  contractor: string | null;
  designer: string | null;
  start: string | null;
  deadline: string | null;
  apartments: number;
  blocks: number[];
  /** Number of the public passport of the site. */
  task: number | null;
  photos: { date: string; url: string }[];
  /** Newest first. */
  changes?: { date: string; what: string[] }[];
}

/** Outline of the stands and of the opening around the pitch, decimetres from the city centre. */
export interface Stadium {
  name: string;
  outer: Points;
  inner: Points;
  height: number;
  seats: [string, string];
}

/** transport.json. Lines are decimetres from the city centre, everything else metres. */
export interface Transport {
  metro: {
    name: string;
    colour: string;
    p: Points;
    stops: [name: string, x: number, z: number][];
    /** Where it runs above the streets: out of the tunnel, up and along the viaduct. */
    raised?: { p: Points; y: number[]; /** As in Road. */ open?: (0 | 1)[] }[];
    /** Stations on the viaduct: x, z of the middle, direction of the track in degrees, length in metres. */
    halls?: number[];
  }[];
  /** x, z, direction in which the stairs go down, degrees. */
  entrances: number[];
  /** `to`: where the route goes, as the map writes it. */
  buses: { ref: string; to?: string; p: Points; stops: Points; y?: number[] }[];
  /** x, z, direction towards the road in degrees. */
  busStops: number[];
  runways: Runway[];
  /** Main lines that trains run along. */
  rails: { p: Points; y?: number[] }[];
  /** Carriages standing in stations and yards: x, z in metres, direction in degrees, index in STOCK. */
  stock: number[];
  /** Monuments and park furniture: x, z, direction in degrees, size in decimetres. */
  things: Partial<Record<Thing, number[]>>;
  fountains: Fountain[];
  sites: Site[];
  stadiums: Stadium[];
  /** Places where a scan of the real thing stands: x, z in metres, direction it faces in degrees. */
  scans: { model: 'timur'; x: number; z: number; angle: number }[];
  /** Queues at filling stations: x, z of the pump, direction the cars face in degrees, number of places. */
  queues: number[];
  /** Where streets cross the railway on their level: x, z. */
  levels: number[];
  /** Places fenced off on the road, which cars drive round: x, z. */
  works: number[];
  /** Where cars stop at a light: x, z of the middle of the road, direction in degrees in which those drive who stop there, width of the road in decimetres, second of the cycle at which they get green. */
  signals: number[];
  /** The posts of these lights: x, z, direction of the traffic they are for, the same second, how far the arm reaches over the road to the left in decimetres, below nought to the right. */
  posts: number[];
  /** Zebras with lights: x, z, direction of the road, its width in decimetres, second of the cycle at which its cars get green. */
  walks: number[];
  /** The posts for those on foot: x, z, direction in degrees in which the lamps look, the same second. */
  walkPosts: number[];
}

/** What transport.json may leave out. */
export const NO_LINES: Transport = { metro: [], entrances: [], buses: [], busStops: [], runways: [], rails: [], stock: [], things: {}, fountains: [], sites: [], stadiums: [], scans: [], queues: [], levels: [], works: [], signals: [], posts: [], walks: [], walkPosts: [] };

/** walk.json: pieces of path between junctions, decimetres from the city centre, with flags of WALK. */
export interface WalkEdge { p: Points; f: number }
export const WALK = { steps: 1, ramp: 2, rough: 4, road: 8, closed: 16, known: 32 } as const;

/** addresses.json: street, then house number, x and z in metres. */
export type Addresses = Record<string, [house: string, x: number, z: number][]>;

/** Name, x, z in whole metres. */
export type SearchEntry = [name: string, x: number, z: number, alt?: string];

export interface CityIndex {
  /** Keys of the cells that have a detail file. */
  cells: string[];
  /** The overview in pieces, see ground/regions.ts. */
  regions?: string[];
  stats: { buildings: number; trees: number; mappedTrees: number; roadKm: number; date: string };
  /** Buildings by the year their place was built up; 1985 is everything before 1986, 2016 everything after 2015. */
  years: Record<number, number>;
}

export const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;
const ORIGINS = new Map<string, readonly [x: number, z: number]>();
/** The north-western corner of a square. It is asked for thousands of times a second, so each name is read once. */
export function cellOrigin(key: string) {
  let corner = ORIGINS.get(key);
  if (!corner) ORIGINS.set(key, (corner = key.split('_').map(n => Number(n) * CELL) as [number, number]));
  return corner;
}
/** Metres from a place to the nearest edge of a square, 0 inside. */
export function cellAway(key: string, x: number, z: number) {
  const corner = cellOrigin(key), a = corner[0], b = corner[1], dx = Math.max(a - x, 0, x - a - CELL), dz = Math.max(b - z, 0, z - b - CELL);
  return Math.sqrt(dx * dx + dz * dz);
}

/** A street that used to be called something else; `id` is the OpenStreetMap way that says so, `source` the page that gives the year. */
export type OldStreet = { n: string; x: number; z: number; old: [name: string, id: number, year?: number, source?: string][] };
