// The places one walks to from home, out of the files of the city.
import { placeOf } from '../../../../../engine/people/errands.ts';
import type { ParksData } from '../../../../../engine/ground/parks-layout.ts';
import type { Place } from '../../../../../engine/traffic/nearby.ts';
import type { SearchEntry, Transport } from '../../../../../engine/types.ts';

export const EVERYDAY = { school: 'Школа', kindergarten: 'Детский сад', clinic: 'Поликлиника', park: 'Парк', metro: 'Метро', stop: 'Остановка', shop: 'Магазин' } as const;
export type Everyday = keyof typeof EVERYDAY;

/** Schools of one art or sport, colleges and driving lessons are no school a child is sent to from the first form. */
const EXTRA = /колледж|kollej|college|техникум|texnikum|музык|musiqa|music|спорт|sport|искусств|san.?at|художеств|танц|шахмат|автошкол|avtomaktab|driving/i;
/** What the name of a place says it is, as those who look for it mean. */
export const kindOfName = (name: string) => {
  const kind = placeOf(name);
  return kind === 'school' && EXTRA.test(name) ? null : kind;
};

export function placesOf(names: SearchEntry[], { parks }: Pick<ParksData, 'parks'>, { metro, entrances, busStops, buses }: Pick<Transport, 'metro' | 'entrances' | 'busStops' | 'buses'>): Place<Everyday>[] {
  const named = names.flatMap(([name, x, z]): Place<Everyday>[] => {
    const kind = kindOfName(name);
    return kind === 'school' || kind === 'kindergarten' || kind === 'clinic' || kind === 'shop' ? [{ kind, name, x, z }] : [];
  });
  // A park is reached when its edge is: every corner of the outline will do.
  const green = parks.filter(p => p.k !== 'water' && p.k !== 'beach').flatMap(({ n, p }) =>
    p.flatMap(ring => Array.from({ length: ring.length / 2 }, (_, i): Place<Everyday> => ({ kind: 'park', name: n, x: ring[i * 2] / 10, z: ring[i * 2 + 1] / 10 }))));
  // Of a station the map has the doors, or else only the middle of it.
  const stations = metro.flatMap(line => line.stops.map(([name, x, z]) => ({ name, x, z })));
  const doors = Array.from({ length: entrances.length / 3 }, (_, i) => {
    const [x, z] = entrances.slice(i * 3, i * 3 + 2);
    const near = stations.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    return { name: near.name, x, z, near };
  });
  const underground: Place<Everyday>[] = [...doors, ...stations.filter(s => !doors.some(d => d.near === s && Math.hypot(d.x - s.x, d.z - s.z) < 250))].map(({ name, x, z }) => ({ kind: 'metro', name, x, z }));
  // The stops have no names here: they are told by the buses that halt at them.
  const halts = buses.flatMap(b => Array.from({ length: b.stops.length / 2 }, (_, i) => ({ ref: b.ref, x: b.stops[i * 2], z: b.stops[i * 2 + 1] })));
  const stops = Array.from({ length: busStops.length / 3 }, (_, i): Place<Everyday> => {
    const [x, z] = busStops.slice(i * 3, i * 3 + 2);
    const refs = [...new Set(halts.filter(h => Math.abs(h.x - x) < 30 && Math.abs(h.z - z) < 30).map(h => h.ref))];
    return { kind: 'stop', name: refs.length ? `автобусы ${refs.slice(0, 4).join(', ')}` : 'автобусная', x, z };
  });
  return [...named, ...green, ...underground, ...stops];
}
