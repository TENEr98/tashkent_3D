// frontend/public/city/old-names.json: what streets were called before, from the OpenStreetMap old_name tags in data-cache.
// Run: node tools/map/old-names.ts (the city build runs it too, because it empties frontend/public/city).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { normalize } from '../../engine/words.ts';
import type { OldStreet } from '../../engine/types.ts';
import { project, type Pt } from './geo.ts';

type Way = { id: number; tags: Record<string, string>; line: Pt[]; length: number };

const TYPE = /^(ulisa|ul|proezd|pr|tupik|pereulok|prospekt|shosse|trakt|shoh|kochasi|kocha|street|strato|passage|otish|berk|tor|yoli)$/;
/** One key for one name whatever the word order, the apostrophes or the word for "street". */
export const nameKey = (name: string, types = false) =>
  normalize(name.replace(/ё/gi, 'е')).split(/[^a-zа-я0-9]+/).filter(w => w && (types || !TYPE.test(w))).sort().join(' ');

/** The old names written in the tags of one way, without project numbers and station names. */
export function oldNames(tags: Record<string, string>) {
  const all = ['old_name:ru', 'old_name', 'old_name:uz'].flatMap(k => tags[k]?.split(/[;,]/) ?? [])
    .flatMap(n => n.replace(/(улица)(?=[А-Я])/g, '$1;').split(';'))
    .map(n => n.trim().replace(/\s+/g, ' ').replace(/(улица)( улица)+/g, '$1'))
    .filter(n => n && !/проект|project|тмопажмевм|^(метро|станция) /i.test(n));
  // Latin spellings repeat the Russian ones in another alphabet, and no rule matches them all.
  const cyrillic = all.filter(n => /[а-яё]/i.test(n));
  // "Фурката улица" on Фуркат is the same name in the genitive.
  const bare = (n: string) => nameKey(n).replace(/a\b/g, '');
  const now = new Set([tags.name, tags['name:ru'], tags['name:uz']].filter(Boolean).map(n => bare(n!)));
  const seen = new Set<string>();
  return (cyrillic.length ? cyrillic : all).filter(n => {
    const key = nameKey(n);
    if (!key || now.has(bare(n)) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Years only where a page we opened says so: [current name, old name, year the old one was dropped, that page]. */
const YEARS: [now: RegExp, was: RegExp, year: number, source: string][] = [
  [/Мустакиллик проспект/, /Пушкина/, 2008, 'https://www.goldenpages.uz/streets/'],
  [/Бун[её]дкор проспект/, /Дружбы народов/, 2008, 'https://www.goldenpages.uz/streets/'],
  [/^(Сайилгох улица|Бродвей)$/, /Карла Маркса/, 1993, 'https://www.goldenpages.uz/streets/'],
  [/Махтумкули/, /Карла Маркса/, 1990, 'https://ru.wikipedia.org/wiki/Улица_Карла_Маркса_%28Ташкент%29'],
  [/Махтумкули/, /Хамзы/, 1999, 'https://ru.wikipedia.org/wiki/Улица_Карла_Маркса_%28Ташкент%29'],
  [/Махтумкули/, /Мусаханова/, 2005, 'https://ru.wikipedia.org/wiki/Улица_Карла_Маркса_%28Ташкент%29'],
  [/Махтумкули/, /Пахлавона/, 2008, 'https://ru.wikipedia.org/wiki/Улица_Карла_Маркса_%28Ташкент%29'],
  [/Махтумкули/, /Тараккиет/, 2017, 'https://ru.wikipedia.org/wiki/Улица_Карла_Маркса_%28Ташкент%29'],
  [/Ами?ра Т[еи]мура проспект/, /Энгельса/, 1991, 'https://ru.wikipedia.org/wiki/Топонимия_Ташкента'],
  [/Янгизамон/, /Гайдара/, 1992, 'https://ru.wikipedia.org/wiki/Топонимия_Ташкента'],
  [/Эски Сар[иы]кул/, /Бехтерева/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Ташкуча улица/, /Шамахмудова/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Бустан улица/, /Отажонова/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Анорзар/, /Шокирова/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Урикзар улица/, /Бобоева/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Олой улица/, /Толстого/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Истиклол улица/, /Хорезмская/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/Чарогон улица|^улица Чарогон/, /Сагу/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Чарогон 1-й проезд/, /Хамидова/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Мехригиё/, /Алавия/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Октепа улица/, /Отабоя/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Бешарик/, /Шолохова/, 2010, 'https://www.gazeta.uz/ru/2010/01/26/streets/'],
  [/^Зара[вф]шан/, /Камола/, 2011, 'https://www.gazeta.uz/ru/2011/05/18/streets/'],
  [/^Чимзар/, /Каххарова/, 2011, 'https://www.gazeta.uz/ru/2011/05/18/streets/'],
  [/^Катта Чиланзар/, /Исламова/, 2011, 'https://www.gazeta.uz/ru/2011/05/18/streets/'],
  [/^Асалобод/, /Слонима/, 2011, 'https://www.gazeta.uz/ru/2011/05/18/streets/'],
  [/^Богибуст[ао]н улица/, /Мирахмедова/, 2011, 'https://www.gazeta.uz/ru/2011/05/18/streets/'],
];

/** Ways of one name that touch or nearly touch are one street; the same name across town is another. */
function streets(ways: Way[]) {
  const groups: Way[][] = [];
  const near = (a: Way, b: Way) => a.line.some(p => b.line.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 600));
  for (const way of ways) {
    const touching = groups.filter(g => g.some(w => near(w, way)));
    for (const g of touching) groups.splice(groups.indexOf(g), 1);
    groups.push([...touching.flat(), way]);
  }
  return groups;
}

/** Pieces far apart that carry the same name now and before are one long road. */
function merge(pieces: Way[][]) {
  const result: { ways: Way[]; was: Set<string> }[] = [];
  for (const ways of pieces) {
    const was = new Set(ways.flatMap(w => oldNames(w.tags).map(n => nameKey(n))));
    if (!was.size) continue;
    const same = result.filter(r => [...was].some(k => r.was.has(k)));
    for (const r of same) result.splice(result.indexOf(r), 1);
    result.push({ ways: [...same.flatMap(r => r.ways), ...ways], was: new Set([...same.flatMap(r => [...r.was]), ...was]) });
  }
  return result.map(r => r.ways);
}

function halfway(line: Pt[], length: number): Pt {
  let left = length / 2;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (step >= left && step > 0) return [a[0] + ((b[0] - a[0]) * left) / step, a[1] + ((b[1] - a[1]) * left) / step];
    left -= step;
  }
  return line[0];
}

function build() {
  const cache = new URL('../data-cache/', import.meta.url);
  const byName = new Map<string, Map<number, Way>>();
  const [low, high] = [project(69.11, 41.43), project(69.42, 41.16)]; // the city, as in build-city.ts
  for (const file of readdirSync(cache).filter(f => /^\d_\d\.json$/.test(f))) {
    for (const e of JSON.parse(readFileSync(new URL(file, cache), 'utf8')).elements) {
      const t = e.tags;
      const current = t?.['name:ru'] ?? t?.name;
      if (e.type !== 'way' || !t?.highway || !current || !e.geometry) continue;
      const line: Pt[] = e.geometry.map((p: { lon: number; lat: number }) => project(p.lon, p.lat));
      if (!line.some(([x, z]) => x > low[0] && x < high[0] && z > low[1] && z < high[1])) continue;
      const length = line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);
      const key = nameKey(current, true);
      if (!byName.has(key)) byName.set(key, new Map());
      byName.get(key)!.set(e.id, { id: e.id, tags: t, line, length });
    }
  }

  const result: OldStreet[] = [];
  for (const ways of byName.values()) {
    for (const street of merge(streets([...ways.values()]))) {
      const tagged = street.map(way => ({ way, names: oldNames(way.tags) })).filter(w => w.names.length).sort((a, b) => b.way.length - a.way.length);
      const old = new Map<string, { name: string; id: number; length: number }>();
      for (const { way, names } of tagged) {
        for (const name of names) {
          const found = old.get(nameKey(name));
          if (found) found.length += way.length;
          else old.set(nameKey(name), { name, id: way.id, length: way.length });
        }
      }
      const longest = tagged[0].way;
      const n = longest.tags['name:ru'] ?? longest.tags.name;
      const [x, z] = halfway(longest.line, longest.length);
      result.push({
        n, x: Math.round(x), z: Math.round(z),
        // Names with a known year first, the latest on top; then by how much of the street remembers them.
        old: [...old.values()]
          .map(o => {
            const [, , year, source] = YEARS.find(([now, was]) => now.test(n) && was.test(o.name)) ?? [];
            return { ...o, year, source };
          })
          .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.length - a.length)
          .map(({ name, id, year, source }) => (year ? [name, id, year, source] : [name, id])),
      });
    }
  }
  result.sort((a, b) => a.n.localeCompare(b.n, 'ru') || a.x - b.x);
  writeFileSync(new URL('../../frontend/public/city/old-names.json', import.meta.url), JSON.stringify(result));
  const years = result.filter(s => s.old.some(o => o[2])).length;
  console.log(`${result.length} streets, ${result.reduce((sum, s) => sum + s.old.length, 0)} old names, ${years} streets with a year`);
}

if (import.meta.main) build();
