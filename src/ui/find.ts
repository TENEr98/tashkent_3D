import type { Addresses, OldStreet, SearchEntry } from '../../engine/types.ts';
import { normalize } from '../../engine/words.ts';

/** `own`: where the name itself ends in the text and its other names begin. */
export type Prepared = { entry: SearchEntry; text: string; own: number }[];
export const prepare = (entries: SearchEntry[]): Prepared => entries.map(entry => {
  const name = ` ${normalize(entry[0])}`;
  return { entry, text: `${name} ${normalize(entry[3] ?? '')}`, own: name.length };
});

// People say "Амира Темура" and "Улугбека" where the map has "Amir Temur" and "Ulugʻbek".
const bare = (word: string) => (word.length > 4 ? word.replace(/a$/, '') : word);
/** Asks for the words as they were typed, and only when there is nothing of the kind for their bare forms. */
const either = <T>(words: string[], ask: (words: string[]) => T[]) => {
  const found = ask(words);
  return found.length ? found : ask(words.map(bare));
};

/** Every typed word must begin a word of the name. First what is called so itself and not by another name only, then shorter names, and of the same ones the nearer to the middle of the city. */
export function find(places: Prepared, query: string, limit = 8) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return either(words, all => places.filter(p => all.every(w => p.text.includes(` ${w}`))).map(({ entry, text, own }) => ({ entry, other: all.some(w => text.indexOf(` ${w}`) >= own) })))
    .sort(({ entry: a, other: s }, { entry: b, other: t }) => Number(s) - Number(t) || a[0].length - b[0].length || Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2]))
    .slice(0, limit)
    .map(p => p.entry);
}

/** "музей", "отели": the whole list is asked for and not one place. A few letters may still be missing. */
export const kindOf = <K extends { words: string[] }>(kinds: K[], query: string) => {
  const typed = normalize(query.trim());
  return typed.length > 3 ? kinds.find(k => k.words.some(w => normalize(w).startsWith(typed))) : undefined;
};
/** The list of one kind, then whatever else the map has under this word: the same place is not told twice. */
export const withRest = <S extends { name: string; x: number; z: number }>(spots: S[], rest: SearchEntry[]) =>
  rest.filter(([name, x, z]) => !spots.some(s => normalize(s.name) === normalize(name) || Math.hypot(s.x - x, s.z - z) < 70));

/** Streets with their normalized names, without the words for "street" that everybody types differently. */
export const prepareStreets = (all: Addresses) => Object.keys(all).map(street => ({ street, text: ` ${normalize(street).replace(STREET, ' ')}` }));
export const STREET = /(^|\s)(kochasi|kocha|ulisa|ul\.?|shoh|prospekt|pr\.?|tor|proezd|yoli|street|str\.?|dom|d\.?|uy)(?=\s|,|$)/g;
const house = (text: string) => normalize(text).replace(/[^0-9a-z/]/g, '').replace(/uy$/, '');

/** "Чиланзар 12": words name the street, the last word with a digit the house. */
export function findAddress(all: Addresses, streets: { street: string; text: string }[], query: string, limit = 6): SearchEntry[] {
  const words = normalize(query).replace(/,/g, ' ').replace(STREET, ' ').split(/\s+/).filter(Boolean);
  const number = words.length > 1 && /^\d/.test(words.at(-1)!) ? house(words.pop()!) : null;
  if (number === null || !words.length) return [];
  const found = either(words, typed => streets.filter(({ text }) => typed.every(w => text.includes(` ${w}`))).flatMap(({ street }) =>
    all[street].flatMap(([n, x, z]): { entry: SearchEntry; exact: boolean }[] => {
      const h = house(n);
      return h.startsWith(number) ? [{ entry: [`${street}, ${n}`, x, z], exact: h === number }] : [];
    })));
  return found.sort((a, b) => Number(b.exact) - Number(a.exact) || a.entry[0].length - b.entry[0].length).slice(0, limit).map(f => f.entry);
}

export type OldPrepared = { street: OldStreet; names: { name: string; text: string }[] }[];
export const prepareOld = (streets: OldStreet[]): OldPrepared => streets.map(street => ({ street, names: street.old.map(([name]) => ({ name, text: ` ${normalize(name)}` })) }));

// People say "Пушкинская" and "Луначарского" where the map has "Пушкина" and "Луначарское".
const stem = (word: string) => (word.length < 6 ? word : word.replace(/(skaya|skiy|skoe|skogo)$|(aya|oe|ogo|oy|iy)$/, ''));

/** Streets that used to be called what was typed; renamings with a known year first. */
export function findOld(streets: OldPrepared, query: string, limit = 6) {
  const words = normalize(query).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return [];
  const found: { street: OldStreet; was: string; year: number }[] = [];
  for (const { street, names } of streets) {
    const i = names.findIndex(n => words.every(w => n.text.includes(` ${w}`)));
    if (i >= 0) found.push({ street, was: names[i].name, year: street.old[i][2] ?? 0 });
  }
  return found.sort((a, b) => Number(b.year > 0) - Number(a.year > 0) || a.street.n.length - b.street.n.length).slice(0, limit);
}

const BEFORE_THE_NAME = /^((улица|ул\.|проспект|проезд|тупик|переулок|малая|большая|\d+-?[^\s\d]{0,2})\s+)+/i;

/** One line per old name and street, filed under the first letter of the name itself: "улица Энгельса" is under Э. */
export function oldIndex(streets: OldStreet[]) {
  const rows = streets.flatMap(street =>
    street.old.map(([name]) => {
      const sort = name.replace(BEFORE_THE_NAME, '').replace(/^["«]/, '');
      return { name, street, sort, letter: /\d/.test(sort[0]) ? '0-9' : /[a-z]/i.test(sort[0]) ? 'A-Z' : sort[0].toUpperCase().replace('Ё', 'Е') };
    }),
  );
  return rows.sort((a, b) => a.sort.localeCompare(b.sort, 'ru') || a.street.n.localeCompare(b.street.n, 'ru'));
}
