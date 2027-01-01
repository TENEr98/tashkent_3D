import { hoursOf, openAt } from '../hours.ts';
import type { Cell } from '../types.ts';
import { Kind } from '../types.ts';

/** Why somebody goes somewhere. */
export type Why = 'домой' | 'на работу' | 'в магазин' | 'на рынок' | 'в школу' | 'в больницу' | 'доставка';
export interface Trip { x: number; z: number; why: Why }
type Purpose = 'home' | 'work' | 'shop' | 'market' | 'school' | 'hospital';
export interface Place { x: number; z: number; kind: Purpose; /** Square metres of floor: the more, the more people go there. */ size: number }

const NAMES: [RegExp, Purpose][] = [
  [/базар|бозор|bozor|рынок|\bmarket\b/i, 'market'],
  [/школа|maktab|лицей|университет|институт|колледж|детский сад/i, 'school'],
  [/больниц|клиник|shifoxona|госпитал|медицинск/i, 'hospital'],
  [/магазин|маркет|korzinka|makro|havas|savdo|торгов|\bmall\b/i, 'shop'],
];
/** Where one can go in a cell, `[ox, oz]` its corner. The map names few places: the rest are told by the kind of building. */
export function placesOf(cell: Cell, [ox, oz]: readonly [number, number]): Place[] {
  return cell.buildings.map(({ p, h, k, n = '', u }) => {
    let [area, x, z] = [0, 0, 0];
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      area += (p[j] * p[i + 1] - p[i] * p[j + 1]) / 200;
      x += p[i];
      z += p[i + 1];
    }
    const kind = u ? 'school' : (NAMES.find(([name]) => name.test(n))?.[1] ?? (k === Kind.house || k === Kind.block ? 'home' : 'work'));
    return { x: ox + x / p.length / 5, z: oz + z / p.length / 5, kind, size: Math.abs(area) * Math.max(1, Math.round(h / 32)) };
  });
}

const WHY: Record<Purpose, Why> = { home: 'домой', work: 'на работу', shop: 'в магазин', market: 'на рынок', school: 'в школу', hospital: 'в больницу' };
type Shares = Partial<Record<Purpose, number>>;
/** As which kind of hours.ts a purpose closes; a home and a hospital never do. */
const SHUTS: Partial<Record<Purpose, string>> = { market: 'bazaar' };
/** Out of a hundred trips that begin at this hour: what they lead to, and what they start from. An estimate: there is no open survey of trips in Tashkent. */
function shares(hour: number): [to: Shares, from: Shares] {
  const [to, from] = habits(hour);
  // Nobody drives to what is shut at this hour.
  return [Object.fromEntries(Object.entries(to).filter(([kind]) => openAt(hoursOf(SHUTS[kind as Purpose] ?? kind, { weekday: 0, rest: false, month: 4 }).spans, hour))), from];
}
function habits(hour: number): [to: Shares, from: Shares] {
  if (hour >= 6 && hour < 10) return [{ work: 55, school: 20, home: 8, shop: 5, market: 7, hospital: 5 }, { home: 90, work: 5, shop: 5 }];
  if (hour >= 10 && hour < 16) return [{ home: 30, work: 25, shop: 18, market: 12, school: 7, hospital: 8 }, { home: 45, work: 25, shop: 12, market: 8, school: 6, hospital: 4 }];
  if (hour >= 16 && hour < 21) return [{ home: 68, shop: 17, market: 6, work: 5, hospital: 4 }, { work: 62, school: 10, shop: 12, market: 8, home: 8 }];
  return [{ home: 80, work: 12, shop: 8 }, { work: 40, home: 30, shop: 30 }];
}
const DELIVERY: Shares = { shop: 45, market: 20, work: 35 };

/** Places of the loaded cells by what they are for. */
export class Places {
  private cells = new Map<string, Place[]>();
  private kinds: Partial<Record<Purpose, Place[]>> | null = null;
  set(id: string, places: Place[] | null) {
    if (places) this.cells.set(id, places);
    else this.cells.delete(id);
    this.kinds = null;
  }
  private pick(shares: Shares, random: () => number, near?: { x: number; z: number }): Place | undefined {
    if (!this.kinds) {
      this.kinds = {};
      for (const list of this.cells.values()) for (const p of list) (this.kinds[p.kind] ??= []).push(p);
    }
    const lists = (Object.keys(shares) as Purpose[]).map(kind => {
      const list = this.kinds![kind] ?? [];
      return { share: shares[kind]!, list: near ? list.filter(p => { const d = (p.x - near.x) ** 2 + (p.z - near.z) ** 2; return d > 150 ** 2 && d < 600 ** 2; }) : list };
    }).filter(k => k.list.length);
    let ticket = random() * lists.reduce((sum, k) => sum + k.share, 0);
    const { list } = lists.find(k => (ticket -= k.share) <= 0) ?? lists[0] ?? { list: [] };
    // The biggest of three: big buildings draw more people.
    return [0, 1, 2].map(() => list[Math.floor(random() * list.length)]).reduce((a, b) => (b?.size > a?.size ? b : a));
  }
  /**
   * Where a car seen at `at` is going: of a few journeys through the city by the habits of the hour, the one that passes closest by.
   * Whoever starts out from here simply picks one.
   */
  trip(at: { x: number; z: number }, hour: number, random: () => number, { starts = false, lorry = false } = {}): Trip | null {
    const [to, from] = shares(hour);
    let best: Trip | null = null;
    let least = Infinity;
    // Four in ten of those one meets have almost arrived.
    const local = !starts && random() < 0.4 ? this.pick(lorry ? DELIVERY : to, random, at) : undefined;
    if (local) return { x: local.x, z: local.z, why: lorry ? 'доставка' : WHY[local.kind] };
    for (let i = 0; i < (starts ? 1 : 10); i++) {
      const [a, b] = [starts ? at : this.pick(from, random), this.pick(lorry ? DELIVERY : to, random)];
      if (!a || !b) return null;
      const rest = Math.hypot(b.x - at.x, b.z - at.z);
      const detour = Math.hypot(a.x - at.x, a.z - at.z) + rest - Math.hypot(a.x - b.x, a.z - b.z);
      if (rest < 150 || detour >= least) continue;
      least = detour;
      best = { x: b.x, z: b.z, why: lorry ? 'доставка' : WHY[b.kind] };
    }
    return best;
  }
}
