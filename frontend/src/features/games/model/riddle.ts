// The daily riddle: one place a day, the same for everybody, without a server.
import { placeOf } from '../../../../../engine/people/errands.ts';
import type { ParksData } from '../../../../../engine/ground/parks-layout.ts';
import type { SearchEntry, Transport } from '../../../../../engine/types.ts';
import { LANDMARKS } from '../../../../tashkent/landmarks/index.ts';
import { SPOTS } from '../../../entities/place/index.ts';

export interface Riddle {
  name: string;
  /** For scene.restore: the place, and the camera a little way off and above it. */
  view: string;
}

/** A year has 366 days: every day gets its own place, so there must be more places than that. */
const MIN = 370;
/** Same as SITE in frontend/vite/pages.ts: the share text names the site, never the place. */
const SITE = 'https://view-tashkent3d.uz';
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const viewOf = (x: number, z: number) => `${Math.round(x)},${Math.round(z)},${Math.round(x + 90)},40,${Math.round(z + 90)}`;

/** Every place the riddle may ask about, in a fixed order; the same files give the same list. */
export function riddles(names: SearchEntry[], { parks }: Pick<ParksData, 'parks'>, { metro }: Pick<Transport, 'metro'>): Riddle[] {
  const found = new Map<string, Riddle>();
  const add = (name: string, x: number, z: number) => {
    if (!found.has(name)) found.set(name, { name, view: viewOf(x, z) });
  };
  for (const l of LANDMARKS) if (l.page !== false) add(l.name, l.clear[0][0], l.clear[0][1]);
  for (const s of SPOTS) add(s.name, s.x, s.z);
  for (const line of metro) for (const [name, x, z] of line.stops) add(`Станция метро «${name}»`, x, z);
  // A park is named by its outline; a corner of it is close enough to look at.
  for (const park of parks) if (park.k === 'park' && park.n && park.n.length > 5) add(park.n, park.p[0][0] / 10, park.p[0][1] / 10);
  // Not enough yet: theatres, markets and universities from the names of the city.
  if (found.size < MIN) {
    for (const [name, x, z] of names) {
      const kind = placeOf(name);
      if (kind === 'sight' || kind === 'bazaar' || kind === 'university') add(name, x, z);
    }
  }
  return [...found.values()];
}

/** Seeded shuffle: the same seed, the same order, and no Math.random. */
function shuffled<T>(items: T[], seed: number): T[] {
  const out = items.slice();
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Days since the first of January of the date's year: 0 for 1 January. */
const dayOf = (date: string) => Math.round((Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / 864e5);
const previous = (date: string) => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);

/** The place of the day: the list is shuffled once for the year, then the day of the year takes its place in it. */
export function riddleOf(date: string, all: Riddle[]): Riddle {
  return shuffled(all, Number(date.slice(0, 4)))[dayOf(date) % all.length];
}

/** The right name and three wrong ones, in a random-looking order that stays the same for the date. */
export function answers(all: Riddle[], riddle: Riddle, date: string): string[] {
  const seed = Number(date.replaceAll('-', ''));
  const wrong = shuffled(all.filter(r => r.name !== riddle.name), seed).slice(0, 3).map(r => r.name);
  return shuffled([riddle.name, ...wrong], seed + 1);
}

/** Days in a row up to this one, counting only the days that were played. */
export function streak(saved: string[], date: string) {
  const days = new Set(saved);
  let n = 0;
  for (let day = date; days.has(day); day = previous(day)) n++;
  return n;
}

const daysWord = (n: number) => (n % 100 >= 11 && n % 100 <= 14 ? 'дней' : n % 10 === 1 ? 'день' : n % 10 >= 2 && n % 10 <= 4 ? 'дня' : 'дней');

/** The text for friends: the day and the result, without the name of the place. tries 0 means not guessed. */
export function shareText(date: string, tries: number, streakDays: number) {
  const [, month, day] = date.split('-').map(Number);
  const result = tries === 0 ? 'не угадал' : tries === 1 ? 'угадал с первой попытки' : `угадал со ${tries}-й попытки`;
  return `Живой Ташкент, загадка ${day} ${MONTHS[month - 1]}: ${result}, серия ${streakDays} ${daysWord(streakDays)}\n${SITE}`;
}
