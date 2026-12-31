import type { Addresses, SearchEntry } from '../city/types.ts';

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
