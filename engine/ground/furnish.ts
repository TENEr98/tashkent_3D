import { city } from '../city.ts';
import { frontLights } from './geometry.ts';
import { times } from './kit.ts';
import { type Lot, lots, passage, tuck, walls } from './lots.ts';
import { dress, type Placed, PLACING, type StreetKind } from './street.ts';
import { type Building, type Cell, cellOrigin, Kind, type Road, type Transport } from '../types.ts';
import { rect, wall } from './walk.ts';
import { groundOf, type Wash, washesIn } from './wash.ts';
import { roomOf, type YardKind, type YardPlaced, yards as inYards } from './yard.ts';

/** What stands in the way of small things and is not in the cell. */
export interface Around {
  washes: Wash[];
  transport: Pick<Transport, 'sites' | 'things' | 'busStops' | 'entrances'>;
  parks: { p: number[][] }[];
}
export interface Furniture {
  lots: Lot[];
  /** As in Cell, but nobody is parked in a wall. */
  parked: number[];
  street: Placed[];
  yard: YardPlaced[];
}

const pairs = (triples: number[]) => triples.filter((_, i) => i % 3 < 2);

/**
 * All that is worked out from the map for a square and not kept in it, by steps: walls and gates of private houses, things of the
 * streets, things of the yards, each keeping clear of those before. The cell has to be whole, see whole().
 */
export function* furnish(key: string, cell: Cell, { washes, transport: { sites, things, busStops, entrances }, parks }: Around): Generator<void, Furniture> {
  const [ox, oz] = cellOrigin(key);
  const near = (x: number, z: number) => Math.abs(x - ox - 500) < 700 && Math.abs(z - oz - 500) < 700;
  const yards = sites.filter(({ p: [x, z] }) => near(x / 10, z / 10)).map(s => s.p.map((v, i) => v - (i % 2 ? oz : ox) * 10));
  const taken: Building[] = [
    ...washesIn(key, washes).flatMap(wash => groundOf(wash).map(area => rect(wash[0] - ox, wash[1] - oz, wash[2], area))),
    ...yards.map(p => ({ p, h: 30, k: Kind.public })),
    // A famous place is not where the map has the house it stands in for.
    ...(city.landmarks ?? []).flatMap(l => [...l.clear, ...(l.open ?? [])]).filter(([x, z, r]) => r && near(x, z)).map(([x, z, r]) => ({ p: times(16, i => (i % 2 ? z - oz + r * Math.sin(((i - 1) * Math.PI) / 8) : x - ox + r * Math.cos((i * Math.PI) / 8)) * 10), h: 30, k: Kind.public })),
  ];
  // The fence of a building site stands three metres from its walls.
  const full: Cell = { ...cell, buildings: [...cell.buildings, ...taken], roads: [...cell.roads, ...yards.map((p): Road => ({ p: [...p, p[0], p[1]], w: 66, c: 2 }))] };
  yield;
  const list = yield* lots(full, key);
  const parked = (full.parked = tuck(cell.parked, list));
  yield;
  const doors = pairs(entrances);
  const fronts = frontLights(cell.buildings);
  for (let i = 0; i < fronts.length; i += 3) if (!fronts[i + 2]) doors.push(fronts[i] + ox, fronts[i + 1] + oz);
  // Neither a kiosk nor a garage stands across a wall or before a gate: to both a railway is only something in the way.
  full.roads.push(...walls(shut(list)).map((w): Road => ({ p: w.map(v => v * 10), w: 5, c: 2 })));
  yield;
  const street = yield* dress(full, key, pairs(busStops), doors);
  const yard = yield* inYards(full, key, doors, { parks, things, street });
  return { lots: list, parked, street, yard };
}

/** With the gates closed: nobody goes through them. */
const shut = (list: Lot[]) => list.map(lot => ({ ...lot, gate: { ...lot.gate, width: 0 } }));

/** Things one cannot walk or drive through: from the back to the face, and along; metres. */
const SOLID: Partial<Record<StreetKind | YardKind, number[]>> = {
  kiosk: [-1, 0.6, -1.3, 1.3], garage: [-3, 3, -1.6, 1.6], booth: [-2, 2, -2.5, 2.5], bins: [-1, 1, -2.5, 2.5],
  slide: [-0.4, 0.4, -1.8, 1.8], domino: [-1, 1, -0.9, 0.9], rack: [-0.1, 0.1, -1.3, 1.3],
};
/** All that stops the visitor, in the shape of buildings, decimetres from the corner of the square. */
export const solids = ({ lots, street, yard }: Furniture, ox: number, oz: number): Building[] => [
  ...walls(lots, passage).map(wall),
  ...[...street, ...yard].flatMap(({ kind, x, z, angle }) => (SOLID[kind] ? [rect(x - ox, z - oz, angle, SOLID[kind])] : [])),
];
/** The ways in beside the gates: one walks through them, but does not drive. */
export const ways = ({ lots }: Furniture): Building[] => lots.flatMap(lot => {
  const { ax, az, bx, bz, gate } = lot, size = Math.hypot(bx - ax, bz - az), [from, to] = passage(lot);
  return gate.width ? [wall([from, to].flatMap(u => [ax + ((bx - ax) * u) / size, az + ((bz - az) * u) / size]))] : [];
});

/** What of it matters to those on foot, metres of the city. */
export interface Dressed {
  /** Things to walk round, as Ground.stand takes them. */
  things: { x: number; z: number; angle: number; edges: [back: number, front: number, left: number, right: number] }[];
  /** From one end to the other. */
  walls: number[][];
  /** Doors of the houses behind the walls, the open wickets: a place a step inside, and the way out to the street. */
  gates: [x: number, z: number, dx: number, dz: number][];
}
export function dressed({ lots, street, yard }: Furniture, ox: number, oz: number): Dressed {
  const around = ({ x, z, angle }: { x: number; z: number; angle: number }, across: number, along: number) =>
    ({ x, z, angle: (angle * Math.PI) / 180, edges: [-across / 2, across / 2, -along / 2, along / 2] as Dressed['things'][number]['edges'] });
  return {
    things: [
      ...street.filter(t => t.kind !== 'grate').map(t => around(t, PLACING[t.kind][1], PLACING[t.kind][0])),
      // Under the gas pipe one walks.
      ...yard.filter(t => t.kind !== 'pipe').map(t => around(t, ...roomOf(t.kind))),
    ],
    walls: walls(shut(lots)).map(w => w.map((v, i) => v + (i % 2 ? oz : ox))),
    gates: lots.flatMap(lot => {
      const { ax, az, bx, bz, gate } = lot;
      if (!gate.width) return [];
      const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size, at = passage(lot)[0] + 0.8;
      // A step inside: whoever comes out is first seen before the gate and not in the road.
      return [[ox + ax + dx * at - dz * INSIDE, oz + az + dz * at + dx * INSIDE, dz, -dx] as Dressed['gates'][number]];
    }),
  };
}
const INSIDE = 0.4;
