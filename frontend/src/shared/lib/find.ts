import { type District, districtOf } from '../../../../engine/ground/where.ts';
import type { Addresses, OldStreet, SearchEntry } from '../../../../engine/types.ts';
import { normalize } from '../../../../engine/words.ts';

const STATION = /(^| )(stansiya|stansiyasi|metro|metrosi|bekat|bekati|station)(?= |$)/g;
const parts = (text: string) => text.split(/[^0-9a-z]+/).filter(Boolean);
/** A name as it is compared for being the very same: no signs, and a station is called by its own name. */
const plain = (text: string) => parts(normalize(text)).join(' ').replace(STATION, '').trim();

/** `own`: where the name itself ends in the text and its other names begin. */
export type Prepared = { entry: SearchEntry; text: string; own: number; plain: string; words: string[]; ownWords: number }[];
export const prepare = (entries: SearchEntry[]): Prepared => entries.map(entry => {
  const spelled = normalize(entry[0]);
  // "чиланзар 5" is how people type "Чиланзар-5".
  const name = ` ${spelled}${spelled.includes('-') ? ` ${spelled.replace(/-/g, ' ')}` : ''}`;
  const other = normalize(entry[3] ?? '');
  const own = parts(spelled);
  return { entry, text: `${name} ${other}`, own: name.length, plain: plain(entry[0]), words: [...new Set([...own, ...parts(other)])], ownWords: new Set(own).size };
});

// People say "Амира Темура" and "Улугбека" where the map has "Amir Temur" and "Ulugʻbek".
const bare = (word: string) => (word.length > 4 ? word.replace(/a$/, '') : word);
/** Asks for the words as they were typed, and only when there is nothing of the kind for their bare forms. */
const either = <T>(words: string[], ask: (words: string[]) => T[]) => {
  const found = ask(words);
  return found.length ? found : ask(words.map(bare));
};

/** "ул.Навои, д.5": a dot or a comma is as good as a space. */
const spaced = (query: string) => normalize(query).replace(/[.,]/g, ' ').replace(/(^| )(d|dom|uy)(?=\d)/g, '$1$2 ');
const typedWords = (query: string) => spaced(query).split(/\s+/).filter(Boolean);
/** The Uzbek and the everyday word for a market, where the map has "базар". */
const inRussian = (word: string) => word.replace(/^(bozor|bozori|rinok)$/, 'bazar').replace(/^r-n$/, 'rayon');

/** One place is often mapped several times under one name: only the first of those near each other stays. */
export function once(entries: SearchEntry[]) {
  const kept: SearchEntry[] = [];
  for (const e of entries) if (!kept.some(k => plain(k[0]) === plain(e[0]) && STATION_ROW.test(k[0]) === STATION_ROW.test(e[0]) && Math.hypot(k[1] - e[1], k[2] - e[2]) < 1500)) kept.push(e);
  return kept;
}
const STATION_ROW = /станция|метро|metro/i;

/** Every typed word must begin a word of the name. First what is called exactly so, then what is called so itself and not by another name only, then shorter names, and of the same ones the nearer to the middle of the city. */
export function find(places: Prepared, query: string, limit = 8, loose = true) {
  const words = typedWords(query);
  if (!words.length) return [];
  const ask = (typed: string[]) => either(typed, all => places.filter(p => all.every(w => p.text.includes(` ${w}`))).map(p => ({ entry: p.entry, plain: p.plain, words: p.words, other: all.some(w => p.text.indexOf(` ${w}`) >= p.own) })));
  let found = ask(words);
  // "улица", "дом", "ko'chasi": the map may well have the name without them.
  const named = words.join(' ').replace(STREET, ' ').split(' ').filter(Boolean);
  // Not `loose` when several lists are asked in turn: a guess in one must not outrank the very name in the next.
  if (loose && !found.length && named.length && named.length < words.length) found = ask(named);
  if (!found.length && words.some(w => inRussian(w) !== w)) found = ask(words.map(inRussian));
  if (!found.length && words.includes('bazar')) found = ask(words.map(w => (w === 'bazar' ? 'rinok' : w)));
  const whole = plain(query);
  // "Yunusobod" is the very name of "Юнусабад", in another language.
  const very = (p: { plain: string; words: string[] }) => (p.plain === whole ? 2 : p.words.includes(whole) && apart(p.plain, whole)[whole.length] <= forgiven(whole) ? 1 : 0);
  const sorted = found.sort((a, b) => very(b) - very(a) || Number(a.other) - Number(b.other) || a.entry[0].length - b.entry[0].length || Math.hypot(a.entry[1], a.entry[2]) - Math.hypot(b.entry[1], b.entry[2]));
  return once(sorted.slice(0, limit * 8).map(p => p.entry)).slice(0, limit);
}

/** How many letters have to be changed to get `a` from each beginning of `b`: one table, and no new arrays, for this is asked of every word of the city. */
let row = new Uint16Array(64);
function apart(a: string, b: string) {
  if (row.length <= b.length) row = new Uint16Array(b.length * 2);
  for (let j = 0; j <= b.length; j++) row[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let corner = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const over = row[j];
      row[j] = Math.min(over + 1, row[j - 1] + 1, corner + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
      corner = over;
    }
  }
  return row;
}
/** Slips that still leave a word recognisable. A number with another figure is another number. */
const forgiven = (word: string) => (/\d/.test(word) || word.length < 4 ? 0 : word.length < 6 ? 1 : word.length < 10 ? 2 : 3);

