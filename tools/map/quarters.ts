// frontend/public/city/quarters.json: mahallas, massifs and quarters from the OpenStreetMap place nodes in data-cache (ODbL).
// Run: node tools/map/quarters.ts (the city build runs it too, because it empties frontend/public/city).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { project } from './geo.ts';

/** Slips of the map in Russian names, and Latin letters typed inside Cyrillic ones. */
const fix = (name: string) => name.trim().replace(/мах(ахлля|аля)/, 'махалля').replace(/масив$/, 'массив').replace('Самакранд', 'Самарканд')
  .replace(/[aAC]/g, c => (/[а-я]/i.test(name) ? { a: 'а', A: 'А', C: 'С' }[c]! : c));

const cache = new URL('../data-cache/', import.meta.url);
const found: [name: string, uz: string, x: number, z: number][] = [];
for (const file of readdirSync(cache).filter(f => /^\d_\d\.json$/.test(f)).sort()) {
  for (const e of JSON.parse(readFileSync(new URL(file, cache), 'utf8')).elements) {
    if (e.type !== 'node' || !/^(neighbourhood|quarter|suburb)$/.test(e.tags?.place) || !e.tags.name) continue;
    const name = fix(e.tags['name:ru'] ?? e.tags.name);
    const [x, z] = project(e.lon, e.lat).map(Math.round);
    // The same place is often mapped twice, and neighbouring files repeat nodes.
    if (found.some(f => f[0].toLowerCase() === name.toLowerCase() && Math.hypot(f[2] - x, f[3] - z) <= 300)) continue;
    found.push([name, /[а-я]/i.test(e.tags.name) ? (e.tags['name:uz'] ?? e.tags.name) : e.tags.name, x, z]);
  }
}
if (!found.length) throw new Error('no places in data-cache');
writeFileSync(new URL('../../frontend/public/city/quarters.json', import.meta.url), JSON.stringify(found));
