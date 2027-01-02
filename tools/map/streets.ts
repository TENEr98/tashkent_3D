// frontend/public/city/street-names.json: where the named streets run, for the name on the screen and on the map. From the name tags in data-cache.
// Run: node tools/map/streets.ts (the city build runs it too, because it empties frontend/public/city).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { NamedStreets } from '../../engine/ground/names.ts';
import { project, type Pt, simplify } from './geo.ts';

const KIND = 'улица|проспект|проезд|тупик|переулок|шоссе|площадь|набережная|аллея|дорога|трасса';
/** "Нукусская улица" stays, "Фуркат улица" is turned round. */
const ADJECTIVE: Record<string, RegExp> = { улица: /[ая]я$/i, площадь: /[ая]я$/i, набережная: /[ая]я$/i, аллея: /[ая]я$/i, дорога: /[ая]я$/i, трасса: /[ая]я$/i, шоссе: /[ое]е$/i };
const MASCULINE = /(ский|цкий|ый|[вн]ой)$/i;

/** The map lists streets as an index does, "Амира Тимура проспект": here they are written the way people say them. */
export function russian(name: string) {
  const n = name.replace(/[\u200b\u00a0]/g, ' ').replace(/улицаа|улца|(?<= )лица$/gi, 'улица').replace(/проездь/gi, 'проезд').replace(/^ул\. ?/i, 'улица ').replace(/\(?дубл[её]р\)?/gi, '').replace(/\s+/g, ' ').trim();
  const ORDER = '(\\d+) ?-? ?(?:й|я|ый|ой|ая)?', match = (form: string) => n.match(new RegExp(form, 'i'));
  const numbered = (order: string, kind: string, own: string) => `${order}-${ADJECTIVE[kind.toLowerCase()] ? 'я' : 'й'} ${kind.toLowerCase()} ${own.replace(new RegExp(`^(${KIND}) `, 'i'), '')}`;
  // "Фидойилар 3-й проезд", "Фидойилар 3-проезд"; "1-проезд Эзгулик"; "Навруз проезд 5"; "проезд Акдарья1-й".
  let m = match(`^(.+?) ?${ORDER}[ -]*(${KIND})$`);
  if (m) return numbered(m[2], m[3], m[1]);
  if ((m = match(`^${ORDER}[ -]*(${KIND}) (.+)$`))) return numbered(m[1], m[2], m[3]);
  if ((m = match(`^(.+?) (${KIND}) ?-? ?${ORDER}$`))) return numbered(m[3], m[2], m[1]);
  if ((m = match(`^(${KIND}) (.+?) ?(\\d+) ?- ?[йя]$`))) return numbered(m[3], m[1], m[2]);
  if ((m = match(`^(.+?) (${KIND})( \\(.+\\))?$`))) {
    const [, own, kind, rest = ''] = m, lower = kind.toLowerCase();
    return (ADJECTIVE[lower] ?? MASCULINE).test(own) && !/ мая$/i.test(own) ? `${own} ${lower}${rest}` : `${lower} ${own}${rest}`;
  }
  return n.replace(new RegExp(`^(${KIND}) `, 'i'), kind => kind.toLowerCase());
}

