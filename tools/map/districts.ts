// The outlines of the districts of Tashkent from OpenStreetMap (ODbL) into frontend/public/city/districts.json. The file is kept
// in git: the weekly update of building sites needs it and runs without data-cache.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { type District } from '../../engine/ground/where.ts';
import { DISTRICT_IDS } from '../../frontend/tashkent/districts.ts';
import { joinRings, project, type Pt, simplify } from './geo.ts';

const cache = new URL('../data-cache/', import.meta.url);
const found = new Map<string, District>();
for (const file of readdirSync(cache).filter(f => /^\d_\d\.json$/.test(f))) {
  for (const e of JSON.parse(readFileSync(new URL(file, cache), 'utf8')).elements) {
    // The map misspells Bektemir in Russian.
    const name = e.tags?.['name:ru']?.replace(' район', '').replace('Бектимир', 'Бектемир');
    if (e.type !== 'relation' || e.tags.admin_level !== '6' || !(name in DISTRICT_IDS) || found.has(name)) continue;
    // Each way is thinned on its own: neighbours share it, so their common border stays common.
    const ways: Pt[][] = e.members.filter((m: any) => m.type === 'way').map((m: any) => simplify(m.geometry.map((p: any) => project(p.lon, p.lat)), 10).map(p => p.map(Math.round)));
    found.set(name, { id: DISTRICT_IDS[name], name, uz: e.tags.name.replace(/ tumani$/i, ''), p: joinRings(ways) });
  }
}
const missing = Object.keys(DISTRICT_IDS).filter(d => !found.get(d)?.p.length);
if (missing.length) throw new Error(`no outline for ${missing.join(', ')}`);
writeFileSync(new URL('../../frontend/public/city/districts.json', import.meta.url), JSON.stringify([...found.values()].sort((a, b) => a.id.localeCompare(b.id))));
