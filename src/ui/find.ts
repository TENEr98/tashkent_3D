import type { Addresses, OldStreet, SearchEntry } from '../../engine/types.ts';

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

/** One spelling for Russian, Uzbek Latin and Uzbek Cyrillic, so "Чорсу" finds "Chorsu bozori". */
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, c => LATIN[c] ?? c)
    .replace(/['’‘ʻʼ`"«»]/g, '')
    .replace(/kh|x/g, 'h')
    .replace(/q/g, 'k');

export type Prepared = { entry: SearchEntry; text: string }[];
export const prepare = (entries: SearchEntry[]): Prepared => entries.map(entry => ({ entry, text: ` ${normalize(`${entry[0]} ${entry[3] ?? ''}`)}` }));

/** Every typed word must begin a word of the name; shorter names first. */
export function find(places: Prepared, query: string, limit = 8) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return places
    .filter(p => words.every(w => p.text.includes(` ${w}`)))
    .sort((a, b) => a.entry[0].length - b.entry[0].length)
    .slice(0, limit)
    .map(p => p.entry);
}

/** Streets with their normalized names, without the words for "street" that everybody types differently. */
export const prepareStreets = (all: Addresses) => Object.keys(all).map(street => ({ street, text: ` ${normalize(street).replace(STREET, ' ')}` }));
const STREET = /(^|\s)(kochasi|kocha|ulisa|ul\.?|shoh|prospekt|pr\.?|tor|proezd|yoli|street|str\.?|dom|d\.?|uy)(?=\s|,|$)/g;
const house = (text: string) => normalize(text).replace(/[^0-9a-z/]/g, '').replace(/uy$/, '');

/** "Чиланзар 12": words name the street, the last word with a digit the house. */
export function findAddress(all: Addresses, streets: { street: string; text: string }[], query: string, limit = 6): SearchEntry[] {
  const words = normalize(query).replace(/,/g, ' ').replace(STREET, ' ').split(/\s+/).filter(Boolean);
  const number = words.length > 1 && /^\d/.test(words.at(-1)!) ? house(words.pop()!) : null;
  if (number === null || !words.length) return [];
  const found: { entry: SearchEntry; exact: boolean }[] = [];
  for (const { street, text } of streets) {
    if (!words.every(w => text.includes(` ${w}`))) continue;
    for (const [n, x, z] of all[street]) {
      const h = house(n);
      if (h.startsWith(number)) found.push({ entry: [`${street}, ${n}`, x, z], exact: h === number });
    }
  }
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
