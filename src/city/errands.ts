// Who goes where and why. Rules only: no picture, no chance; the same hour and place give the same errands.
// The times are assumed from the usual working day of the city, not taken from a timetable of any one place.
import { normalize } from '../ui/find.ts';
import { BUILDERS, type Name } from './people.ts';
import { type Building, Kind } from './types.ts';

export type Role = 'schoolchild' | 'student' | 'worker' | 'builder' | 'clerk' | 'seller' | 'pensioner' | 'parent' | 'tourist';
export type Place =
  | 'home' | 'work' | 'plant' | 'site' | 'school' | 'kindergarten' | 'university' | 'shop' | 'bazaar' | 'pharmacy' | 'clinic' | 'mosque' | 'church' | 'teahouse' | 'cafe'
  | 'hotel' | 'sight' | 'park' | 'bench' | 'playground' | 'stop' | 'metro' | 'event' | /** Somebody else's home. */ 'visit';
export interface When { hour: number; /** A weekend or a public holiday. */ rest: boolean; month: number }

/** 0..1, always the same for the same numbers. */
export function chance(seed: number, salt = 0) {
  let h = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Public holidays that keep their date; those of the lunar calendar are announced every year and are not here. */
const HOLIDAYS = ['01-01', '03-08', '03-21', '05-09', '09-01', '10-01', '12-08'];
export const dayOff = (date: string) => HOLIDAYS.includes(date.slice(5)) || [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/** Assumed: open and close, o'clock. Whoever is not here is never shut. */
const HOURS: Partial<Record<Place, [number, number]>> = {
  work: [7.8, 19.5], plant: [6.5, 20], site: [7, 19], school: [7.3, 18.5], kindergarten: [7, 19], university: [8, 19], shop: [8, 22.5], bazaar: [5.5, 20], clinic: [8, 18], mosque: [4.5, 21.5], church: [7, 19],
  teahouse: [10, 23], cafe: [9, 23], sight: [8, 20], park: [6, 23], bench: [6, 23], playground: [8, 21.5], stop: [6, 23], metro: [5, 24],
};
const RESTING: readonly Place[] = ['work', 'school', 'kindergarten', 'university', 'clinic', 'site'];
export function isOpen(place: Place, { hour, rest, month }: When) {
  if (rest && RESTING.includes(place)) return false;
  if (month > 5 && month < 9 && (place === 'school' || place === 'university')) return false;
  const hours = HOURS[place];
  return !hours || (hour >= hours[0] && hour < hours[1]);
}

/** From, peak and to o'clock, and how many go in an hour at the peak for one unit of the size of the place. */
type Rush = [from: number, peak: number, to: number, most: number];
interface Rule {
  who: Role;
  at: Place;
  /** Where they come from or go to in the end. */
  far: Place;
  /** False for those who come. */
  out: boolean;
  /** It may be too far to walk: then to one of these. */
  via?: Place[];
  when: Rush[];
  /** Only then; without it on any day. */
  days?: 'work' | 'rest';
  /** How many go together, at least and at most. */
  party?: [number, number];
}
export const RIDE: Place[] = ['stop', 'metro'];
const goes = (who: Role, at: Place, far: Place, when: Rush[], more: Partial<Rule> = {}): Rule => ({ who, at, far, when, out: true, ...more });
const comes = (who: Role, at: Place, far: Place, when: Rush[], more: Partial<Rule> = {}): Rule => ({ who, at, far, when, out: false, ...more });
const [WORK, REST] = [{ days: 'work' }, { days: 'rest' }] as const;

const RULES: Rule[] = [
  // Homes, for one resident.
  goes('schoolchild', 'home', 'school', [[6.9, 7.8, 8.2, 0.14], [12.3, 12.9, 13.3, 0.05]], WORK),
  comes('schoolchild', 'home', 'school', [[11.8, 12.9, 14.2, 0.07], [16, 17.5, 18.5, 0.05]], WORK),
  goes('parent', 'home', 'kindergarten', [[7, 8, 9, 0.05]], { ...WORK, party: [2, 2] }),
  comes('parent', 'home', 'kindergarten', [[16.5, 17.8, 19, 0.05]], { ...WORK, party: [2, 2] }),
  goes('student', 'home', 'university', [[7, 8, 9.7, 0.04], [11, 12.5, 14, 0.015]], { ...WORK, via: RIDE }),
  comes('student', 'home', 'university', [[12, 15.5, 20, 0.03]], { ...WORK, via: RIDE }),
  goes('clerk', 'home', 'work', [[6.8, 8.2, 9.8, 0.12]], { ...WORK, via: RIDE }),
  comes('clerk', 'home', 'work', [[16.8, 18.7, 21.5, 0.11]], { ...WORK, via: RIDE }),
  goes('worker', 'home', 'plant', [[5.5, 7, 8.6, 0.06]], { via: RIDE }),
  comes('worker', 'home', 'plant', [[16, 17.9, 20.5, 0.05]], { via: RIDE }),
  goes('seller', 'home', 'bazaar', [[5, 6.8, 9, 0.02]], { via: RIDE }),
  comes('seller', 'home', 'bazaar', [[16, 18.8, 21, 0.02]], { via: RIDE }),
  goes('pensioner', 'home', 'shop', [[8, 10, 13, 0.025], [16, 18, 20, 0.015]]),
  goes('pensioner', 'home', 'bazaar', [[7, 9.5, 13, 0.02]], { via: RIDE }),
  goes('pensioner', 'home', 'clinic', [[8, 9.5, 12, 0.012]], WORK),
  goes('pensioner', 'home', 'park', [[7, 9, 12, 0.02], [17, 19, 21, 0.03]]),
  comes('pensioner', 'home', 'shop', [[8.5, 11, 14, 0.03], [16.5, 18.5, 20.5, 0.015]]),
  goes('parent', 'home', 'playground', [[9, 11, 13, 0.03], [16.5, 18.7, 21, 0.05]], { party: [2, 3] }),
  comes('parent', 'home', 'playground', [[10, 12, 14, 0.03], [17.5, 19.8, 21.6, 0.05]], { party: [2, 3] }),
  goes('clerk', 'home', 'shop', [[17, 19.2, 22, 0.03]]),
  comes('clerk', 'home', 'shop', [[17, 19.6, 22.6, 0.04]]),
  goes('student', 'home', 'park', [[17, 19.5, 22, 0.02]], { party: [1, 3] }),
  goes('parent', 'home', 'park', [[10, 16, 20, 0.04]], { ...REST, party: [2, 4], via: RIDE }),
  goes('clerk', 'home', 'bazaar', [[8, 11, 16, 0.05]], { ...REST, party: [1, 2], via: RIDE }),
  comes('clerk', 'home', 'bazaar', [[10, 13, 18, 0.05]], { ...REST, party: [1, 2], via: RIDE }),
  // The middle of the day belongs to those who do not work by the clock.
  goes('parent', 'home', 'shop', [[8.5, 11, 17, 0.03]], { party: [1, 2] }),
  comes('parent', 'home', 'shop', [[9, 12, 17.5, 0.03]], { party: [1, 2] }),
  goes('clerk', 'home', 'work', [[9, 11, 16, 0.02]], { ...WORK, via: RIDE }),
  comes('clerk', 'home', 'work', [[11, 15, 17.5, 0.02]], { ...WORK, via: RIDE }),
  goes('pensioner', 'home', 'visit', [[9, 12, 18, 0.02]]),
  comes('pensioner', 'home', 'visit', [[10, 16, 21, 0.02]]),
  goes('schoolchild', 'home', 'visit', [[13.2, 16, 19, 0.03]], { party: [1, 2] }),
  comes('schoolchild', 'home', 'visit', [[14, 18, 20.5, 0.03]], { party: [1, 2] }),
  goes('parent', 'home', 'visit', [[10, 16, 20, 0.04]], { ...REST, party: [2, 4], via: RIDE }),
  comes('parent', 'home', 'visit', [[13, 19, 22.5, 0.04]], { ...REST, party: [2, 4], via: RIDE }),
  // Somebody is on the way home or to a shift at any hour.
  comes('worker', 'home', 'plant', [[-1, 0, 5, 0.002], [19, 24, 25, 0.004]]),
  goes('pensioner', 'home', 'mosque', [[4.2, 5, 6, 0.004], [12, 12.7, 13.2, 0.01], [16, 17, 19, 0.006]]),

  // Places of work, for one worker.
  comes('clerk', 'work', 'home', [[7.5, 8.7, 10, 0.6]], { ...WORK, via: RIDE }),
  goes('clerk', 'work', 'home', [[16.5, 18.2, 20, 0.5]], { ...WORK, via: RIDE }),
  goes('clerk', 'work', 'cafe', [[11.8, 13, 14.2, 0.22]], { ...WORK, party: [1, 3] }),
  comes('clerk', 'work', 'cafe', [[12.4, 13.6, 14.8, 0.2]], { ...WORK, party: [1, 3] }),
  goes('clerk', 'work', 'shop', [[9, 13, 18, 0.05]], WORK),
  comes('clerk', 'work', 'work', [[9, 11, 17, 0.04]], { ...WORK, via: RIDE }),
  comes('worker', 'plant', 'home', [[6, 7.4, 9, 0.35]], { via: RIDE }),
  goes('worker', 'plant', 'home', [[16, 17.6, 20, 0.3]], { via: RIDE }),
  comes('builder', 'site', 'home', [[6.5, 7.5, 9, 0.5]], { via: RIDE, party: [1, 3] }),
  goes('builder', 'site', 'home', [[16.8, 18, 19.5, 0.5]], { via: RIDE, party: [1, 3] }),
  goes('builder', 'site', 'shop', [[11.5, 12.6, 13.8, 0.3]], { party: [1, 3] }),

  // Schools, for one pupil; two shifts.
  comes('schoolchild', 'school', 'home', [[7, 7.8, 8.3, 0.9], [12.4, 13, 13.6, 0.4]], { ...WORK, party: [1, 3] }),
  goes('schoolchild', 'school', 'home', [[11.6, 13, 14.3, 0.45], [16, 17.6, 18.5, 0.35]], { ...WORK, party: [1, 3] }),
  comes('parent', 'school', 'home', [[7.2, 7.8, 8.2, 0.15]], { ...WORK, party: [2, 2] }),
  comes('parent', 'kindergarten', 'home', [[7, 8.1, 9.2, 0.6]], { ...WORK, party: [2, 2] }),
  goes('parent', 'kindergarten', 'home', [[16, 17.7, 19, 0.6]], { ...WORK, party: [2, 2] }),
  comes('student', 'university', 'home', [[7.6, 8.4, 9.6, 0.5], [11.5, 13, 14.5, 0.15]], { ...WORK, via: RIDE, party: [1, 2] }),
  goes('student', 'university', 'home', [[11.5, 14, 19, 0.25]], { ...WORK, via: RIDE, party: [1, 3] }),
  goes('student', 'university', 'cafe', [[11.5, 13, 15, 0.1]], { ...WORK, party: [2, 3] }),

  // Trade and services, for one visitor of the busiest hour.
  comes('pensioner', 'shop', 'home', [[8, 10.5, 14, 0.3]]),
  comes('clerk', 'shop', 'work', [[12, 13, 15, 0.2], [16.5, 18.7, 21, 0.3]], { via: RIDE }),
  goes('clerk', 'shop', 'home', [[8, 13, 17, 0.3], [16, 19, 22.4, 0.6]], { via: RIDE }),
  goes('student', 'shop', 'home', [[12, 16, 21, 0.2]], { party: [1, 2] }),
  comes('seller', 'bazaar', 'home', [[5.2, 6.7, 9, 0.3]], { via: RIDE }),
  goes('seller', 'bazaar', 'home', [[15, 18.6, 20.3, 0.3]], { via: RIDE }),
  comes('pensioner', 'bazaar', 'home', [[6, 10, 15, 0.45]], { via: RIDE }),
  comes('parent', 'bazaar', 'home', [[8, 12, 18, 0.2]], { via: RIDE, party: [2, 3] }),
  comes('clerk', 'bazaar', 'home', [[8, 13, 19, 0.35]], { via: RIDE, party: [1, 2] }),
  comes('tourist', 'bazaar', 'hotel', [[9, 12, 17, 0.06]], { via: RIDE, party: [2, 3] }),
  goes('clerk', 'bazaar', 'home', [[8, 14, 20.2, 0.5]], { via: RIDE, party: [1, 2] }),
  goes('pensioner', 'bazaar', 'home', [[7, 11.5, 17, 0.45]], { via: RIDE }),
  comes('pensioner', 'pharmacy', 'home', [[8, 11, 20, 0.5], [-1, 0, 25, 0.02]]),
  goes('pensioner', 'pharmacy', 'home', [[8, 12, 21, 0.5]]),
  comes('pensioner', 'clinic', 'home', [[7.6, 9, 13, 0.6]], { ...WORK, via: RIDE }),
  comes('parent', 'clinic', 'home', [[8, 10, 16, 0.25]], { ...WORK, via: RIDE, party: [2, 2] }),
  goes('pensioner', 'clinic', 'home', [[8.6, 11.5, 18, 0.7]], { ...WORK, via: RIDE }),
  // The five prayers move with the sun; these are their usual hours.
  comes('pensioner', 'mosque', 'home', [[4.4, 5, 5.6, 0.2], [12.2, 12.8, 13.2, 0.8], [16, 16.8, 17.3, 0.3], [18, 19, 20.5, 0.3]], { party: [1, 3] }),
  goes('pensioner', 'mosque', 'home', [[5.2, 5.7, 6.2, 0.2], [13, 13.4, 14, 0.8], [17, 17.4, 18, 0.3], [18.8, 20, 21.4, 0.3]], { party: [1, 3] }),
  comes('pensioner', 'church', 'home', [[7.5, 9, 11, 0.4], [16, 17, 18, 0.3]], { via: RIDE }),
  goes('pensioner', 'church', 'home', [[9.5, 11, 13, 0.4], [17, 18.2, 19, 0.3]], { via: RIDE }),
  comes('clerk', 'cafe', 'work', [[11.6, 13, 14.5, 0.4], [17.5, 19.5, 22, 0.35]], { via: RIDE, party: [1, 3] }),
  comes('student', 'cafe', 'home', [[12, 18, 22, 0.3]], { via: RIDE, party: [2, 4] }),
  goes('clerk', 'cafe', 'home', [[12.5, 14, 16, 0.3], [18.5, 21, 23.3, 0.5]], { via: RIDE, party: [1, 3] }),

  // A teahouse, for one seat: friends come together, at noon and in the evening.
  comes('pensioner', 'teahouse', 'home', [[10.8, 12.3, 14, 0.18], [17, 19, 22, 0.16]], { party: [2, 5] }),
  comes('worker', 'teahouse', 'plant', [[11, 12.7, 14, 0.14], [17, 19.5, 22, 0.14]], { party: [2, 5], via: RIDE }),
  comes('clerk', 'teahouse', 'work', [[11.5, 12.8, 14, 0.08]], { ...WORK, party: [2, 4], via: RIDE }),
  goes('pensioner', 'teahouse', 'home', [[11.6, 13.4, 15.5, 0.17], [18, 20.5, 23.4, 0.16]], { party: [2, 4] }),
  goes('worker', 'teahouse', 'home', [[11.8, 13.6, 15.5, 0.14], [18, 21, 23.4, 0.14]], { party: [2, 4], via: RIDE }),

  // Sights and rest.
  comes('tourist', 'sight', 'hotel', [[8.5, 11, 19, 0.7]], { via: RIDE, party: [1, 3] }),
  goes('tourist', 'hotel', 'sight', [[8, 10, 14, 0.25]], { via: RIDE, party: [1, 3] }),
  comes('tourist', 'hotel', 'sight', [[12, 18, 22, 0.25]], { via: RIDE, party: [1, 3] }),
  comes('pensioner', 'park', 'home', [[7, 9.5, 13, 0.25], [16.5, 18.8, 21, 0.4]], { party: [1, 2] }),
  comes('parent', 'park', 'home', [[10, 12, 15, 0.12], [16.5, 19, 22, 0.45]], { party: [2, 4] }),
  comes('student', 'park', 'university', [[13, 19, 22.5, 0.35]], { party: [2, 3], via: RIDE }),
  comes('parent', 'playground', 'home', [[9, 11, 13, 0.4], [16.5, 18.8, 21, 0.8]], { party: [2, 3] }),

  // Around a stop and an entrance to the metro, for one passenger of the busiest hour.
  ...RIDE.flatMap(at => [
    goes('clerk', at, 'work', [[7, 8.5, 10, 0.6], [10, 13, 17, 0.12]], WORK),
    comes('clerk', at, 'work', [[12, 14, 17, 0.12], [16.5, 18.2, 20.5, 0.6]], WORK),
    goes('clerk', at, 'home', [[16.5, 18.7, 22.5, 0.4], [21, 23, 24, 0.05]]),
    comes('clerk', at, 'home', [[6, 8, 10, 0.4], [9, 12, 17, 0.1]]),
    goes('student', at, 'university', [[7.5, 8.4, 9.5, 0.25]], WORK),
    comes('student', at, 'university', [[12, 14.5, 19, 0.15]], WORK),
    goes('pensioner', at, 'bazaar', [[7, 10, 15, 0.2]]),
    comes('pensioner', at, 'bazaar', [[8, 12, 18, 0.2]]),
    goes('clerk', at, 'shop', [[9, 18, 22, 0.15]]),
    comes('clerk', at, 'shop', [[9, 18, 22, 0.12]]),
    goes('tourist', at, 'sight', [[9, 12, 18, 0.05]], { party: [1, 3] }),
  ] as Rule[]),
];

/** Under the open sky: the heat of a summer afternoon keeps people away until the sun is down, and so does the winter all day. */
const OUTDOORS: readonly Place[] = ['teahouse', 'park', 'playground'];
const mild = (place: Place, { hour, month }: When) => (!OUTDOORS.includes(place) ? 1 : month > 5 && month < 9 ? (hour > 19.5 ? 1.9 : hour > 14 ? 0.6 : 1) : place !== 'teahouse' && (month < 3 || month > 11) ? 0.4 : 1);
const OF = new Map<Place, Rule[]>();
for (const r of RULES) OF.set(r.at, [...(OF.get(r.at) ?? []), r]);

/** The map knows but a part of the shops and offices: there are more reasons to go out than places on it. */
const BUSY = 2;
function rate({ days, when, at, far, out }: Rule, now: When) {
  if (days && (days === 'rest') !== now.rest) return 0;
  const open = (place: Place, later: number) => isOpen(place, { ...now, hour: now.hour + later });
  // Nobody sets out for a place that will be shut or about to shut; the last ones leave a little after closing.
  if (out ? !open(far, 0.5) || !(open(at, 0) || open(at, -0.5)) : !open(at, 0.3) || !open(at, 0.6)) return 0;
  let sum = 0;
  for (const [from, peak, to, most] of when) if (now.hour > from && now.hour < to) sum += most * (now.hour < peak ? (now.hour - from) / (peak - from) : (to - now.hour) / (to - peak));
  return sum * mild(at, now) * BUSY;
}
const heads = ({ party: [least, most] = [1, 1] }: Rule) => (least + most) / 2;

/** How many companies an hour set out from this place or for it, and how many people that is, for one unit of its size. */
export function flow(at: Place, now: When) {
  let [groups, people] = [0, 0];
  for (const r of OF.get(at) ?? []) {
    const some = rate(r, now);
    groups += some;
    people += some * heads(r);
  }
  return { groups, people };
}

export interface Errand {
  who: Role;
  /** The true beginning and end of the way, which may lie beyond what one walks. */
  from: Place;
  to: Place;
  /** The place the rule is about is where they set out from. */
  out: boolean;
  /** What to look for nearby as the other end, the wanted one first. */
  far: Place[];
  /** How many go together. */
  party: number;
  /** What the occasion is called, for those who go to one or come from it. */
  words?: Occasion['words'];
}
/** What brings somebody here or takes them away at this hour; null when nothing does. */
export function errand(at: Place, now: When, seed: number): Errand | null {
  const rules = OF.get(at) ?? [];
  let left = chance(seed, 1) * rules.reduce((sum, r) => sum + rate(r, now), 0);
  const rule = rules.find(r => (left -= rate(r, now)) < 0);
  if (!rule) return null;
  const { who, far, out, via = [], party: [least, most] = [1, 1] } = rule;
  const open = (chance(seed, 2) < 0.5 ? via : [...via].reverse()).filter(p => isOpen(p, now));
  return { who, from: out ? at : far, to: out ? far : at, out, far: chance(seed, 3) < 0.45 ? [far, ...open] : [...open, far], party: least + Math.floor(chance(seed, 4) * (most - least + 1)) };
}

/** Where to after a rest, a visit or a wait in vain. */
export const homeward = ({ who, to, party, words }: Errand, now: When): Errand => {
  const home: Place = who === 'tourist' ? 'hotel' : 'home';
  return { who, from: to, to: home, out: true, far: [home, ...RIDE.filter(p => isOpen(p, now)), ...(home === 'hotel' ? [] : ['shop' as const])], party, words };
};

/** Seconds spent in the open at the end of the way; null for those who go in. */
export function stay(place: Place, seed: number): number | null {
  const range = ({ bazaar: [25, 120], bench: [60, 260], park: [60, 260], playground: [120, 420], sight: [40, 160], teahouse: [1800, 5400] } as Partial<Record<Place, [number, number]>>)[place];
  return range ? range[0] + chance(seed, 5) * (range[1] - range[0]) : null;
}

/** Something that calls people together for a while; weddings and funerals are to be told in these words. */
export interface Occasion {
  x: number;
  z: number;
  /** O'clock. */
  from: number;
  to: number;
  guests: number;
  who: Role[];
  stand: Stand;
  /** How they come: one by one, in groups, or all together behind one another. */
  walk: 'alone' | 'party' | 'procession';
  /** For the card: "на свадьбу", "на свадьбе", "со свадьбы". */
  words: [to: string, at: string, from: string];
}
export type Stand = 'circle' | 'row' | 'crowd';
/** Metres ahead and to the right of the middle, and where to look, radians from ahead, for number i of n. */
export function formation(stand: Stand, i: number, n: number): [ahead: number, aside: number, turn: number] {
  if (stand === 'row') return [-Math.floor(i / 10) * 0.9, ((i % 10) - (Math.min(n, 10) - 1) / 2) * 0.75, 0];
  if (stand === 'crowd') {
    const [r, a] = [0.9 * Math.sqrt(i + 0.5), i * 2.4];
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  }
  const [r, a] = [Math.max(0.62, n * 0.19), (i / n) * 2 * Math.PI];
  return [Math.cos(a) * r, Math.sin(a) * r, a + Math.PI];
}
/** Guests are there half an hour before it begins, and leave in the last quarter of an hour. */
export const guestsAt = ({ from, to, guests }: Occasion, hour: number) => Math.round(guests * Math.max(0, Math.min(1, (hour - from + 0.5) / 0.5, (to - hour) / 0.25)));

// ---------- what a place is ----------
/** Streets and quarters named after a school or a bazaar, and places that are no more. */
const NOT = /kochasi|\bkocha\b|\bulisa|\bproezd|passage|otish|\btupik|\bberk\b|street|dead end|mahall|massiv|dahasi|mavzesi|pereulok|kvartal|bivsh|internet|pleysteyshn|playstation/;
/** In this order: the first that fits wins. Names are spelled as normalize() leaves them. */
const NAMES: [Place, RegExp][] = [
  ['teahouse', /ch[ao][yi]h[ao]n|\boshhona|\bosh markaz|mill?iy.{0,3} ?t[ao]+m|\bplov|\bpalov|palovhona|besh ko?zon|nasionaln\w+ (kuhnya|blyud)/],
  ['kindergarten', /detsk\w+ sad|detsad|bog.?cha|kindergarten|\byasli/],
  ['university', /universit|\binstitut|fakultet|akademiya|academy/],
  ['school', /shkola|maktab|\bschool|\blis[ey]|gimnazi|gymnasium|kolledj|kollej|tehnikum/],
  ['pharmacy', /aptek|dorihona|pharm|\bdarmon\b/],
  ['clinic', /poliklinik|klinik|clinic|bolnis|shifohona|hospital|stomatolog|\bdental|rodilniy|tugrukhona|medisinskiy sentr/],
  ['mosque', /masjid|mechet|mosque/],
  ['church', /sobor|serkov|church|\bhram\b|kirha/],
  ['bazaar', /\bboz[ao]r|\bbaz[ao]r|\brinok|dehkon/],
  ['hotel', /gostinis|\bhotel|hostel|mehmonhona/],
  ['sight', /muze[yi]|museum|teatr|theatre|\bsirk\b|madrasa|medrese|mavzole|minoret/],
  ['cafe', /\b(k|c)afe\b|restoran|restaurant|\bevos|lavash|burger|pizz|coffee|kofe|bellissimo|\bbar\b|somsa|samsa/],
  ['shop', /magazin|market|korzinka|\bmakro\b|havas|baraka|savdo|mebel|\bstore\b|\bshop\b|lepeshk|\bhleb|\bnon\b|pekarn|safia|\bsum\b|\btsum\b|ozon|salon|sartarosh/],
  ['work', /\bbank|posolstvo|embassy|ministerstvo|vazirlig|hokimiyat|komitet|upravlenie|boshkarma|notari|otdelenie|\bofis|office|biznes|business/],
  ['plant', /\bzavod|fabrika|sklad\b|\bbaza\b|avtoservis|avtomoyk|prohodnaya|servis|vulkanizasiya/],
];
/** What the name of a place on the map says it is. */
export function placeOf(name: string): Place | null {
  const text = normalize(name);
  if (NOT.test(text)) return null;
  return NAMES.find(([, words]) => words.test(text))?.[0] ?? null;
}
/** Square metres on all floors. */
export const roomIn = (b: Building, area: number) => area * Math.max(1, b.l ?? Math.round(b.h / 31));
/** Kind of a building and how many it holds: residents, workers, pupils, visitors in the busiest hour. `area` in square metres. */
export function useOf(b: Building, area: number): { place: Place; size: number } | null {
  const room = roomIn(b, area);
  const named = b.w ?? (b.u ? 'university' : b.n ? placeOf(b.n) : null);
  if (area < 30 || b.m) return null;
  if (named) return { place: named, size: SIZE[named]?.(room) ?? 20 };
  if (b.k === Kind.public) return { place: 'work', size: Math.min(250, room / 30) };
  if (b.k === Kind.house) return area < 420 ? { place: 'home', size: 5 } : { place: 'plant', size: Math.min(40, room / 120) };
  return { place: 'home', size: Math.min(350, room / 30) };
}
const SIZE: Partial<Record<Place, (room: number) => number>> = {
  school: room => Math.max(200, Math.min(700, room / 6)), kindergarten: () => 90, university: room => Math.min(500, room / 12), work: room => Math.min(300, room / 25), plant: room => Math.min(60, room / 100),
  shop: room => Math.min(160, 15 + room / 25), bazaar: room => Math.min(3500, 500 + room / 2), clinic: room => Math.min(120, 20 + room / 40), mosque: room => Math.min(300, 40 + room / 5), hotel: room => Math.min(120, room / 40), sight: () => 50, teahouse: () => 60, cafe: () => 30,
};
/** The same for a place known only as a point: most take a floor or a part of it, some the whole house. */
export const usual = (place: Place, room = 400) => SIZE[place]?.(room) ?? 20;
export const WHOLE: readonly Place[] = ['school', 'kindergarten', 'university', 'clinic', 'hotel', 'mosque', 'church', 'bazaar', 'sight'];

// ---------- words for the card ----------
const WORDS: Record<Place, [to: string, from: string]> = {
  home: ['домой', 'из дома'], work: ['на работу', 'с работы'], plant: ['на работу', 'с работы'], site: ['на стройку', 'со стройки'], school: ['в школу', 'из школы'], kindergarten: ['в детский сад', 'из детского сада'], university: ['на занятия', 'с занятий'],
  shop: ['в магазин', 'из магазина'], bazaar: ['на базар', 'с базара'], pharmacy: ['в аптеку', 'из аптеки'], clinic: ['в поликлинику', 'из поликлиники'], mosque: ['в мечеть', 'из мечети'], church: ['в церковь', 'из церкви'], teahouse: ['в чайхану', 'из чайханы'], cafe: ['в кафе', 'из кафе'],
  hotel: ['в гостиницу', 'из гостиницы'], sight: ['смотреть город', 'с осмотра города'], park: ['в парк', 'из парка'], bench: ['отдохнуть на лавочке', 'с лавочки'], playground: ['на детскую площадку', 'с детской площадки'], stop: ['на остановку', 'с остановки'], metro: ['к метро', 'от метро'], event: ['на праздник', 'с праздника'], visit: ['в гости', 'из гостей'],
};
const HERE: Partial<Record<Place, string>> = { stop: 'Ждёт автобус', bazaar: 'Выбирает товар на базаре', park: 'Отдыхает в парке', bench: 'Отдыхает у лавочки', playground: 'Гуляет на детской площадке', sight: 'Осматривает город', teahouse: 'Пьёт чай с друзьями' };
/** Models of women and girls begin with these letters. */
const ROLE: Record<Role, [him: string, her: string]> = {
  schoolchild: ['Школьник', 'Школьница'], student: ['Студент', 'Студентка'], worker: ['Рабочий', 'Работница'], builder: ['Строитель', 'Строитель'], clerk: ['Служащий', 'Служащая'], seller: ['Продавец', 'Продавец'], pensioner: ['Пенсионер', 'Пенсионерка'], parent: ['Отец', 'Мать'], tourist: ['Турист', 'Туристка'],
};
export const roleName = (who: Role, her: boolean, child = false) => (child ? 'Ребёнок' : ROLE[who][Number(her)]);

/** What the card says somebody does: `end` is where the walk itself ends. */
export function phrase({ from, to, party, who, words }: Errand, end: Place, doing: 'walk' | 'wait' | 'stay' | 'talk', child = false) {
  const [there, back] = [words && to === 'event' ? words[0] : WORDS[to][0], words && from === 'event' ? words[2] : WORDS[from][1]];
  const whole = `${back} ${there}`;
  if (doing === 'talk') return `Встретил знакомых по дороге ${whole}`;
  if (doing === 'wait') return `${HERE.stop}, едет ${there}`;
  if (doing === 'stay') return words && end === 'event' ? words[1][0].toUpperCase() + words[1].slice(1) : (HERE[end] ?? 'Остановился');
  const along = child ? 'со взрослым ' : party < 2 ? '' : who === 'parent' ? 'с ребёнком ' : to === 'teahouse' || from === 'teahouse' ? 'с друзьями ' : 'в компании ';
  return end === to || !RIDE.includes(end) ? `Идёт ${along}${to === 'teahouse' ? there : whole}` : `Идёт ${along}${from === 'home' ? '' : `${back} `}${WORDS[end][0]}, дальше ${there}`;
}

/** Which of the models of people.ts such a person may look like. */
export const LOOKS: Record<Role, readonly Name[]> = {
  schoolchild: ['k01', 'g01', 'g02'],
  student: ['m10', 'f08', 'm17', 'f01', 'm11', 'f11'],
  worker: ['m05', 'm17', 'm02', 'm11', 'm14', 'm10'],
  builder: BUILDERS,
  clerk: ['b01', 'f02', 'b06', 'f05', 'm03', 'bf3', 'm02', 'f15', 'm08'],
  seller: ['m05', 'f06', 'm08', 'f11', 'm14', 'f14'],
  pensioner: ['m15', 'f06', 'm03', 'f14', 'm05', 'm14'],
  parent: ['f11', 'f05', 'm02', 'f14', 'f01', 'm08', 'f08'],
  tourist: ['f01', 'm11', 'f08', 'm17', 'm08', 'm10'],
};
/** Mostly men of middle age and older go to a teahouse. Nobody in a skirt or a long shirt: cross-legged their clothes tear. */
export const TEA_LOOKS: readonly Name[] = ['m03', 'm05', 'm14', 'm02', 'm03', 'm05', 'b06', 'm08'];
/** Metres a second. */
export const PACE: Record<Role, number> = { schoolchild: 1.3, student: 1.45, worker: 1.4, builder: 1.35, clerk: 1.45, seller: 1.35, pensioner: 0.95, parent: 1.1, tourist: 1.1 };
