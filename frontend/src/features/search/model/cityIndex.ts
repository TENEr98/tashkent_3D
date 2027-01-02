import type { Addresses, OldStreet, SearchEntry } from '../../../../../engine/types.ts';
import { LANDMARKS } from '../../../../tashkent/landmarks/index.ts';
import { DESIGNS } from '../../../../tashkent/stations.ts';
import { PLACES, SPOTS } from '../../../entities/place/index.ts';
import { prepareCity, stationEntries } from '../../../shared/lib/find.ts';

/** All that the search knows of Tashkent: the names of the map and of the city's own lists, houses, old names. */
export const cityIndex = (names: SearchEntry[], addresses: Addresses, old: OldStreet[], metro: Parameters<typeof stationEntries>[0]) =>
  prepareCity(
    [
      ...LANDMARKS.map(({ name, clear: [[x, z]] }): SearchEntry => [name, x, z]),
      ...SPOTS.map(({ name, x, z }): SearchEntry => [name, x, z]),
      ...PLACES.map(([name, x, z]): SearchEntry => [name, x, z]),
      ...stationEntries(metro, name => DESIGNS[name]?.latin ?? ''),
      ...names,
    ],
    addresses,
    old,
  );
