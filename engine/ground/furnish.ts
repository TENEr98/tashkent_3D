import { frontLights } from './geometry.ts';
import { type Lot, lots, tuck, walls } from './mahalla.ts';
import { dress, type Placed } from './street.ts';
import { type Cell, cellOrigin, Kind, type Road, type Transport } from '../types.ts';
import { rect } from './walk.ts';
import { groundOf, type Wash, washesIn } from './wash.ts';
import { type YardPlaced, yards } from './yard.ts';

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
 * streets, things of the yards, each keeping clear of those before. `ways`: see waysAround().
 */
export function* furnish(key: string, cell: Cell, ways: Road[], { washes, transport: { sites, things, busStops, entrances }, parks }: Around): Generator<void, Furniture> {
  const [ox, oz] = cellOrigin(key);
  const taken = [
    ...washesIn(key, washes).flatMap(wash => groundOf(wash).map(area => rect(wash[0] - ox, wash[1] - oz, wash[2], area))),
    ...sites.filter(({ p: [x, z] }) => Math.abs(x / 10 - ox - 500) < 700 && Math.abs(z / 10 - oz - 500) < 700).map(s => ({ p: s.p.map((v, i) => v - (i % 2 ? oz : ox) * 10), h: 30, k: Kind.public })),
  ];
  const full: Cell = { ...cell, buildings: [...cell.buildings, ...taken] };
  yield;
  const list = yield* lots(full, key, ways);
  const parked = (full.parked = tuck(cell.parked, list));
  yield;
  const doors = pairs(entrances);
  const fronts = frontLights(cell.buildings);
  for (let i = 0; i < fronts.length; i += 3) if (!fronts[i + 2]) doors.push(fronts[i] + ox, fronts[i + 1] + oz);
  // Neither a kiosk nor a garage stands across a wall or before a gate: to both a railway is only something in the way.
  const shut = list.map(lot => ({ ...lot, gate: { ...lot.gate, width: 0 } }));
  const roads = [...ways, ...walls(shut).map((w): Road => ({ p: w.map(v => v * 10), w: 5, c: 2 }))];
  yield;
  const street = yield* dress({ ...full, roads: [...cell.roads, ...roads] }, key, pairs(busStops), doors);
  const yard = yield* yards(full, key, doors, roads, { parks, things, street });
  return { lots: list, parked, street, yard };
}