/** The Uzbek letters oʻ and gʻ have one right sign, the map has six. */
export function uzbek(name: string) {
  return name.replace(/[\u200b\u00a0]/g, ' ').replace(/\(?dubl[yi]?or\)?/gi, '').replace(/([og])['’‘`ʼ´ʻ]/gi, '$1ʻ').replace(/['’‘`´]/g, 'ʼ')
    .replace(/\bk(oʻ|o)ch(a|asi)\b/gi, (_, _o, end) => `koʻch${end.toLowerCase()}`).replace(/\b(shoh) /gi, 'shoh ').replace(/\byoʻli\b/gi, 'yoʻli').replace(/\s+/g, ' ').trim();
}

/** What the sign of a street says, or nothing when the map only has a number or the name of something else. */
export function namesOf(tags: Record<string, string>): [ru: string, uz: string] | null {
  const cyrillic = (s?: string) => !!s && /[а-яёўқғҳ]/i.test(s);
  const wrong = /^[a-zа-я]?-?\d+[a-zа-я]?$|street|road|avenue|embassy|hostel|hotel|^maktab$|разворот|поворот|завод|мост$|мойк|^сквер$/i;
  const first = (...names: (string | undefined)[]) => names.find(s => s && !wrong.test(s.trim()));
  const uz = uzbek(first(...[tags['name:uz-Latn'], tags['name:uz'], tags.name].filter(s => !cyrillic(s))) ?? '');
  const ru = russian(first(...[tags['name:ru'], tags.name].filter(cyrillic)) ?? '');
  // "Тарих" of "Tarix koʻcha".
  return ru || uz ? [ru && /koʻcha/.test(uz) && !new RegExp(KIND, 'i').test(ru) ? `улица ${ru}` : ru, uz] : null;
}

/** How much of a road it is: 0 only for those on foot, 1 a lane between houses, 2 a street, 3 an avenue. */
export const rankOf = (highway: string) =>
  /^(trunk|primary|motorway)/.test(highway) ? 3 : /^(secondary|tertiary|unclassified)/.test(highway) ? 2 : /^(residential|living_street|service)/.test(highway) ? 1 : /^(pedestrian|footway|path)$/.test(highway) ? 0 : -1;

/** Joins pieces of one street that touch end to end. */
export function joined(pieces: Pt[][]): Pt[][] {
  const same = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  const rest = [...pieces], lines: Pt[][] = [];
  while (rest.length) {
    let line = rest.pop()!;
    for (let found = true; found; ) {
      found = false;
      for (const [i, next] of rest.entries()) {
        const way = same(line.at(-1)!, next[0]) ? [...line, ...next.slice(1)] : same(line.at(-1)!, next.at(-1)!) ? [...line, ...[...next].reverse().slice(1)]
          : same(line[0], next.at(-1)!) ? [...next, ...line.slice(1)] : same(line[0], next[0]) ? [...[...next].reverse(), ...line.slice(1)] : null;
        if (!way) continue;
        [line, found] = [way, true];
        rest.splice(i, 1);
        break;
      }
    }
    lines.push(line);
  }
  return lines;
}

function build() {
  const cache = new URL('../data-cache/', import.meta.url);
  const [low, high] = [project(69.11, 41.43), project(69.42, 41.16)]; // the city, as in build-city.ts
  const seen = new Set<number>(), streets = new Map<string, { names: [string, string]; rank: number; pieces: Pt[][] }>();
  for (const file of readdirSync(cache).filter(f => /^\d_\d\.json$/.test(f)).sort()) {
    for (const e of JSON.parse(readFileSync(new URL(file, cache), 'utf8')).elements) {
      const rank = e.type === 'way' && e.tags?.highway && e.geometry && !seen.has(e.id) ? rankOf(e.tags.highway) : -1;
      const names = rank < 0 || e.tags.area === 'yes' ? null : namesOf(e.tags);
      if (!names) continue;
      seen.add(e.id);
      const line: Pt[] = e.geometry.map((p: { lon: number; lat: number }) => project(p.lon, p.lat));
      if (line.length < 2 || !line.some(([x, z]) => x > low[0] && x < high[0] && z > low[1] && z < high[1])) continue;
      const key = `${rank}|${names[0] || names[1]}`, street = streets.get(key);
      if (street) {
        street.pieces.push(line);
        street.names[1] ||= names[1];
      } else streets.set(key, { names, rank, pieces: [line] });
    }
  }
  const names = new Map<string, number>(), result: NamedStreets = { names: [], lines: [] };
  for (const { names: pair, rank, pieces } of [...streets.values()].sort((a, b) => b.rank - a.rank || a.names[0].localeCompare(b.names[0], 'ru'))) {
    const key = pair[0] || pair[1];
    if (!names.has(key)) names.set(key, result.names.push(pair) - 1);
    // A street of its own way for each direction stays two lines: one drives on one of them.
    for (const line of joined(pieces)) {
      const kept = simplify(line, 1.5).map(p => p.map(Math.round));
      result.lines.push([names.get(key)!, rank, ...kept.flatMap(([x, z], i) => (i ? [x - kept[i - 1][0], z - kept[i - 1][1]] : [x, z]))]);
    }
  }
  writeFileSync(new URL('../../frontend/public/city/street-names.json', import.meta.url), JSON.stringify(result));
  console.log(`${result.names.length} street names on ${result.lines.length} lines, ${result.lines.reduce((sum, l) => sum + (l.length - 2) / 2, 0)} points`);
}

if (import.meta.main) build();
