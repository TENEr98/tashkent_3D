// The format scripts/build-city.ts writes and the browser reads.
// Coordinates are decimetres from cellOrigin(): x grows east, z grows south.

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
  /** A university or college: gets a front entrance with columns. */
  u?: 1;
  /** Gets domes and minarets, or cupolas with crosses. */
  w?: 'mosque' | 'church';
}

export interface Road {
  p: Points;
  /** Height of every point above the ground, decimetres, when the road rises to a bridge. */
  y?: number[];
  /** For every stretch of a raised road what it must leave out: 1 the left parapet, 2 the right one, 4 a column. */
  open?: number[];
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
  /** Main roads as stretches between junctions, where lane lines are painted. */
  marks: { p: Points; w: number; o?: 1; y?: number[] }[];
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
}

/** Both ends, metres. */
export type Runway = [ax: number, az: number, bx: number, bz: number];

export const STOCK = ['engine', 'coach', 'box', 'tank', 'hopper'] as const;
export type Stock = (typeof STOCK)[number];

export const THINGS = ['rider', 'statue', 'bust', 'obelisk', 'stele', 'sculpture', 'flame', 'plane', 'tank', 'locomotive', 'fountain', 'bench', 'playground', 'fuel', 'pumps', 'wheel', 'carousel', 'ride', 'billboard', 'hospital', 'police', 'fire'] as const;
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
  metro: { name: string; colour: string; p: Points; stops: [name: string, x: number, z: number][] }[];
  /** x, z, direction in which the stairs go down, degrees. */
  entrances: number[];
  buses: { ref: string; p: Points; stops: Points; y?: number[] }[];
  /** x, z, direction towards the road in degrees. */
  busStops: number[];
  runways: Runway[];
  /** Main lines that trains run along. */
  rails: { p: Points; y?: number[] }[];
  /** Carriages standing in stations and yards: x, z in metres, direction in degrees, index in STOCK. */
  stock: number[];
  /** Monuments and park furniture: x, z, direction in degrees, size in decimetres. */
  things: Partial<Record<Thing, number[]>>;
  sites: Site[];
  stadiums: Stadium[];
  /** Places where a scan of the real thing stands: x, z in metres, direction it faces in degrees. */
  scans: { model: 'timur'; x: number; z: number; angle: number }[];
  /** Queues at filling stations: x, z of the pump, direction the cars face in degrees, number of places. */
  queues: number[];
  /** Traffic lights: x, z, direction of the road in degrees, width in decimetres, 1 when it is the crossing itself. */
  signals: number[];
}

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
  stats: { buildings: number; trees: number; mappedTrees: number; roadKm: number; date: string };
  /** Buildings by the year their place was built up; 1985 is everything before 1986, 2016 everything after 2015. */
  years: Record<number, number>;
}

export const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;
export const cellOrigin = (key: string) => key.split('_').map(n => Number(n) * CELL) as [number, number];