/** The names that look most like what was typed. `close` leaves out those that are too far to be a slip of the pen. */
export function similar(places: Prepared, query: string, limit = 3, close = false) {
  let words = normalize(query).split(/[\s,:]+/).filter(Boolean);
  if (close) words = words.join(' ').replace(STREET, ' ').replace(STATION, ' ').split(/[\s.]+/).filter(Boolean);
  if (!words.length) return [];
  const seen = words.map(() => new Map<string, number>());
  // A word that is only begun is as good as the whole of it.
  const miss = (i: number, word: string) => {
    let m = seen[i].get(word);
    if (m === undefined) {
      const typed = words[i];
      let slips = typed.length;
      if (typed.length - word.length <= 3) {
        const to = apart(typed, word);
        slips = Math.min(to[word.length], to[Math.min(word.length, typed.length)] + 0.3);
      }
      seen[i].set(word, (m = close && slips > forgiven(typed) + 0.3 ? Infinity : slips / typed.length));
    }
    return m;
  };
  const best: { entry: SearchEntry; miss: number }[] = [];
  for (const p of places) {
    let sum = 0;
    for (let i = 0; i < words.length && sum < Infinity; i++) {
      let least = Infinity;
      // A word of the name itself is worth a little more than one of its other names: own words stand first.
      for (let k = 0; k < p.words.length; k++) least = Math.min(least, miss(i, p.words[k]) + (k < p.ownWords ? 0 : 0.02));
      sum += least;
    }
    if (sum < Infinity) best.push({ entry: p.entry, miss: sum + p.ownWords * 0.01 });
  }
  // Of equals the order of the list decides: the famous places stand first in it.
  best.sort((a, b) => a.miss - b.miss);
  return once(best.slice(0, 40).map(b => b.entry)).slice(0, limit);
}

/** Two places of one name are told apart by their districts; a line that would still say the same as one above is not shown. */
export function labelled(entries: SearchEntry[], districts: District[]) {
  const named = (name: string) => entries.filter(e => plain(e[0]) === plain(name)).length;
  const rows = entries.map(entry => {
    const district = named(entry[0]) > 1 ? districtOf(districts, entry[1], entry[2]) : null;
    return { entry, label: district ? `${entry[0]}, ${district.name} район` : entry[0] };
  });
  return rows.filter((row, i) => rows.findIndex(r => r.label === row.label) === i);
}

/** The metro as the search knows places: the map has a sign of only some of the stations. */
export const stationEntries = (metro: { stops: [name: string, x: number, z: number][] }[], latin: (name: string) => string) =>
  metro.flatMap(line => line.stops.map(([name, x, z]): SearchEntry => [`Станция метро «${name}»`, x, z, `${name} ${latin(name)} metro bekati`]));

/** The lists of the city, ready to be asked. */
export const prepareCity = (entries: SearchEntry[], addresses: Addresses, old: OldStreet[]) => ({
  places: prepare(entries), addresses, streets: prepareStreets(addresses), old: prepareOld(old),
  streetNames: prepare(Object.keys(addresses).map((street): SearchEntry => [street, 0, 0])),
});

/** What the search has to say: places and houses, old names, and, when there is hardly anything, what looks like the typed. */
export function answers(city: ReturnType<typeof prepareCity>, query: string) {
  const old = findOld(city.old, query);
  const named = find(city.places, query);
  // What is called exactly what was typed stands above any house number.
  const whole = plain(query);
  const exact = named.filter(e => plain(e[0]) === whole);
  const found = [...exact, ...findAddress(city.addresses, city.streets, query), ...named.filter(e => !exact.includes(e))];
  if (found.length + old.length >= 3) return { found, old, like: [] };
  // A slip in the name of a street: the house is looked for on the streets that look like it.
  const house = /^(.*?[^\d\s].*?)[\s,]+(\d[^\s]*)$/.exec(spaced(query).replace(STREET, ' ').trim());
  const houses = house && !found.length ? similar(city.streetNames, house[1], 12, true).flatMap(([street]) => findAddress(city.addresses, city.streets.filter(s => s.street === street), `${street} ${house[2]}`, 1)).slice(0, 3) : [];
  const like = once([...houses, ...similar(city.places, query, 3, true)]).filter(e => !found.some(f => f[0] === e[0])).slice(0, 3);
  return { found, old, like };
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
export const STREET = /(^|\s)(kochasi|kocha|ulisa|ulitsa|pr-t|pr-kt|ul\.?|shoh|prospekt|pr\.?|tor|proezd|yoli|street|str\.?|dom|d\.?|uy)(?=\s|,|$)/g;
const house = (text: string) => normalize(text).replace(/[^0-9a-z/]/g, '').replace(/uy$/, '');

/** "Чиланзар 12": words name the street, the last word with a digit the house. */
export function findAddress(all: Addresses, streets: { street: string; text: string }[], query: string, limit = 6): SearchEntry[] {
  const words = spaced(query).replace(STREET, ' ').split(/\s+/).filter(Boolean);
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
  const typed = typedWords(query);
  if (!typed.length) return [];
  const ask = (words: string[]) => streets.flatMap(({ street, names }) => {
    const i = names.findIndex(n => words.every(w => n.text.includes(` ${stem(w)}`)));
    return i >= 0 ? [{ street, was: names[i].name, year: street.old[i][2] ?? 0 }] : [];
  });
  let found = ask(typed);
  // "ул. Энгельса": the dot and the short form are not in the old name.
  const named = typed.join(' ').replace(STREET, ' ').split(' ').filter(Boolean);
  if (!found.length && named.length && named.length < typed.length) found = ask(named);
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
