// Brings frontend/public/city/sites.json up to date with the register and notes what has changed. Meant to run once a week.
// Sites keep their place in the file: the model refers to them by number.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { type District, districtOf } from '../../engine/ground/where.ts';
import type { SiteCard } from '../../engine/types.ts';
import { card, floorsOf, list, type Listed, photos, statusOf, wanted, whatChanged } from './register.ts';

const FILE = new URL('../../frontend/public/city/sites.json', import.meta.url);
const META = new URL('../../frontend/public/city/sites-meta.json', import.meta.url);
const today = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);

const cards: SiteCard[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];
const first = !cards.length;
const register = new Map((await list()).map(x => [x.object_id, x]));
// An outage must not look like the end of all building in the city.
if (register.size < 10_000) throw new Error(`the register returned only ${register.size} sites`);

let changed = 0;
const note = (c: SiteCard, what: string[]) => {
  if (!what.length) return;
  changed++;
  c.changes = [{ date: today, what }, ...(c.changes ?? [])].slice(0, 10);
};
for (const c of cards) {
  const now = register.get(c.id);
  if (!now || !statusOf(now)) continue;
  const next = { status: statusOf(now), deadline: now.dedline, blocks: floorsOf(now) };
  note(c, whatChanged(c, next));
  Object.assign(c, next, next.blocks.length ? {} : { blocks: c.blocks });
}

const known = new Set(cards.map(c => c.id));
const jobs: (() => Promise<void>)[] = [...register.values()].filter((x: Listed) => !known.has(x.object_id) && wanted(x) && floorsOf(x).length).map(x => async () => {
  const c = await card(x);
  if (!first) note(c, ['Новая стройка в реестре']);
  cards.push(c);
});
const fresh = jobs.length;
// Inspections go on where work goes on: look for new pictures there. SITES_PHOTOS=0 skips it for a quick run.
if (process.env.SITES_PHOTOS !== '0') for (const c of cards) if (c.status === 'building') jobs.push(async () => {
  c.photos = await photos(c.id);
});
let failed = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch(error => {
    failed++;
    console.log(String(error));
  });
}));
if (failed > 50) throw new Error(`${failed} requests failed, nothing is saved`);

const districts: District[] = JSON.parse(readFileSync(new URL('../../frontend/public/city/districts.json', import.meta.url), 'utf8'));
for (const c of cards) c.district ??= districtOf(districts, c.x, c.z)?.name;

writeFileSync(FILE, JSON.stringify(cards));
writeFileSync(META, JSON.stringify({ checked: today }));
console.log(`${cards.length} sites, ${fresh} new, ${changed} changed, ${failed} requests failed`);
